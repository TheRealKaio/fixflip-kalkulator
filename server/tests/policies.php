<?php
declare(strict_types=1);
require dirname(__DIR__).'/webspace/immocheck-private/app.php';
function check(bool $value,string $message): void {if(!$value)throw new RuntimeException($message);}
$mode=$argv[1]??'normal';
$c=['pepper'=>str_repeat('t',64)];
if($mode==='settings-invalid'){nic_clean_settings(['version'=>1,'access'=>['pdfShare'=>'false']]);throw new RuntimeException('invalid accepted');}
if($mode==='email-invalid'){nic_email("x@example.com\r\nBcc: y@example.com");throw new RuntimeException('header injection accepted');}
if($mode==='normal'){
 $externalPerson=static function(string $source,string $number): array {
  $fields=array_fill(0,16,null);
  $fields[0]='Mieter/in';
  $fields[1]='Testkontakt';
  $fields[15]=['source'=>$source,'number'=>$number];
  return $fields;
 };
 $checkExternal=static fn(array $contacts)=>nic_validate_versioned_contact_draft(json_encode([
  'contactVersion'=>1,'contacts'=>(object)$contacts,'objects'=>[],'units'=>[],'leases'=>[]
 ],JSON_THROW_ON_ERROR));
 $a=$externalPerson(' ERP Nord ','0007');
 $b=$externalPerson('ERP Süd','0007');
 $valid=$checkExternal(['person-a'=>$a,'person-b'=>$b]);
 check($valid->contacts->{'person-a'}[15]->number==='0007','external reference leading zeros preserved');
 check($valid->contacts->{'person-b'}[15]->source==='ERP Süd','same number allowed for a distinct source');
 check($checkExternal(['separate-account'=>$a])->contacts->{'separate-account'}[15]->number==='0007','external identity scoped to own contact directory');
 foreach([
  ['person-a'=>$a,'person-b'=>$externalPerson('erp  nord','0007')],
  ['person-a'=>$externalPerson('','0007')],
  ['person-a'=>$externalPerson('ERP',str_repeat('0',201))],
 ] as $invalid){
  try{$checkExternal($invalid);throw new RuntimeException('Invalid external reference unexpectedly accepted');}
  catch(InvalidArgumentException $expected){}
 }
 $joint=$a;
 $joint[16]=['firstName'=>'Lisien','lastName'=>'Schmitz'];
 $jointDirectory=$checkExternal(['person-a'=>$joint])->contacts;
 check(count((array)$jointDirectory)===1,'joint contract retains a single contact');
 check($jointDirectory->{'person-a'}[16]->lastName==='Schmitz','joint contract partner retained');
 $joint[16]['lastName']='';
 try{$checkExternal(['person-a'=>$joint]);throw new RuntimeException('Partial contract partner unexpectedly accepted');}
 catch(InvalidArgumentException $expected){}
 $residentDraft=[
  'contacts'=>(object)['person-a'=>$a,'resident-a'=>['Mitbewohner','Erika','Muster']],
  'objects'=>[],'units'=>[],
  'leases'=>[['id'=>'lease-a','unitId'=>'unit-a','tenantId'=>'person-a','start'=>'2025-01-01','end'=>'',
   'residents'=>[['id'=>'occupancy-a','contactId'=>'resident-a','role'=>'Untermieter','start'=>'','end'=>'2025-06-30']]]]
 ];
 $validateDraft=static fn(array $draft)=>nic_validate_versioned_contact_draft(json_encode($draft,JSON_THROW_ON_ERROR));
 check($validateDraft($residentDraft)->leases[0]->residents[0]->contactId==='resident-a','resident role linked by contact ID');
 $residentDraft['leases'][0]['residents'][0]['contactId']='missing';
 try{$validateDraft($residentDraft);throw new RuntimeException('Orphaned resident unexpectedly accepted');}
 catch(InvalidArgumentException $expected){}
 // Independent next-year drafts stay in the same authenticated state and deletion registry.
 $followId='a0000000-0000-4000-8000-000000000001';
 $followModel=(object)['contacts'=>(object)[],'objects'=>[(object)['id'=>'obj']],
  'units'=>[(object)['id'=>'unit','objectId'=>'obj']],'leases'=>[],
  'activeFollowUpId'=>$followId,'followUpDrafts'=>[(object)['id'=>$followId,'objectId'=>'obj','unitId'=>'unit',
   'sourceYear'=>'2025','year'=>'2026','periodStart'=>'2026-01-01','periodEnd'=>'2026-12-31','fields'=>(object)['wizardYear'=>'2026'],
   'rows'=>[['umlagefaehig',['Wasser','Verbrauch','2.400,00','245','49','480,00'],[],(object)[]]],
   'references'=>(object)[],'payments'=>(object)[],'manualTemplatePrepared'=>false]]];
 nic_validate_follow_up_drafts($followModel);
 $later=json_decode(json_encode($followModel,JSON_THROW_ON_ERROR),false,64,JSON_THROW_ON_ERROR);
 $later->followUpDrafts[0]->year='2027';$later->followUpDrafts[0]->fields->wizardYear='2027';
 $later->followUpDrafts[0]->periodStart='2027-01-01';$later->followUpDrafts[0]->periodEnd='2027-12-31';
 nic_validate_follow_up_drafts($later);

 check(isset(nic_master_draft_ids($followModel)['followUpDrafts'][$followId]),'follow-up UUID in master deletion registry');
 $followState=['values'=>['nic-settlement-draft-v1'=>json_encode($followModel,JSON_THROW_ON_ERROR)]];
 foreach(['edit','billing','archive','step2','step3','step4'] as $required)
  check(in_array($required,nic_settlement_changed_rules($followState,[]),true),'follow-up save permission '.$required);
 foreach(['wrong-unit','duplicate','wrong-active','invalid-period','same-year','earlier-year','bad-year','different-fields-year'] as $case){
  $bad=json_decode(json_encode($followModel,JSON_THROW_ON_ERROR),false,64,JSON_THROW_ON_ERROR);
  if($case==='wrong-unit')$bad->followUpDrafts[0]->unitId='foreign-unit';
  if($case==='duplicate')$bad->followUpDrafts[]=$bad->followUpDrafts[0];
  if($case==='wrong-active')$bad->activeFollowUpId='unknown';
  if($case==='invalid-period')$bad->followUpDrafts[0]->periodEnd='2026-02-31';
  if(in_array($case,['same-year','earlier-year','bad-year'],true)){$year=['same-year'=>'2025','earlier-year'=>'2024','bad-year'=>'20'][$case];$bad->followUpDrafts[0]->year=$year;$bad->followUpDrafts[0]->fields->wizardYear=$year;}
  if($case==='different-fields-year')$bad->followUpDrafts[0]->fields->wizardYear='2027';
  try{nic_validate_follow_up_drafts($bad);throw new RuntimeException('Invalid follow-up accepted: '.$case);}catch(InvalidArgumentException $expected){}
 }
 check(nic_coupon_discount(1499,'percent',50)===750,'half cents round up');
 check(nic_coupon_discount(400,'fixed',500)===400,'fixed rebate capped at subtotal');
 check(nic_coupon_discount(1500,'percent',100)===1500,'full discount');
 $change=['old_email'=>'old@example.test','stage'=>'pending','expires_at'=>nic_now(60),'attempts'=>0];
 check(nic_email_change_valid($change,'old@example.test','pending'),'pending old confirmation');
 check(!nic_email_change_valid($change,'old@example.test','approved'),'new code requires old approval');
 check(!nic_email_change_valid($change,'other@example.test','pending'),'changed old address invalidates request');
 check(!nic_email_change_valid(array_replace($change,['expires_at'=>nic_now(-60)]),'old@example.test','pending'),'expired request rejected');
 check(!nic_email_change_valid(array_replace($change,['attempts'=>5]),'old@example.test','pending'),'attempts capped');

 foreach ([false,true] as $registration) foreach ([false,true] as $login) {
  $rules=['access'=>['registrationBlocked'=>$registration,'loginBlocked'=>$login]];
  check(nic_auth_allowed($rules,['role'=>'admin'],true),'admin must always be allowed');
  check(nic_auth_allowed($rules,['role'=>'user'],false)===!$login,'existing user login policy');
  check(nic_auth_allowed($rules,null,true)===(!$login&&!$registration),'registration policy');
  check(nic_auth_allowed($rules,['role'=>'user'],true)===(!$login&&!$registration),'pending code registration policy');
 }

 $s=nic_clean_settings(['version'=>1,'secret'=>'must disappear','access'=>['pdfDownload'=>false,'pdfShare'=>true]]);
 check(!isset($s['secret']),'unknown top-level settings retained');check($s['access']['calculators']===true,'missing defaults');check($s['access']['pdfDownload']===false,'false lost');
 foreach(['budget','own','rent','flip','finance'] as $calculator){
    check(nic_calculator_report_mode($s,'pdfDownload',$calculator)==='users','legacy PDF login rule migrated '.$calculator);
    check(nic_calculator_report_mode($s,'pdfShare',$calculator)==='all','legacy share rule migrated '.$calculator);
 }
 $reports=nic_clean_settings(['version'=>1,'access'=>['calculators'=>true,'pdfDownload'=>false],'contentSections'=>[
    'budget.pdf-download'=>['visible'=>true,'guestAllowed'=>true],
    'own.pdf-download'=>['visible'=>false,'guestAllowed'=>false],
    'rent.pdf-share'=>['visible'=>true,'guestAllowed'=>false]]]);
 check(nic_calculator_report_mode($reports,'pdfDownload','budget')==='all','individual rule overrides legacy global PDF switch');
 check(nic_calculator_report_mode($reports,'pdfDownload','own')==='hidden','hidden download protected');
 check(nic_calculator_report_mode($reports,'pdfShare','own')==='all','independent share rule');
 check(nic_calculator_report_mode($reports,'pdfShare','rent')==='users','share login rule');
 check(nic_calculator_report_mode($reports,'pdfDownload',null)==='hidden','legacy caller cannot bypass narrower calculator rule');
 $paid=nic_clean_settings(['version'=>1,'access'=>['paidFeatures'=>['budget.pdf-download'=>true,'settlement.settings'=>true,'settlement.share'=>false]]]);
 check($paid['access']['paidFeatures']===['budget.pdf-download'=>true,'settlement.settings'=>true],'payment planning flags saved without false entries');
 check(nic_calculator_report_mode($paid,'pdfDownload','budget')==='all'&&nic_settlement_access($paid,'settings',false),'payment metadata is not an active paywall');
 $reports['access']['calculators']=false;check(nic_calculator_report_mode($reports,'pdfDownload','budget')==='users','calculator master login remains');

 foreach (['module','contacts','objects','units','billing','import','manual','reports','download','share'] as $key) check($s['access']['settlement'][$key]==='all','settlement default '.$key);
 $rules=nic_clean_settings(['version'=>1,'access'=>['settlement'=>['module'=>'users','share'=>'hidden']]]);
 check($rules['access']['settlement']['module']==='users','settlement module rule');check($rules['access']['settlement']['share']==='hidden','settlement share rule');
 check(!nic_settlement_access($rules,'share',true),'hidden share cannot be accessed by authenticated user');
 check(!nic_settlement_access($rules,'contacts',false),'module login required');
 check(nic_settlement_access($rules,'contacts',true),'authenticated contact access');
 check(!nic_settlement_access(['access'=>['settlement'=>['module'=>'hidden']]],'contacts',true),'disabled module overrides subfunction');
 foreach(['import','manual','reports','download','share'] as $action)check(!nic_settlement_access(['access'=>['settlement'=>['billing'=>'hidden']]],$action,true),'billing parent restriction '.$action);
 check(nic_settlement_access(['access'=>['settlement'=>['billing'=>'hidden']]],'contacts',true),'billing restriction does not block contacts');
 $matrix=['heating'=>'hidden','meters'=>'users','objectHeating'=>'all','unitHeating'=>'hidden','objectMeters'=>'hidden','unitMeters'=>'all'];
 $rules=nic_clean_settings(['version'=>1,'access'=>['settlement'=>$matrix]]);
 foreach($matrix as $key=>$value)check($rules['access']['settlement'][$key]===$value,'settlement rule survives settings save '.$key);
 check(nic_settlement_access($rules,'objectHeating',false),'object heating separate from historical heating rule');
 check(!nic_settlement_access($rules,'unitHeating',true),'unit heating hidden');
 check(!nic_settlement_access($rules,'objectMeters',true),'object meters hidden');
 check(nic_settlement_access($rules,'unitMeters',false),'unit meters enabled separately');
 $newRules=['app','properties','sending','statistics','step1','step2','step3','step4','step5','view','edit','print','markSent','settings','objectWg','unitWg','objectFinancing','unitFinancing','subtenants','subtenantConditions'];
 foreach($newRules as $rule)foreach(['all','users','hidden'] as $mode){
    $matrix=nic_clean_settings(['version'=>1,'access'=>['settlement'=>[$rule=>$mode]]]);
    check($matrix['access']['settlement'][$rule]===$mode,'new rule saved '.$rule);
    check(nic_settlement_access($matrix,$rule,true)===($mode!=='hidden'),'authenticated '.$rule);
    check(nic_settlement_access($matrix,$rule,false)===($mode==='all'),'guest '.$rule);
 }
 $locked=nic_clean_settings(['version'=>1,'access'=>['settlement'=>['app'=>'hidden']]]);
 check(nic_settlement_access($locked,'module',false),'public content stays available');
 check(nic_settlement_access(['access'=>['settlement'=>['sending'=>'hidden']]],'settings',true),'settings independent of sending');
 check(nic_settlement_access(['access'=>['settlement'=>['settings'=>'hidden']]],'share',true),'disabling settings does not disable sending');
 $oldPrefs=['values'=>['nic-settlement-letter-format-v1'=>'old','nic-settlement-default-cc-v1'=>'true']];
 check(nic_settlement_changed_rules($oldPrefs,$oldPrefs)===[],'unchanged settings remain intact');
 $newPrefs=$oldPrefs;$newPrefs['values']['nic-settlement-default-cc-v1']='false';
 check(in_array('settings',nic_settlement_changed_rules($newPrefs,$oldPrefs),true),'direct settings mutation protected');

 foreach(array_diff($newRules,['app']) as $rule)check(!nic_settlement_access($locked,$rule,true),'app gate '.$rule);
 foreach([['properties','objectWg'],['units','unitFinancing'],['subtenants','subtenantConditions'],['step1','import'],['step2','manual'],['reports','view']] as [$parent,$child])
    check(!nic_settlement_access(['access'=>['settlement'=>[$parent=>'hidden',$child=>'all']]],$child,true),'parent rule '.$child);
 $before=['values'=>['nic-settlement-draft-v1'=>json_encode(['objects'=>[['id'=>'a','wg'=>true]],'leases'=>[['id'=>'lease','residents'=>[['id'=>'r','role'=>'Untermieter','shortTerm'=>['amountCents'=>20]]]]]])]];
 check(nic_settlement_changed_rules($before,$before)===[],'unchanged disabled data preserved');
 $after=$before;$draft=json_decode($after['values']['nic-settlement-draft-v1'],true);$draft['objects'][0]['wg']=false;$draft['leases'][0]['residents'][0]['shortTerm']['amountCents']=22;
 $after['values']['nic-settlement-draft-v1']=json_encode($draft);
 check(in_array('objectWg',nic_settlement_changed_rules($after,$before),true),'direct WG mutation protected');
 check(in_array('subtenantConditions',nic_settlement_changed_rules($after,$before),true),'direct subtenant condition mutation protected');
 $reviewOff=['access'=>['settlement'=>['reports'=>'hidden','sending'=>'all']]];
 check(nic_settlement_access($reviewOff,'archive',true)&&nic_settlement_access($reviewOff,'share',true)&&!nic_settlement_access($reviewOff,'view',true),'send only in combined archive');
 $sendOff=['access'=>['settlement'=>['reports'=>'all','sending'=>'hidden']]];
 check(nic_settlement_access($sendOff,'archive',true)&&nic_settlement_access($sendOff,'view',true)&&!nic_settlement_access($sendOff,'share',true),'review only in combined archive');
 $legacyReviewOff=nic_clean_settings(['version'=>1,'access'=>['settlement'=>['reports'=>'hidden']]]);
 check($legacyReviewOff['access']['settlement']['sending']==='hidden','legacy archive restriction migrates');
 $legacy=nic_clean_settings(['version'=>1,'access'=>['settlement'=>['heating'=>'hidden','meters'=>'users']]]);
 foreach(['objectHeating','unitHeating'] as $key)check($legacy['access']['settlement'][$key]==='hidden','legacy heating fallback '.$key);
 foreach(['objectMeters','unitMeters'] as $key)check($legacy['access']['settlement'][$key]==='users','legacy meters fallback '.$key);
 $content=['settlement'=>['title'=>'Mieterabrechnung','boxTitle'=>'Meine Box','description'=>'<p>Einleitung</p><h3>Mehr</h3><p>Text</p>']];
 $wire=nic_clean_settings(['version'=>1,'meta'=>['content'=>$content]]);
 check($wire['meta']['content']===$content,'legacy settings API must retain editable content transport');
 check(nic_email(' TEST@EXAMPLE.COM ')==='test@example.com','email normalization');check(nic_name(' Kai ')==='Kai','name trim');
 check(nic_hash('session|one',$c)!==nic_hash('session|two',$c),'hash separation');
 $test=new PDO('sqlite::memory:');$test->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$test->exec('PRAGMA foreign_keys=ON');
 $test->exec('CREATE TABLE nic_users(id TEXT PRIMARY KEY);CREATE TABLE nic_user_documents(user_id TEXT REFERENCES nic_users(id) ON DELETE CASCADE,document_key TEXT);CREATE TABLE nic_user_data(user_id TEXT REFERENCES nic_users(id) ON DELETE CASCADE,namespace TEXT);CREATE TABLE nic_sessions(user_id TEXT REFERENCES nic_users(id) ON DELETE CASCADE);CREATE TABLE nic_challenges(user_id TEXT REFERENCES nic_users(id) ON DELETE CASCADE);CREATE TABLE nic_settings(updated_by TEXT);CREATE TABLE nic_audit(actor_id TEXT,target_id TEXT)');
 $test->exec("INSERT INTO nic_users VALUES ('self'),('other');INSERT INTO nic_user_data VALUES ('self','settlement-state'),('other','settlement-state');INSERT INTO nic_user_documents VALUES ('self','pdf'),('other','pdf');INSERT INTO nic_sessions VALUES ('self'),('other');INSERT INTO nic_challenges VALUES ('self'),('other');INSERT INTO nic_settings VALUES ('self');INSERT INTO nic_audit VALUES ('self','other'),('other','self')");
 $test->beginTransaction();nic_remove_account($test,'self');$test->commit();
 check($test->query('SELECT id FROM nic_users')->fetchColumn()==='other','other account must remain');
 check($test->query('SELECT user_id FROM nic_user_data')->fetchAll(PDO::FETCH_COLUMN)===['other'],'personal data deleted only for selected account');
 check($test->query('SELECT user_id FROM nic_user_documents')->fetchAll(PDO::FETCH_COLUMN)===['other'],'personal files deleted only for selected account');
 foreach(['nic_sessions','nic_challenges'] as $table)check($test->query('SELECT user_id FROM '.$table)->fetchAll(PDO::FETCH_COLUMN)===['other'],'own tokens must be removed');
 check($test->query('SELECT updated_by FROM nic_settings')->fetchColumn()===null,'settings reference must be cleared');
 check((int)$test->query("SELECT COUNT(*) FROM nic_audit WHERE actor_id='self' OR target_id='self'")->fetchColumn()===0,'audit references must be cleared');
 $emailDb=new PDO('sqlite::memory:');$emailDb->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
 $emailDb->exec('CREATE TABLE nic_users(id TEXT PRIMARY KEY,email TEXT UNIQUE,status TEXT,role TEXT,verified_at TEXT);CREATE TABLE nic_sessions(user_id TEXT);CREATE TABLE nic_challenges(user_id TEXT);CREATE TABLE nic_email_changes(user_id TEXT)');
 $emailDb->exec("INSERT INTO nic_users VALUES ('owner','old@example.test','active','user','2026-01-01');INSERT INTO nic_users VALUES ('other','other@example.test','active','user','2026-01-01');INSERT INTO nic_sessions VALUES ('owner'),('owner'),('other');INSERT INTO nic_challenges VALUES ('owner'),('other');INSERT INTO nic_email_changes VALUES ('owner')");
 $emailDb->beginTransaction();$newEmail=nic_complete_email_change($emailDb,'owner','old@example.test',' NEW@EXAMPLE.TEST ');$emailDb->commit();
 check($newEmail==='new@example.test','new email normalized and returned');
 check(!nic_query($emailDb,'SELECT id FROM nic_users WHERE email=?',['old@example.test'])->fetchColumn(),'old email no longer logs in');
 $login=nic_query($emailDb,'SELECT id,status,role,verified_at FROM nic_users WHERE email=?',[nic_email('NEW@example.test')])->fetch(PDO::FETCH_ASSOC);
 check($login && $login['id']==='owner' && $login['status']==='active' && !empty($login['verified_at']),'new email eligible for login-code delivery');
 foreach(['nic_sessions','nic_challenges'] as $table)check(nic_query($emailDb,'SELECT user_id FROM '.$table)->fetchAll(PDO::FETCH_COLUMN)===['other'],'all owner sessions and codes revoked');
 check((int)$emailDb->query('SELECT COUNT(*) FROM nic_email_changes')->fetchColumn()===0,'email request consumed');
 // RFC 6238 SHA-1 test vector (six-digit truncation of the eight-digit vector).
 check(nic_totp_code('12345678901234567890',1)==='287082','TOTP RFC vector');
 check(nic_totp_step('12345678901234567890','287082',-1,59)===1,'TOTP time window');
 check(nic_totp_step('12345678901234567890','287082',1,59)===null,'TOTP replay rejected');
 check(nic_totp_base32('foo')==='MZXW6','Base32 vector');
 
 $totpSettings=nic_clean_settings(['version'=>1,'access'=>['totp'=>['admin'=>'disabled','user'=>'optional']]]);check($totpSettings['access']['totp']['admin']==='disabled'&&$totpSettings['access']['totp']['user']==='optional','independent TOTP policies');
 
 // Reset marker is owner-bound and removed on deletion (SQLite foreign-key test).
 $resetDb=new PDO('sqlite::memory:');$resetDb->exec('PRAGMA foreign_keys=ON;CREATE TABLE nic_users(id TEXT PRIMARY KEY);CREATE TABLE nic_totp_reset_required(user_id TEXT PRIMARY KEY REFERENCES nic_users(id) ON DELETE CASCADE,created_at TEXT);INSERT INTO nic_users VALUES (\'a\'),(\'b\');INSERT INTO nic_totp_reset_required VALUES (\'a\',\'2026-01-01\')');check(nic_totp_reset_required($resetDb,'a')&&!nic_totp_reset_required($resetDb,'b'),'reset required only for affected account');$resetDb->exec("DELETE FROM nic_users WHERE id='a'");check(!nic_totp_reset_required($resetDb,'a'),'reset marker cascades');
 
 // Recovery tool must not be reachable via HTTP or create a login session itself.
 $recoverSource=file_get_contents(__DIR__.'/../webspace/immocheck-private/recover-admin.php');
 check(str_contains($recoverSource,"PHP_SAPI!=='cli'"),'administrator recovery CLI only');
 check(str_contains($recoverSource,'stream_isatty(STDIN)'),'interactive recovery only');
 check(str_contains($recoverSource,'nic_totp_reset_account'),'shared data-preserving recovery');
 check(!str_contains($recoverSource,'INSERT INTO nic_sessions'),'recovery tool cannot create sessions');
 
 $mandatory=nic_clean_settings(['version'=>1,'access'=>['totp'=>['admin'=>'required','user'=>'optional']]]);check(nic_totp_required($mandatory,'admin')&&!nic_totp_required($mandatory,'user'),'role-specific mandatory 2FA');
 check(nic_hash('session-control|abc',$c)!==nic_hash('session|abc',$c),'session control ID domain separation');
 [$recoveryCodes,$recoveryHashes]=nic_new_recovery_codes('test-owner',$c);
 check(count($recoveryCodes)===10&&count(array_unique($recoveryCodes))===10&&count($recoveryHashes)===10,'ten distinct recovery codes');
 foreach($recoveryCodes as $index=>$code){check((bool)preg_match('/^[A-F0-9]{16}$/D',$code),'recovery code entropy format');check(hash_equals(nic_hash('totp-recovery|test-owner|'.$code,$c),$recoveryHashes[$index]),'owner-bound recovery hash');check(!hash_equals(nic_hash('totp-recovery|other-owner|'.$code,$c),$recoveryHashes[$index]),'no cross-account recovery hash');}
 check(nic_hash('export|owner|token|123',$c)!==nic_hash('export|other|token|123',$c),'export owner binding');
 check(nic_hash('export|owner|token|123',$c)!==nic_hash('export|owner|other|123',$c),'export session binding');
 $schemaParts=nic_schema_statements("-- test; comment\nCREATE TABLE first(id INT);\n  -- second; comment\nCREATE TABLE second(id INT);\n");
 check($schemaParts===['CREATE TABLE first(id INT)','CREATE TABLE second(id INT)'],'schema comments with semicolon ignored');
 $schemaParts=nic_schema_statements(file_get_contents(__DIR__.'/../webspace/immocheck-private/schema.sql'));
 check(count($schemaParts)>=10,'bundled schema statements present');
 foreach($schemaParts as $statement)check(str_starts_with($statement,'CREATE TABLE IF NOT EXISTS '),'schema contains only table creation statements');
 echo "PASS: input validation, public access defaults, independent flags, no unknown top-level settings, keyed hash separation\n";exit;
}
$db=new PDO('sqlite::memory:');$db->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
$db->exec('CREATE TABLE nic_users(id TEXT PRIMARY KEY,email TEXT,first_name TEXT,last_name TEXT,role TEXT,status TEXT,verified_at TEXT)');
$db->exec('CREATE TABLE nic_sessions(token_hash TEXT,user_id TEXT,csrf_hash TEXT,expires_at TEXT)');
$db->exec('CREATE TABLE nic_settings(id INTEGER PRIMARY KEY,payload TEXT NOT NULL);CREATE TABLE nic_totp(user_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL)');
$mandatoryModes=['totp-required-missing','totp-required-disabled','totp-required-active'];
$policy=['access'=>['totp'=>['admin'=>in_array($mode,$mandatoryModes,true)?'required':'optional','user'=>'optional']]];
nic_query($db,'INSERT INTO nic_settings VALUES (?,?)',[1,json_encode($policy,JSON_THROW_ON_ERROR)]);
if(in_array($mode,['totp-required-disabled','totp-required-active'],true))nic_query($db,'INSERT INTO nic_totp VALUES (?,?)',['u1',$mode==='totp-required-active'?1:0]);
$token=str_repeat('a',64);$csrf=nic_hash('csrf|'.$token,$c);$role=$mode==='ordinary'?'user':'admin';$status=$mode==='blocked'?'blocked':'active';
nic_query($db,'INSERT INTO nic_users VALUES (?,?,?,?,?,?,?)',['u1','test@example.com','Test','Person',$role,$status,nic_now()]);
nic_query($db,'INSERT INTO nic_sessions VALUES (?,?,?,?)',[nic_hash('session|'.$token,$c),'u1',hash('sha256',$csrf),$mode==='expired'?nic_now(-60):nic_now(60)]);
$_COOKIE['__Host-nic_session']=$mode==='unknown'?str_repeat('b',64):$token;
$_SERVER['REQUEST_METHOD']=$mode==='csrf-invalid'?'POST':'GET';$_SERVER['HTTP_X_NIC_CSRF']='wrong';
if(in_array($mode,['ordinary','admin','totp-required-active'],true)){$u=nic_admin($db,$c);check($u['role']==='admin','admin expected');echo 'PASS admin';exit;}
$u=nic_session($db,$c);echo 'unexpectedly authorized';
