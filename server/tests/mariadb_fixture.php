<?php
declare(strict_types=1);
// Only a disposable CI database. Never point this fixture at STRATO.
if(PHP_SAPI!=='cli'||getenv('NIC_DISPOSABLE_DB')!=='1')exit(1);
require __DIR__.'/../webspace/immocheck-private/app.php';
$c=['db'=>['host'=>'127.0.0.1','name'=>'nic_ci','user'=>'nic_ci','password'=>'nic_ci_test_only'],'pepper'=>str_repeat('c',64),'setup_key'=>str_repeat('s',64),'allowed_origins'=>['https://nic-ci.test'],'totp_required_ready'=>false,'settlement_mail_personal_reply_ready'=>true];
$db=nic_db($c);
if(nic_query($db,'SELECT DATABASE()')->fetchColumn()!=='nic_ci')throw new RuntimeException('Wrong database');
$private=__DIR__.'/../webspace/immocheck-private';
if(($argv[1]??'')==='seed'){
 if((int)nic_query($db,'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()')->fetchColumn()!==0)throw new RuntimeException('Disposable database must be empty');
 nic_ensure_schema($db);
 $schema=nic_backup_schema($db);
 // Exercise both the canonical fresh schema and lazy compatibility paths
 // before inserting data. Metadata, PKs, FK rules and indexes must match.
 $lazy=['nic_statistics_daily'=>'nic_statistics_table','nic_budget_statistics'=>'nic_budget_statistics_table','nic_budget_statistics_windows'=>'nic_budget_statistics_windows_table','nic_media'=>'nic_media_table',
     'nic_user_data'=>'nic_user_data_table','nic_user_documents'=>'nic_user_documents_table',
     'nic_totp'=>'nic_totp_table','nic_totp_reset_required'=>'nic_totp_reset_table',
     'nic_email_changes'=>'nic_email_change_table'];
 if(count($schema)!==20||array_diff_key($lazy,$schema))throw new RuntimeException('Canonical schema incomplete');
 foreach($lazy as $table=>$ensure){
    if($table==='nic_budget_statistics')$db->exec('DROP TABLE nic_budget_statistics_windows');
    $db->exec('DROP TABLE '.nic_backup_identifier($table));
    $ensure($db);
    if($table==='nic_budget_statistics')nic_budget_statistics_windows_table($db);
    if(nic_backup_schema($db)!==$schema)throw new RuntimeException('Lazy schema differs from fresh schema: '.$table);
 }

 nic_query($db,'INSERT INTO nic_settings(id,payload,revision,updated_at) VALUES (1,?,1,?)',[json_encode(nic_clean_settings(['version'=>1]),JSON_THROW_ON_ERROR),nic_now()]);
 foreach(['a','b'] as $label){
  $owner=str_repeat($label,32);$token=str_repeat($label,64);$csrf=nic_hash('csrf|'.$token,$c);
  nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',[$owner,$label.'@example.test','Test',$label,'user',nic_now(),nic_now()]);
  nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[nic_hash('session|'.$token,$c),$owner,hash('sha256',$csrf),nic_now(3600),nic_now()]);
 }
 // Isolated fixture copy is created by the runner, never in the checked-out project.
 $destination=$argv[2]??'';if(!is_dir($destination)||file_exists($destination.'/config.php'))throw new RuntimeException('Invalid fixture path');
 file_put_contents($destination.'/config.php','<?php return '.var_export($c,true).';');
 echo json_encode(['a'=>nic_hash('csrf|'.str_repeat('a',64),$c),'b'=>nic_hash('csrf|'.str_repeat('b',64),$c)]);
}elseif(($argv[1]??'')==='budget-window-expire'){
 // Advance only one synthetic browser's server-side window in the disposable DB.
 $token=$argv[2]??'';
 if(!preg_match('/^[a-f0-9]{32}$/D',$token))throw new RuntimeException('Invalid window fixture');
 nic_query($db,'UPDATE nic_budget_statistics_windows SET expires_at=? WHERE window_hash=?',[nic_now(-1),nic_hash('budget-statistics-window|'.$token,$c)]);
}elseif(($argv[1]??'')==='budget-window-count'){
 echo json_encode((int)nic_query($db,'SELECT COUNT(*) FROM nic_budget_statistics_windows')->fetchColumn());
}elseif(($argv[1]??'')==='personal-backup-fixture'){
 $owner=str_repeat('f',32);$token=str_repeat('f',64);$csrf=nic_hash('csrf|'.$token,$c);
 if(($argv[2]??'')==='cleanup'){nic_query($db,'DELETE FROM nic_users WHERE id=?',[$owner]);exit;}
 nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',
   [$owner,'backup-fixture@example.test','Backup','Test','user',nic_now(),nic_now()]);
 nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)',
   [nic_hash('session|'.$token,$c),$owner,hash('sha256',$csrf),nic_now(3600),nic_now()]);
 echo json_encode(['f'=>$csrf]);
}elseif(($argv[1]??'')==='legacy-settlement-fixture'){
 // Simulate already-existing legacy rows without permitting new legacy API writes.
 $label=$argv[2]??'';
 if(!in_array($label,['a','b'],true))throw new RuntimeException('Invalid fixture account');
 $payload=$argv[3]??'';
 json_decode($payload,true,64,JSON_THROW_ON_ERROR);
 nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,?,?)',
  [str_repeat($label,32),'settlement-state',$payload,1,nic_now()]);
}elseif(($argv[1]??'')==='media-audit-guard'){
 $op=$argv[2]??'';
 if($op==='enable'){
   $db->exec("CREATE TRIGGER nic_test_media_audit_failure BEFORE INSERT ON nic_audit FOR EACH ROW BEGIN IF NEW.action='media_upload' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Synthetic audit failure'; END IF; END");
 }elseif($op==='disable'){
   $db->exec('DROP TRIGGER nic_test_media_audit_failure');
   $id='1c8b507a-2328-4167-8ea4-659dfb299d0e';
   if((int)nic_query($db,'SELECT COUNT(*) FROM nic_media WHERE id=?',[$id])->fetchColumn()!==0)throw new RuntimeException('Audit failure left an orphan media row');
 }elseif($op==='check'){
   $id='1c8b507a-2328-4167-8ea4-659dfb299d0d';
   $row=nic_query($db,'SELECT actor_id,target_id FROM nic_audit WHERE action=? AND target_id=?',['media_upload',str_replace('-','',$id)])->fetch(PDO::FETCH_ASSOC);
   if(!$row||$row['actor_id']!==str_repeat('c',32)||$row['target_id']!==str_replace('-','',$id))throw new RuntimeException('Media audit identity not preserved');
 }elseif($op==='deleted'){
   if((int)nic_query($db,'SELECT COUNT(*) FROM nic_media WHERE id=?',['1c8b507a-2328-4167-8ea4-659dfb299d0d'])->fetchColumn()!==0)throw new RuntimeException('Removed published media not deleted');
 }else throw new RuntimeException('Invalid audit guard action');
}elseif(($argv[1]??'')==='email-change-fixture'){
 // Simulate the signed-off old-address step, without contacting any SMTP
 // service. The real API verifies the code and updates/logs out the account.
 $owner=str_repeat('9',32);$token=str_repeat('9',64);$csrf=nic_hash('csrf|'.$token,$c);
 nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',
   [$owner,'email-old@example.test','Test','Email','user',nic_now(),nic_now()]);
 nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)',
   [nic_hash('session|'.$token,$c),$owner,hash('sha256',$csrf),nic_now(3600),nic_now()]);
 nic_query($db,'INSERT INTO nic_email_changes(user_id,old_email,new_email,code_hash,stage,expires_at) VALUES (?,?,?,?,?,?)',
   [$owner,'email-old@example.test','email-new@example.test',nic_hash('email-change-code|'.$owner.'|12345678',$c),'approved',nic_now(600)]);
 echo json_encode(['9'=>$csrf]);
}elseif(($argv[1]??'')==='cleanup-email-fixture'){
 $owner=str_repeat('9',32);
 if(nic_query($db,'SELECT email FROM nic_users WHERE id=?',[$owner])->fetchColumn()!=='email-new@example.test'||
    (int)nic_query($db,'SELECT COUNT(*) FROM nic_email_changes WHERE user_id=?',[$owner])->fetchColumn()!==0||
    (int)nic_query($db,'SELECT COUNT(*) FROM nic_sessions WHERE user_id=?',[$owner])->fetchColumn()!==0)
    throw new RuntimeException('Email challenge not consumed or old session not revoked');
 nic_query($db,'DELETE FROM nic_users WHERE id=?',[$owner]);
}elseif(($argv[1]??'')==='legacy-admin-schema'){
 foreach(['nic_product_usage','nic_product_grants','nic_coupons','nic_employee_permissions','nic_employee_defaults'] as $table)
  $db->exec('DROP TABLE '.$table);
 $db->exec("ALTER TABLE nic_users MODIFY COLUMN role ENUM('user','admin') NOT NULL DEFAULT 'user'");
}elseif(($argv[1]??'')==='financing-object-access'){
 $mode=$argv[2]??'users';
 if(!in_array($mode,['hidden','users'],true))throw new RuntimeException('Invalid fixture mode');
 $settings=json_decode(nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn(),true,32,JSON_THROW_ON_ERROR);
 $settings['access']['settlement']['objects']=$mode;
 nic_query($db,'UPDATE nic_settings SET payload=? WHERE id=1',[json_encode(nic_clean_settings($settings),JSON_THROW_ON_ERROR)]);
}elseif(($argv[1]??'')==='mail-access'){
 $mode=$argv[2]??'users';
 if(!in_array($mode,['hidden','users'],true))throw new RuntimeException('Invalid fixture mode');
 $settings=json_decode(nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn(),true,32,JSON_THROW_ON_ERROR);
 $settings['access']['mail']['account']=$mode;
 nic_query($db,'UPDATE nic_settings SET payload=? WHERE id=1',[json_encode(nic_clean_settings($settings),JSON_THROW_ON_ERROR)]);
}elseif(($argv[1]??'')==='mail-address'){
 $owner=str_repeat('a',32);$session=str_repeat('a',64);
 foreach(['reply@example.test'=>600,'expired@example.test'=>-60] as $email=>$expire){
  $id=nic_mail_challenge_id($c,$owner,$session,$email);
  $hash=nic_hash('settlement-reply-code|'.$id.'|123456',$c);
  nic_query($db,'INSERT INTO nic_challenges(id,user_id,code_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[$id,$owner,$hash,nic_now($expire),nic_now()]);
 }
}elseif(($argv[1]??'')==='reset'){
 $owner=str_repeat('a',32);
 $secret=random_bytes(20);[$codes,$hashes]=nic_new_recovery_codes($owner,$c);
 nic_query($db,'INSERT INTO nic_totp(user_id,secret_cipher,enabled,recovery_hashes) VALUES (?,?,1,?)',[$owner,nic_totp_encrypt($secret,$c),json_encode($hashes)]);
 $db->beginTransaction();nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$owner]);nic_totp_reset_account($db,$owner);$db->commit();
 $id=str_repeat('d',64);$code='12345678';
 nic_query($db,'INSERT INTO nic_challenges(id,user_id,code_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[$id,$owner,nic_hash($id.'|'.$code,$c),nic_now(600),nic_now()]);
 echo json_encode(['challenge'=>$id,'code'=>$code]);
}elseif(($argv[1]??'')==='backup-roundtrip'){
 // Disposable CI database only.
 $owner=str_repeat('e',32);
 nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',[$owner,'restore@example.test','Restore','Test','user',nic_now(),nic_now()]);
 nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,?,?)',[$owner,'settlement-state',nic_backup_json(['values'=>['test'=>'e']]),1,nic_now()]);
 foreach(['b','e'] as $label){
  nic_query($db,'INSERT INTO nic_user_documents(user_id,kind,document_key,metadata,binary_data,binary_field,mime_type,updated_at) VALUES (?,?,?,?,?,?,?,?)',[str_repeat($label,32),'pdfs','shared-key',nic_backup_json(['id'=>'shared-key']),"%PDF-1.4 fixture ".$label.chr(0).chr(255),'pdf','application/pdf',nic_now()]);
 }
 nic_query($db,"INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,'settlement-mail-oauth-connection',?,1,?)",[$owner,'{"cipher":"synthetic-oauth-credential"}',nic_now()]);
 nic_query($db,'INSERT INTO nic_budget_statistics(stat_date,monthly_income,monthly_expenses,loan_amount,adults,children) VALUES (?,?,?,?,?,?)',[(new DateTimeImmutable('today',new DateTimeZone('Europe/Berlin')))->format('Y-m-d'),4600,2100,320000,2,1]);
 $budgetId=$db->lastInsertId();nic_query($db,'INSERT INTO nic_budget_statistics_windows(window_hash,budget_id,expires_at,last_sequence) VALUES (?,?,?,?)',[str_repeat('f',64),$budgetId,nic_now(86400),2]);
 $snapshot=nic_backup_snapshot($db);$pass='synthetic backup test password';
 if($snapshot['tables']['nic_budget_statistics']['count']!==1)throw new RuntimeException('Budget statistics missing from backup');
 if(isset($snapshot['tables']['nic_budget_statistics_windows']))throw new RuntimeException('Temporary budget identifier present in backup');
 $prior=$snapshot;unset($prior['schema']['nic_budget_statistics_windows']);$prior['schemaHash']=hash('sha256',nic_backup_json($prior['schema']));
 $updated=nic_backup_migrate($prior,$snapshot['schema']);
 if($updated['tables']['nic_budget_statistics']!==$snapshot['tables']['nic_budget_statistics']||isset($updated['tables']['nic_budget_statistics_windows']))throw new RuntimeException('Budget window migration changed saved statistics or exported temporary state');
 $legacy=$prior;unset($legacy['schema']['nic_budget_statistics'],$legacy['tables']['nic_budget_statistics']);
 $legacy['schemaHash']=hash('sha256',nic_backup_json($legacy['schema']));
 $migrated=nic_backup_migrate($legacy,$snapshot['schema']);
 if($migrated['tables']['nic_budget_statistics']['count']!==0)throw new RuntimeException('Legacy backup migration creates unexpected budget records');
 $namespaceIndex=array_search('namespace',array_column($snapshot['schema']['nic_user_data']['columns'],'COLUMN_NAME'),true);
 foreach($snapshot['tables']['nic_user_data']['rows'] as $row){
  if(base64_decode($row[$namespaceIndex],true)==='settlement-mail-oauth-connection')throw new RuntimeException('OAuth credentials present in backup');
 }

 $envelope=nic_backup_seal($snapshot,$pass);
 if(nic_backup_open($envelope,$pass)!==$snapshot)throw new RuntimeException('Encrypted roundtrip mismatch');
 try{nic_backup_open($envelope,'wrong password fixture');throw new RuntimeException('Wrong password accepted');}catch(InvalidArgumentException $expected){}
 try{nic_backup_restore_empty($db,$snapshot);throw new RuntimeException('Nonempty restore accepted');}catch(RuntimeException $e){if($e->getMessage()!=='Restore target is not empty')throw $e;}
 $db->exec('ALTER TABLE nic_user_data ADD COLUMN backup_probe VARCHAR(64) NULL');
 $db->exec("UPDATE nic_user_data SET backup_probe='Unicode test field'");
 try{nic_backup_validate($snapshot,nic_backup_schema($db));throw new RuntimeException('Old schema accepted');}catch(InvalidArgumentException $expected){}
 $snapshot=nic_backup_snapshot($db);$schema=nic_backup_schema($db);
 if(!in_array('backup_probe',array_column($schema['nic_user_data']['columns'],'COLUMN_NAME'),true))throw new RuntimeException('New column missing');
 $db->exec('DELETE FROM nic_users');
 foreach(['nic_settings','nic_audit','nic_statistics_daily','nic_budget_statistics','nic_media','nic_rate_limits'] as $table)$db->exec('DELETE FROM '.$table);
 $restored=nic_backup_restore_empty($db,nic_backup_open(nic_backup_seal($snapshot,$pass),$pass));
 if($restored!==nic_backup_validate($snapshot,$schema))throw new RuntimeException('Restore count mismatch');
 if((int)nic_query($db,'SELECT monthly_income FROM nic_budget_statistics')->fetchColumn()!==4600)throw new RuntimeException('Budget statistics lost after restore');
 if(nic_query($db,"SELECT backup_probe FROM nic_user_data WHERE user_id=?", [str_repeat('b',32)])->fetchColumn()!=='Unicode test field')throw new RuntimeException('New field lost');
 if((int)nic_query($db,'SELECT COUNT(*) FROM nic_sessions')->fetchColumn()!==0)throw new RuntimeException('Old sessions restored');
 if((int)nic_query($db,'SELECT COUNT(*) FROM nic_budget_statistics_windows')->fetchColumn()!==0)throw new RuntimeException('Old budget windows restored');
 foreach(['b','e'] as $label){
  $owner=str_repeat($label,32);
  $bytes=nic_query($db,'SELECT binary_data FROM nic_user_documents WHERE user_id=? AND kind=? AND document_key=?',[$owner,'pdfs','shared-key'])->fetchColumn();
  if($bytes!=="%PDF-1.4 fixture ".$label.chr(0).chr(255))throw new RuntimeException('Restored PDF changed owner or bytes');
  $token=str_repeat($label,64);$csrf=nic_hash('csrf|'.$token,$c);
  nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[nic_hash('session|'.$token,$c),$owner,hash('sha256',$csrf),nic_now(3600),nic_now()]);
 }
 echo json_encode(['b'=>nic_hash('csrf|'.str_repeat('b',64),$c),'e'=>nic_hash('csrf|'.str_repeat('e',64),$c)]);
}elseif(($argv[1]??'')==='maintenance-auth-fixture'){
 nic_totp_table($db);nic_totp_reset_table($db);
 $owner=str_repeat('c',32);
 $step=intdiv(time(),30);
 do {
  $secret=random_bytes(20);
  $codes=array_map(static fn($offset)=>nic_totp_code($secret,$step+$offset),[-1,0,1,2]);
 } while ($codes[1][0]!=='0'||count(array_unique($codes))!==count($codes)||in_array('000000',$codes,true));
 nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',[$owner,'admin@example.test','Admin','Test','admin',nic_now(),nic_now()]);
 nic_query($db,'INSERT INTO nic_totp(user_id,secret_cipher,enabled,recovery_hashes) VALUES (?,?,1,?)',[$owner,nic_totp_encrypt($secret,$c),'[]']);
 $code='12345678';
 foreach(['c','b'] as $label){
  $id=str_repeat($label,64);
  nic_query($db,'INSERT INTO nic_challenges(id,user_id,code_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[$id,str_repeat($label,32),nic_hash($id.'|'.$code,$c),nic_now(600),nic_now()]);
 }
 echo json_encode(['step'=>$step,'factors'=>$codes,'code'=>$code]);
}elseif(($argv[1]??'')==='employee-policy'){
 $owner=str_repeat('f',32);$token=str_repeat('f',64);$csrf=nic_hash('csrf|'.$token,$c);
 $mode=$argv[2]??'seed';
 if($mode==='seed'){
  nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',[$owner,'employee@example.test','Employee','Test','employee',nic_now(),nic_now()]);
  nic_query($db,"INSERT INTO nic_totp(user_id,secret_cipher,enabled,recovery_hashes) VALUES (?,?,1,'[]')",[$owner,nic_totp_encrypt(random_bytes(20),$c)]);
  nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[nic_hash('session|'.$token,$c),$owner,hash('sha256',$csrf),nic_now(3600),nic_now()]);
  echo $csrf;
 }elseif($mode==='allow'){
  nic_query($db,'INSERT INTO nic_employee_defaults(id,policy) VALUES (1,?)',[json_encode(['rights'=>['users.read'=>'allow','users.edit'=>'allow','users.block'=>'allow'],'limits'=>[]])]);
 }elseif($mode==='commerce'){
  $policy=['rights'=>['users.read'=>'allow','grants.create'=>'allow','coupons.create'=>'allow'],
   'limits'=>['accessDays'=>30,'settlements'=>3,'discountPercent'=>20,'discountCents'=>500,'redemptions'=>2]];
  nic_query($db,'INSERT INTO nic_employee_permissions(user_id,policy) VALUES (?,?) ON DUPLICATE KEY UPDATE policy=VALUES(policy)',
   [$owner,json_encode($policy,JSON_THROW_ON_ERROR)]);
 }elseif($mode==='deny'){
  nic_query($db,'INSERT INTO nic_employee_permissions(user_id,policy) VALUES (?,?)',[$owner,json_encode(['rights'=>['users.read'=>'deny'],'limits'=>['accessDays'=>90]])]);
  $snapshot=nic_backup_snapshot($db);
  $table=$snapshot['tables']['nic_employee_permissions'];
  if($table['count']!==1)throw new RuntimeException('Employee policy missing from backup');
  $old=$snapshot;
  foreach(['nic_employee_permissions','nic_employee_defaults'] as $name)unset($old['schema'][$name],$old['tables'][$name]);
  $old['schemaHash']=hash('sha256',nic_backup_json($old['schema']));
  $migrated=nic_backup_migrate($old,$snapshot['schema']);
  if($migrated['tables']['nic_employee_permissions']['count']!==0)throw new RuntimeException('Legacy backup implicitly grants employee rights');
 }else throw new RuntimeException('Unknown employee fixture');
}elseif(($argv[1]??'')==='maintenance-on'){
 nic_maintenance_set(true);echo 'on';
}elseif(($argv[1]??'')==='maintenance-off'){
 nic_maintenance_set(false);echo 'off';
}elseif(($argv[1]??'')==='backup-v2'){
 $snapshot=nic_backup_snapshot($db);$pass='synthetic backup test password';
 $envelope=nic_backup_pack($snapshot,$pass);
 if(nic_backup_open($envelope,$pass)!==$snapshot)throw new RuntimeException('V2 roundtrip failed');
 $large=['test'=>base64_encode(random_bytes(2500000))];$multi=nic_backup_pack($large,$pass);
 if($multi['partsCount']<2||nic_backup_open($multi,$pass)!==$large)throw new RuntimeException('Multipart roundtrip failed');
 $bad=$multi;[$bad['parts'][0],$bad['parts'][1]]=[$bad['parts'][1],$bad['parts'][0]];
 try{nic_backup_open($bad,$pass);throw new RuntimeException('Reordered parts accepted');}catch(InvalidArgumentException $expected){}
 $bad=$envelope;$bad['parts'][0]['tag']=base64_encode(random_bytes(16));
 try{nic_backup_open($bad,$pass);throw new RuntimeException('Tampered part accepted');}catch(InvalidArgumentException $expected){}
 $db->exec('ALTER TABLE nic_user_data ADD COLUMN backup_nullable VARCHAR(64) NULL');
 $migrated=nic_backup_migrate($snapshot,nic_backup_schema($db));
 if(!in_array('nic_user_data.backup_nullable',$migrated['migration']['columns'],true))throw new RuntimeException('Migration missing');
 nic_backup_replace($db,$migrated);
 $before=nic_backup_snapshot($db);
 $db->exec("UPDATE nic_user_data SET backup_nullable='changed'");
 $after=nic_backup_snapshot($db);
 nic_maintenance_set(true);
 try{
  nic_restore_journal($before,$after,'synthetic.json');
  if(nic_restore_resume_check($db)!=='committed')throw new RuntimeException('Resume committed detection failed');
  nic_backup_replace($db,$before);
  if(nic_restore_resume_check($db)!=='rolled-back')throw new RuntimeException('Resume rollback detection failed');
  $db->exec("UPDATE nic_user_data SET backup_nullable='unexpected'");
  try{nic_restore_resume_check($db);throw new LogicException('Ambiguous database accepted');}catch(RuntimeException $expected){}
 }finally{if(is_file(nic_restore_journal_path()))unlink(nic_restore_journal_path());nic_maintenance_set(false);}
 echo 'PASS: multipart encryption, reordered/tampered part rejection, nullable migration and interrupted restore verification';
}elseif(($argv[1]??'')==='product-fulfillment'){
 $owner=str_repeat('e',32);
 $product='settlement';
 $remaining=static fn()=> (int)nic_query($db,"SELECT SUM(remaining) FROM nic_product_grants WHERE user_id=? AND product='settlement' AND revoked_at IS NULL",[$owner])->fetchColumn();
 if($remaining()!==2)throw new RuntimeException('Unexpected test quota');
 $db->beginTransaction();
 if(!nic_fulfill_product_grant($db,$owner,$product,'failed-delivery'))throw new RuntimeException('Grant unavailable');
 $db->rollBack();
 if($remaining()!==2)throw new RuntimeException('Failed output charged quota');
 $db->beginTransaction();
 if(!nic_fulfill_product_grant($db,$owner,$product,'first-output')||
    !nic_fulfill_product_grant($db,$owner,$product,'first-output')||
    !nic_fulfill_product_grant($db,$owner,$product,'second-output')||
    nic_fulfill_product_grant($db,$owner,$product,'third-output'))throw new RuntimeException('Invalid fulfillment state');
 $db->commit();
 if($remaining()!==0)throw new RuntimeException('Incorrect remaining quota');
 $draft=nic_checkout_coupon_quote($db,'STAFF-2026','own-report',1490);
 if($draft!==null)throw new RuntimeException('Draft voucher accepted');
 nic_query($db,'UPDATE nic_coupons SET enabled=1 WHERE code=?',['STAFF-2026']);
 $quote=nic_checkout_coupon_quote($db,'staff-2026','own-report',1490);
 if($quote['totalCents']!==1192||$quote['discountCents']!==298||
    nic_checkout_coupon_quote($db,'STAFF-2026','settlement',1490)!==null||
    (int)nic_query($db,'SELECT used FROM nic_coupons WHERE code=?',['STAFF-2026'])->fetchColumn()!==0)
    throw new RuntimeException('Invalid checkout quote');
 echo 'PASS: rollback, idempotent fulfillment, quota exhaustion and scoped coupon quote';
}elseif(($argv[1]??'')==='guest-transfer-account'){
 $owner=str_repeat('d',32);$token=str_repeat('d',64);$csrf=nic_hash('csrf|'.$token,$c);
 nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',
   [$owner,'guest-transfer@example.test','Test','Gast','user',nic_now(),nic_now()]);
 nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)',
   [nic_hash('session|'.$token,$c),$owner,hash('sha256',$csrf),nic_now(3600),nic_now()]);
 echo json_encode(['d'=>$csrf],JSON_THROW_ON_ERROR);
}elseif(($argv[1]??'')==='backup-contact-guard'){
 $snapshot=nic_backup_snapshot($db);
 $cols=array_flip(array_column($snapshot['schema']['nic_user_data']['columns'],'COLUMN_NAME'));
 $table=&$snapshot['tables']['nic_user_data'];
 $removed=false;
 foreach($table['rows'] as &$row){
  if($row[$cols['namespace']]!==base64_encode('settlement-state'))continue;
  $payload=json_decode(base64_decode($row[$cols['payload']],true),true,64,JSON_THROW_ON_ERROR);
  if(empty($payload['deletedContacts']))continue;
  unset($payload['deletedContacts']);
  $row[$cols['payload']]=base64_encode(nic_backup_json($payload));
  $removed=true;
 }
 unset($row);
 if(!$removed)throw new RuntimeException('Kontakt-Löschregister aus Testbestand fehlt.');
 $table['sha256']=hash('sha256',nic_backup_json($table['rows']));
 try{nic_backup_replace($db,$snapshot);throw new RuntimeException('Veraltete Sicherung wurde übernommen.');}
 catch(InvalidArgumentException $expected){if(!str_contains($expected->getMessage(),'Kontaktlöschung'))throw $expected;}
 unset($table);
 $snapshot=nic_backup_snapshot($db);$table=&$snapshot['tables']['nic_user_data'];$removed=false;
 foreach($table['rows'] as &$row){
  if($row[$cols['namespace']]!==base64_encode('settlement-state'))continue;
  $payload=json_decode(base64_decode($row[$cols['payload']],true),true,64,JSON_THROW_ON_ERROR);
  if(empty($payload['deletedMasterRecords']))continue;
  unset($payload['deletedMasterRecords']);
  $row[$cols['payload']]=base64_encode(nic_backup_json($payload));
  $removed=true;
 }
 unset($row);
 if(!$removed)throw new RuntimeException('Stammdaten-Löschregister aus Testbestand fehlt.');
 $table['sha256']=hash('sha256',nic_backup_json($table['rows']));
 try{nic_backup_replace($db,$snapshot);throw new RuntimeException('Veraltete Stammdaten wurden übernommen.');}
 catch(InvalidArgumentException $expected){if(!str_contains($expected->getMessage(),'Stammdatenlöschung'))throw $expected;}
 unset($table);
 $snapshot=nic_backup_snapshot($db);$table=&$snapshot['tables']['nic_user_data'];
 $table['rows']=array_values(array_filter($table['rows'],static fn($row)=>$row[$cols['namespace']]!==base64_encode(NIC_DOCUMENT_DELETIONS)));
 if(count($table['rows'])===$table['count'])throw new RuntimeException('Dokument-Löschregister aus Testbestand fehlt.');
 $table['count']=count($table['rows']);
 $table['sha256']=hash('sha256',nic_backup_json($table['rows']));
 try{nic_backup_replace($db,$snapshot);throw new RuntimeException('Veraltete Dokument-Sicherung wurde übernommen.');}
 catch(InvalidArgumentException $expected){if(!str_contains($expected->getMessage(),'Dokumentlöschung'))throw $expected;}
 echo 'PASS: backup without current deletion registries refused';
}elseif(($argv[1]??'')==='backup-scoped'){
 // Actual disposable MariaDB DML roundtrips for both scopes, including binary content.
 $pass='synthetic scoped backup passphrase';
 $before=nic_backup_snapshot($db);$schema=$before['schema'];
 $users=nic_backup_open(nic_backup_pack(nic_backup_snapshot($db,'users'),$pass),$pass);
 $website=nic_backup_open(nic_backup_pack(nic_backup_snapshot($db,'website'),$pass),$pass);
 if(array_intersect_key($users['tables'],$website['tables'])||array_diff_key($before['tables'],$users['tables']+$website['tables']+['nic_audit'=>true]))
    throw new RuntimeException('Scope coverage or overlap');
 foreach([[$users,'website'],[$website,'users'],[$website,'full']] as [$snapshot,$wrong]){
    try{nic_backup_require_scope($snapshot,$wrong);throw new LogicException('Wrong scope accepted');}catch(InvalidArgumentException $expected){}
 }
 try{nic_backup_restore_empty($db,$users);throw new LogicException('Partial cold restore accepted');}catch(InvalidArgumentException $expected){}
 $broken=$website;unset($broken['tables']['nic_media']);
 try{nic_backup_validate($broken,$schema);throw new LogicException('Missing website table accepted');}catch(InvalidArgumentException $expected){}
 $db->exec("UPDATE nic_settings SET revision=revision+100");
 $db->exec("UPDATE nic_media SET file_data=CONCAT(file_data,'changed')");
 $db->exec("UPDATE nic_user_data SET backup_probe='scoped user change'");
 $db->exec("UPDATE nic_user_documents SET binary_data=CONCAT(binary_data,'changed') WHERE binary_data IS NOT NULL");
 $changed=nic_backup_snapshot($db);
 $after=nic_backup_combine($changed,$website);
 nic_backup_replace($db,$after,'website');
 $restored=nic_backup_snapshot($db);
 if($restored['tables']!==$after['tables'])throw new RuntimeException('Website recovery changed unrelated data');
 foreach($users['tables'] as $name=>$table)if($restored['tables'][$name]!==$changed['tables'][$name])throw new RuntimeException('Website restore changed user data');
 // Change the website again so user restore must retain the newer website state.
 $db->exec("UPDATE nic_settings SET revision=revision+200");
 $db->exec("UPDATE nic_media SET file_data=CONCAT(file_data,'newer website')");
 $changed=nic_backup_snapshot($db);
 $after=nic_backup_combine($changed,$users);
 nic_backup_replace($db,$after,'users');
 $restored=nic_backup_snapshot($db);
 if($restored['tables']!==$after['tables'])throw new RuntimeException('User recovery changed unrelated data');
 foreach($website['tables'] as $name=>$table)if($restored['tables'][$name]!==$changed['tables'][$name])throw new RuntimeException('User restore changed website data');
 foreach($users['tables'] as $name=>$table)if($restored['tables'][$name]!==$table)throw new RuntimeException('User restore lost data');
 nic_backup_replace($db,$before);
 echo 'PASS: encrypted independent user and website backups, actual recovery with binary data, scope and completeness checks; full recovery retained';
}elseif(($argv[1]??'')==='backup-api-factor'){
 // Reissue a synthetic test session and a current factor for each request so CI need not wait for time steps.
 // No production endpoint or factor replay policy is modified.
 $owner=str_repeat('c',32);$token=str_repeat('c',64);$csrf=nic_hash('csrf|'.$token,$c);
 $secret=str_repeat('z',20);
 nic_query($db,"INSERT INTO nic_totp(user_id,secret_cipher,enabled,recovery_hashes,last_step) VALUES (?,?,1,'[]',-1) ON DUPLICATE KEY UPDATE secret_cipher=VALUES(secret_cipher),enabled=1,last_step=-1",[$owner,nic_totp_encrypt($secret,$c)]);
 nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE csrf_hash=VALUES(csrf_hash),expires_at=VALUES(expires_at)',[nic_hash('session|'.$token,$c),$owner,hash('sha256',$csrf),nic_now(3600),nic_now()]);
 echo json_encode(['csrf'=>$csrf,'factor'=>nic_totp_code($secret,intdiv(time(),30))]);
}elseif(($argv[1]??'')==='backup-api-mutate'){
 $scope=$argv[2]??'';
 if($scope==='website'){$db->exec("UPDATE nic_settings SET revision=revision+1000");$db->exec("UPDATE nic_budget_statistics SET monthly_income=monthly_income+100");}
 elseif($scope==='users')$db->exec("UPDATE nic_user_documents SET binary_data=CONCAT(binary_data,'API mutation') WHERE binary_data IS NOT NULL");
 else throw new RuntimeException('Unknown scope');
}elseif(($argv[1]??'')==='backup-api-hashes'){
 $snapshot=nic_backup_snapshot($db);
 $out=[];
 foreach(['website','users'] as $scope){
  $selected=array_intersect_key($snapshot['tables'],nic_backup_scope_tables($snapshot['schema'],$scope));
  unset($selected['nic_totp']); // Fresh 2FA legitimately changes the factor record.
  $out[$scope]=hash('sha256',nic_backup_json($selected));
 }
 echo json_encode($out);
}elseif(($argv[1]??'')==='backup-current'){
 $snapshot=nic_backup_snapshot($db);
 $db->exec("UPDATE nic_user_data SET backup_probe='changed'");
 nic_backup_replace($db,$snapshot);
 if(nic_query($db,"SELECT backup_probe FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[str_repeat('b',32)])->fetchColumn()!=='Unicode test field')throw new RuntimeException('Restore current failed');
 if((int)nic_query($db,'SELECT COUNT(*) FROM nic_sessions')->fetchColumn()!==0)throw new RuntimeException('Old sessions remain');
 echo 'PASS: replacement of existing database';
}elseif(($argv[1]??'')==='backup-target-guard'){
 foreach([null,$c['db'],array_replace($c['db'],['name'=>'nic_ci_other']),array_replace($c['db'],['user'=>'other_user'])] as $target){
  try{nic_backup_target_config(array_replace($c,['backup_restore_db'=>$target]));throw new RuntimeException('Unsafe target accepted');}catch(InvalidArgumentException $expected){}
 }
 $target=array_replace($c['db'],['name'=>'nic_recovery','user'=>'nic_recovery_user']);
 if(nic_backup_target_config(array_replace($c,['backup_restore_db'=>$target]))['db']!==$target)throw new RuntimeException('Valid target refused');
 echo "PASS: missing, live and partially shared restore targets refused";
}elseif(($argv[1]??'')==='settlement-reset'){
 require $private.'/settlement-reset.php';
 $owner=str_repeat('f',32);$email='reset-fixture@example.test';
 nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,verified_at,created_at) VALUES (?,?,?,?,?,?,?)',[$owner,$email,'Reset','Fixture','admin',nic_now(),nic_now()]);
 $draft=['modelVersion'=>2,'contactVersion'=>1,'contacts'=>['contact-test'=>['Mieter/in','Test','Tenant']],
  'objects'=>[['id'=>'object-test','fields'=>['propertyName'=>'Fixture'],'wealthBasis'=>['value'=>123]]],
  'units'=>[['id'=>'unit-test','objectId'=>'object-test','name'=>'Fixture']],
  'leases'=>[['id'=>'lease-test','unitId'=>'unit-test','tenantId'=>'contact-test','start'=>'2025-01-01','end'=>'','periods'=>[]]],
  'fields'=>(object)[],'rows'=>[]];
 $values=['nic-settlement-draft-v1'=>nic_backup_json($draft),'nic-settlement-archive-v1'=>nic_backup_json([['id'=>'archive-test','objectId'=>'object-test','unitId'=>'unit-test','leaseId'=>'lease-test','tenantId'=>'contact-test','pdfId'=>'pdf-test']]),'nic-settlement-letter-template-v1'=>'keep-template','nic-settlement-import-logs-v1'=>'[]'];
 $payload=['values'=>$values,'deletedContacts'=>['retired-contact'],'deletedMasterRecords'=>['objects'=>['retired-object']]];
 nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,?,?)',[$owner,'settlement-state',nic_backup_json($payload),7,nic_now()]);
 foreach(['pdfs'=>'pdf-test','attachments'=>'attachment-test','contactdocs'=>'contactdoc-test','objectdocs'=>'objectdoc-test','logos'=>'logo-test'] as $kind=>$key)
  nic_query($db,'INSERT INTO nic_user_documents(user_id,kind,document_key,metadata,binary_data,binary_field,mime_type,updated_at) VALUES (?,?,?,?,?,?,?,?)',[$owner,$kind,$key,nic_backup_json(['id'=>$key]),'%PDF-1.4 fixture','pdf','application/pdf',nic_now()]);
 $db->beginTransaction();nic_document_tombstones_extend($db,$owner,[['pdfs','retired-pdf']]);$db->commit();
 try{
  $before=reset_owner_inventory($db,$owner,$email)['summary'];
  if($before['records']['contacts']!==1||$before['retiredFields']['draft']!==1)throw new RuntimeException('Inventory missing record/retired field.');
  $snapshot=nic_backup_snapshot($db);
  try{reset_apply($db,$owner,$email,str_repeat('0',64),$snapshot);throw new LogicException('Stale plan accepted.');}catch(RuntimeException $e){if(!str_contains($e->getMessage(),'Approved plan changed'))throw $e;}
  if(reset_owner_inventory($db,$owner,$email)['summary']!==$before)throw new RuntimeException('Rejected reset mutated state.');
  $result=reset_apply($db,$owner,$email,$before['planHash'],$snapshot);
  $updated=json_decode(nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$owner])->fetchColumn(),true,64,JSON_THROW_ON_ERROR);
  $tombstones=nic_document_tombstones($db,$owner);
  if(array_sum($result['records'])!==0||$result['revision']!==8||$result['documents']!==['logos'=>1]||$updated['values']['nic-settlement-letter-template-v1']!=='keep-template'||isset($updated['values']['nic-settlement-import-logs-v1'])||!in_array('contact-test',$updated['deletedContacts'],true)||!in_array('retired-contact',$updated['deletedContacts'],true)||!in_array('object-test',$updated['deletedMasterRecords']['objects'],true)||!in_array('retired-object',$updated['deletedMasterRecords']['objects'],true)||!isset($tombstones['pdfs']['retired-pdf'],$tombstones['pdfs']['pdf-test'],$tombstones['objectdocs']['objectdoc-test']))throw new RuntimeException('Reset did not preserve required data or deletion registers.');
  $legacy=$draft;$legacy['contacts']=[['Mieter/in','Legacy','Fixture']];unset($legacy['contactVersion']);
  nic_query($db,"UPDATE nic_user_data SET payload=? WHERE user_id=? AND namespace='settlement-state'",[nic_backup_json(['values'=>['nic-settlement-draft-v1'=>nic_backup_json($legacy)]]),$owner]);
  $legacyReview=reset_owner_inventory($db,$owner,$email)['summary'];
  if(!$legacyReview['legacy']||$legacyReview['applyAvailable']||$legacyReview['records']['contacts']!==1)throw new RuntimeException('Legacy inventory is not read-only scoped.');
  echo 'PASS: owner-scoped reset, legacy read-only inventory, stale approval rollback, retired fields, preserved account/template/logo and tombstones.';
 }finally{nic_query($db,'DELETE FROM nic_users WHERE id=?',[$owner]);}
}elseif(($argv[1]??'')==='backup-unknown-schema'){
 $db->exec('CREATE TABLE nic_unclassified (id INT PRIMARY KEY) ENGINE=InnoDB');
 try{nic_backup_snapshot($db);throw new LogicException('Unclassified table was silently ignored');}catch(RuntimeException $e){if(!str_contains($e->getMessage(),'Unclassified table'))throw $e;}
 finally{$db->exec('DROP TABLE nic_unclassified');}
 echo "PASS: unknown table blocks backup";
}elseif(($argv[1]??'')==='check-delete'){
 foreach(['nic_users','nic_user_data','nic_user_documents','nic_sessions','nic_totp','nic_totp_reset_required','nic_challenges','nic_email_changes'] as $table){
  $key=$table==='nic_users'?'id':'user_id';
  if((int)nic_query($db,"SELECT COUNT(*) FROM $table WHERE $key=?",[str_repeat('a',32)])->fetchColumn()!==0)throw new RuntimeException('Account residue: '.$table);
 }
 if((int)nic_query($db,'SELECT COUNT(*) FROM nic_user_data WHERE user_id=?',[str_repeat('b',32)])->fetchColumn()!==1)throw new RuntimeException('Other account changed');
 echo "PASS: account deletion cascade";
}else exit(1);
