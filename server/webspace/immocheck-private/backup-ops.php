<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'||!stream_isatty(STDIN)||!stream_isatty(STDOUT)){http_response_code(404);exit(1);}
require __DIR__.'/app.php';
try{
 $action=$argv[1]??'';
 if(!in_array($action,['export','resume','verify'],true))throw new RuntimeException('Usage: backup-ops.php export FILE | verify FILE | resume');
 $lock=nic_maintenance_lock(true);if($lock===false)throw new RuntimeException('Requests in progress; retry');
 $db=nic_db(nic_config());
 if($action==='resume'){
  if(!nic_maintenance_active())throw new RuntimeException('Maintenance must be active');
  $state=nic_restore_resume_check($db);
  echo "Verified database state: ".$state."\nType RESUME VERIFIED DATABASE: ";
  if(trim((string)fgets(STDIN))!=='RESUME VERIFIED DATABASE')throw new RuntimeException('Cancelled');
  if(!unlink(nic_restore_journal_path()))throw new RuntimeException('Cannot close journal');
  nic_maintenance_set(false);echo "Maintenance ended.\n";exit;
 }
 $path=$argv[2]??'';if($path==='')throw new RuntimeException('File required');
 echo "Backup passphrase: ";system('stty -echo',$status);if($status!==0)throw new RuntimeException('Cannot hide password');
 try{$pass=rtrim((string)fgets(STDIN),"\r\n");}finally{system('stty echo');echo "\n";}
 if($action==='export'){
  if(file_exists($path))throw new RuntimeException('File exists');
  $json=nic_backup_json(nic_backup_pack(nic_backup_snapshot($db),$pass));
  $file=fopen($path,'xb');if(!$file)throw new RuntimeException('Cannot create file');
  try{if(!chmod($path,0600)||fwrite($file,$json)!==strlen($json)||!fflush($file))throw new RuntimeException('Write failed');if(function_exists('fsync')&&!fsync($file))throw new RuntimeException('Sync failed');}catch(Throwable $e){fclose($file);unlink($path);throw $e;}
  fclose($file);
  if(!hash_equals(hash('sha256',$json),hash_file('sha256',$path)))throw new RuntimeException('File verification failed');
  echo "Encrypted export verified.\n";
 }else{
  if(!is_file($path)||filesize($path)>115000000)throw new RuntimeException('Invalid backup file');
  $snapshot=nic_backup_migrate(nic_backup_open(json_decode(file_get_contents($path),true,64,JSON_THROW_ON_ERROR),$pass),nic_backup_schema($db));
  echo nic_backup_json(nic_backup_validate($snapshot,nic_backup_schema($db)))."\n";
  echo "Read-only verification complete; no restore executed.\n";
 }
}catch(Throwable $e){fwrite(STDERR,"Backup operation failed: ".$e->getMessage()."\n");exit(1);}
