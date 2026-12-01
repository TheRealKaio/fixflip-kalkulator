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
$disabled = array_map('trim', explode(',', (string)ini_get('disable_functions')));
$allowed = static function($f) use ($disabled) {
    return function_exists($f) && !in_array($f, $disabled, true);
};
$python = false;
foreach (['/usr/bin/python3','/usr/local/bin/python3','/bin/python3'] as $candidate) {
    if (@is_executable($candidate)) { $python = true; break; }
}
echo json_encode([
    'php_memory_limit' => preg_match('/^(?:-1|[0-9]+[KMG]?)$/i', (string)ini_get('memory_limit')) ? ini_get('memory_limit') : 'unknown',
    'php_execution_seconds' => (int)ini_get('max_execution_time'),
    'php_exec_available' => $allowed('exec'),
    'php_proc_open_available' => $allowed('proc_open'),
    'python_executable_visible' => $python,
    'php_gd' => extension_loaded('gd'),
    'php_imagick' => extension_loaded('imagick'),
]);
'''
def main():
    root = validate_root(os.environ.get('STRATO_SFTP_ROOT', '/immocheck-web').rstrip('/'))
    secret = secrets.token_hex(32)
    name = 'nic-ocr-probe-' + secrets.token_hex(16) + '.php'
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
                    'php_memory_limit','php_execution_seconds','php_exec_available',
                    'php_proc_open_available','python_executable_visible','php_gd','php_imagick'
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
