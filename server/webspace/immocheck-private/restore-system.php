<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'||!stream_isatty(STDIN)||!stream_isatty(STDOUT)){http_response_code(404);exit(1);}
require __DIR__.'/app.php';
if($argc!==3){fwrite(STDERR,"Usage: php restore-system.php BACKUP_JSON TARGET_CONFIG_PHP\n");exit(1);}
try{
    $live=nic_config();$target=require $argv[2];
    if(!is_array($target)||!isset($target['db'])||$target['db']['name']===$live['db']['name']||$target['db']['user']===$live['db']['user'])throw new RuntimeException('Separate database and credentials required');
    if(!hash_equals($live['pepper'],$target['pepper']??''))throw new RuntimeException('Original protected pepper required for encrypted 2FA factors');
    $db=nic_db($target);
    if(nic_query($db,'SELECT DATABASE()')->fetchColumn()!==$target['db']['name'])throw new RuntimeException('Wrong target database');
    if(!is_file($argv[1])||filesize($argv[1])>115000000)throw new RuntimeException('Invalid backup file');
    $backup=json_decode(file_get_contents($argv[1]),true,16,JSON_THROW_ON_ERROR);
    fwrite(STDOUT,"Backup passphrase: ");system('stty -echo',$status);if($status!==0)throw new RuntimeException('Cannot hide password');
    try{$pass=rtrim((string)fgets(STDIN),"\r\n");}finally{system('stty echo');fwrite(STDOUT,"\n");}
    $snapshot=nic_backup_open($backup,$pass);unset($pass);nic_backup_require_scope($snapshot,'full');
    nic_backup_init($db);$snapshot=nic_backup_migrate($snapshot,nic_backup_schema($db));$counts=nic_backup_validate($snapshot,nic_backup_schema($db));
    foreach($counts as $table=>$count)fwrite(STDOUT,$table.': '.$count."\n");
    fwrite(STDOUT,"Isolated empty target only. Type RESTORE EMPTY DATABASE: ");
    if(trim((string)fgets(STDIN))!=='RESTORE EMPTY DATABASE')throw new RuntimeException('Cancelled');
    nic_backup_restore_empty($db,$snapshot);
    fwrite(STDOUT,"Verified restore completed. Do not switch production before deletion reconciliation and acceptance.\n");
}catch(Throwable $e){fwrite(STDERR,"Restore failed: ".$e->getMessage()."\n");exit(1);}
