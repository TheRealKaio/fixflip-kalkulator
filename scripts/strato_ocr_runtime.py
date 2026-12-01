"""Temporary, authenticated hosting capability probe. No customer files or data."""
import hashlib
import json
import os
import secrets
import time
from pathlib import Path
from strato_publish import connection
from strato_activate import WWW, origin_ips, origin_request
from strato_sftp_check import validate_root, CheckError
from strato_stage import write_new, read_regular, existing

PHP = r'''<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || time() > EXPIRY ||
    !hash_equals('DIGEST', hash('sha256', $_SERVER['HTTP_X_NIC_PREVIEW_TOKEN'] ?? ''))) {
    http_response_code(403); echo '{"error":"Forbidden"}'; exit;
}
// Fixed command arguments only; no request parameters enter any process.
function probe_command(array $command): array {
    if (!function_exists('proc_open')) return ['ok'=>false,'reason'=>'proc_open unavailable'];
    $pipes = [];
    $proc = @proc_open($command, [0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']], $pipes, null, null, ['bypass_shell'=>true]);
    if (!is_resource($proc)) return ['ok'=>false,'reason'=>'process denied'];
    fclose($pipes[0]); stream_set_blocking($pipes[1], false); stream_set_blocking($pipes[2], false);
    $out=''; $deadline=microtime(true)+6; $exit=null;
    do {
        $out .= (string)stream_get_contents($pipes[1], 8192);
        stream_get_contents($pipes[2], 8192);
        $status=proc_get_status($proc);
        if (!$status['running']) { $exit=$status['exitcode']; break; }
        if (strlen($out)>16384) break;
        usleep(30000);
    } while (microtime(true)<$deadline);
    if ($exit===null) { proc_terminate($proc,9); }
    $out .= (string)stream_get_contents($pipes[1], 8192);
    fclose($pipes[1]); fclose($pipes[2]); proc_close($proc);
    return ['ok'=>$exit===0,'output'=>substr($out,0,16384)];
}
$python=null;
foreach (['/usr/bin/python3','/usr/local/bin/python3','/bin/python3'] as $candidate) {
    if (@is_executable($candidate)) { $python=$candidate; break; }
}
$report=['python_executed'=>false,'python'=>null,'tesseract'=>false,'tesseract_german'=>false];
if ($python!==null) {
    $source=<<<'PY'
import sys, os, json, importlib.util, resource, platform
def module(name):
    try: return importlib.util.find_spec(name) is not None
    except Exception: return False
def limit(kind):
    try:
        v=resource.getrlimit(kind)[0]
        return None if v==resource.RLIM_INFINITY else v
    except Exception: return None
def read_limit(path):
    try:
        with open(path) as f: value=f.read(128).strip()
        n=int(value)
        return n if 0<n<2**60 else None
    except Exception: return None
def meminfo():
    try:
        with open('/proc/meminfo') as f:
            for line in f:
                if line.startswith('MemAvailable:'): return int(line.split()[1])*1024
    except Exception: pass
    return None
print(json.dumps({'version':platform.python_version(),'architecture':platform.machine(),'visible_cpu_count':os.cpu_count(),'address_space_limit_bytes':limit(resource.RLIMIT_AS),'data_limit_bytes':limit(resource.RLIMIT_DATA),'cgroup_root_limit_bytes':read_limit('/sys/fs/cgroup/memory.max') or read_limit('/sys/fs/cgroup/memory/memory.limit_in_bytes'),'host_visible_available_bytes':meminfo(),'modules':{n:module(n) for n in ('pip','venv','PIL','numpy','paddle','paddleocr','torch','transformers','fitz','marker','onnxruntime')},'home_writable':os.access(os.path.expanduser('~'),os.W_OK)}))
PY;
    $result=probe_command([$python,'-I','-B','-c',$source]);
    if ($result['ok']) {
        $parsed=json_decode($result['output'],true);
        if (is_array($parsed)) { $report['python_executed']=true; $report['python']=$parsed; }
    }
}
foreach (['/usr/bin/tesseract','/usr/local/bin/tesseract','/bin/tesseract'] as $binary) {
    if (!@is_executable($binary)) continue;
    $result=probe_command([$binary,'--list-langs']);
    if ($result['ok']) { $report['tesseract']=true; $report['tesseract_german']=preg_match('/^deu\s*$/m',$result['output'])===1; }
    break;
}
echo json_encode($report);
'''
def main():
    root = validate_root(os.environ.get('STRATO_SFTP_ROOT', '/immocheck-web').rstrip('/'))
    secret = secrets.token_hex(32)
    name = 'nic-ocr-runtime-' + secrets.token_hex(16) + '.php'
    remote = root + '/api/' + name
    payload = PHP.replace('EXPIRY', str(int(time.time()) + 180)).replace(
        'DIGEST', hashlib.sha256(secret.encode()).hexdigest()).encode()
    ips = origin_ips()
    with connection() as sftp:
        print('SFTP authentication and pinned host key: OK', flush=True)
        # Request a fixed, harmless command on a separate channel, with no shell input.
        transport = sftp.get_channel().get_transport()
        channel = None
        try:
            channel = transport.open_session(timeout=5)
            channel.settimeout(5)
            channel.exec_command("printf NIC_SSH_OK")
            result = channel.recv(128)
            print('SSH command execution: ' + ('available' if result == b'NIC_SSH_OK' else 'not confirmed'), flush=True)
        except Exception:
            print('SSH command execution: not confirmed', flush=True)
        finally:
            if channel is not None:
                channel.close()
        if existing(sftp, remote) is not None:
            raise CheckError('Probe path already exists; no overwrite.')
        try:
            write_new(sftp, remote, payload)
            if read_regular(sftp, remote, 20000) != payload:
                raise CheckError('Probe integrity check failed.')
            for ip in ips:
                path = '/api/' + name
                status, _, _, _ = origin_request(WWW, ip, path, 'GET', limit=16384)
                if status != 403:
                    raise CheckError('Unauthenticated request was not rejected.')
                status, _, body, _ = origin_request(WWW, ip, path, 'GET', limit=16384, preview_token=secret)
                if status != 200:
                    raise CheckError('Protected PHP probe unavailable.')
                report = json.loads(body)
                if not isinstance(report, dict) or set(report) != {
                    'python_executed','python','tesseract','tesseract_german'
                }:
                    raise CheckError('Unexpected probe response.')
                print(json.dumps(report, ensure_ascii=True), flush=True)
        finally:
            if existing(sftp, remote) is not None:
                if read_regular(sftp, remote, 20000) != payload:
                    raise CheckError('Probe changed externally; automatic deletion refused.')
                sftp.remove(remote)
            if existing(sftp, remote) is not None:
                raise CheckError('Probe cleanup failed.')
            print('Temporary probe removed; no live application or database changes.', flush=True)
if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(str(error) if isinstance(error, CheckError) else 'Diagnostic failed: ' + type(error).__name__)
        raise SystemExit(1)
