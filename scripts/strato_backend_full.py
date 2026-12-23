"""Deploy reviewed private PHP code only; preserve config and database contents."""
import os
import stat
import subprocess
from pathlib import Path
from strato_activate import origin_ips, operation_id, APEX, WWW, origin_request
from strato_publish import connection
from strato_sftp_check import CheckError, validate_root
from strato_stage import existing, read_regular, write_new, ensure_directory
from strato_backend_import import private_replace, cache_refresher, verify_health
import json
import time

SOURCE = Path('server/webspace/immocheck-private')
FILES = ('smtp.php', 'schema.sql', 'cleanup.php', 'recover-admin.php', 'restore-system.php', 'backup-ops.php', 'settlement-reset.php', 'app.php')

def health(ips):
    verify_health(ips, require_import=True)
    for ip in ips:
        for host in (APEX, WWW):
            status, _, body, _ = origin_request(host, ip, '/api/index.php?r=health', 'GET')
            data = json.loads(body)
            if status != 200 or data.get('privateStorageVersion') != 1 or data.get('totpRecoveryVersion') != 1:
                raise CheckError('New backend health marker not confirmed.')

def deploy(sftp, root, token, ips):
    private = root.rsplit('/',1)[0] + '/immocheck-private'
    if not stat.S_ISDIR(sftp.lstat(private).st_mode):
        raise CheckError('Private folder invalid.')
    if b'Require all denied' not in read_regular(sftp, private+'/.htaccess',4096):
        raise CheckError('Private folder protection missing.')
    entry = read_regular(sftp,root+'/api/index.php',20000)
    if b"'/immocheck-private/app.php'" not in entry:
        raise CheckError('Unexpected API entry.')
    verify_health(ips)
    backup = private+'/.nic-full-backup-'+token
    if existing(sftp,backup) is not None:
        raise CheckError('Backup already exists.')
    sftp.mkdir(backup,mode=0o700)
    updates=[]
    for name in FILES:
        target=private+'/'+name
        payload=(SOURCE/name).read_bytes()
        if name.endswith('.php'):
            subprocess.run(['php','-l',str(SOURCE/name)],check=True)
        item=existing(sftp,target)
        before=None if item is None else read_regular(sftp,target,500000)
        mode=0o600 if item is None else stat.S_IMODE(item.st_mode)
        if before is not None:
            write_new(sftp,backup+'/'+name,before)
            sftp.chmod(backup+'/'+name,0o600)
            if read_regular(sftp,backup+'/'+name,500000)!=before:
                raise CheckError('Backup mismatch.')
        if before!=payload:
            updates.append((target,before,payload,mode))
    applied=[]
    with cache_refresher(sftp,root,token,ips,include_smtp=True) as refresh:
        try:
            for target,before,payload,mode in updates:
                actual=None if existing(sftp,target) is None else read_regular(sftp,target,500000)
                if actual!=before:raise CheckError('Concurrent server change.')
                applied.append((target,before,payload,mode))
                if before is None:
                    write_new(sftp,target,payload)
                    sftp.chmod(target,mode)
                    if read_regular(sftp,target,500000)!=payload:raise CheckError('Upload mismatch.')
                else:private_replace(sftp,target,payload,token,mode)
            refresh()
            for attempt in range(10):
                try:
                    health(ips);break
                except CheckError:
                    if attempt==9:raise
                    time.sleep(2)
        except Exception:
            for target,before,payload,mode in reversed(applied):
                actual=None if existing(sftp,target) is None else read_regular(sftp,target,500000)
                if actual==before:continue
                if actual!=payload:raise CheckError('Concurrent change; manual rollback required.')
                if before is None:sftp.remove(target)
                else:private_replace(sftp,target,before,token+'0',mode)
            refresh()
            verify_health(ips)
            raise CheckError('Backend reverted; previous health verified.')
    print('Backend code deployed; health verified. Database and config were not overwritten. Real login and recovery drill still required.')

if __name__=='__main__':
    if os.environ.get('NIC_DB_BACKUP_CONFIRMED')!='true':
        raise SystemExit('Verified database backup required before deployment.')
    root=validate_root(os.environ.get('STRATO_SFTP_ROOT','/immocheck-web').rstrip('/'))
    token=operation_id(os.environ['STRATO_OPERATION_ID'])
    with connection() as sftp:
        deploy(sftp,root,token,origin_ips())
