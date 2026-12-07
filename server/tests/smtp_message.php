<?php
declare(strict_types=1);
require dirname(__DIR__).'/webspace/immocheck-private/app.php';

function check(bool $condition, string $message): void {
    if (!$condition) throw new RuntimeException($message);
}

$config=['from'=>'mail@example.test','from_name'=>'ImmoCheck'];
$body="Guten Tag,\n\nIhre Abrechnung ist im Anhang.";
$files=[
    ['name'=>'Abrechnung.pdf','bytes'=>"%PDF-1.7\nSynthetic statement"],
    ['name'=>'Anlage 1.pdf','bytes'=>"%PDF-1.7\nSynthetic attachment"],
];
$options=[
    'fromName'=>'Müller',
    'replyTo'=>'landlord@example.test',
    'cc'=>['copy@example.test'],
    'bcc'=>['landlord@example.test','copy@example.test'],
    'attachments'=>$files,
];
$payload=nic_mail_payload($config,'tenant@example.test','Abrechnung 2025',$body,$options);
[$headers,$content]=explode("\r\n\r\n",$payload['message'],2);
check($payload['recipients']===['tenant@example.test','copy@example.test','landlord@example.test'],'Envelope recipients');
check(str_contains($headers,'From: =?UTF-8?B?'.base64_encode('Müller').'?= <mail@example.test>'),'Personal name with technical sender');
check(str_contains($headers,"\r\nReply-To: <landlord@example.test>"),'Reply-To');
check(str_contains($headers,"\r\nCc: <copy@example.test>"),'Visible CC');
check(!preg_match('/^Bcc:/mi',$headers),'BCC must be envelope-only');
check(str_contains($content,base64_encode($body)),'Text body');
foreach ($files as $file) {
    check(str_contains($content,'filename="'.$file['name'].'"'),'PDF name');
    check(str_contains($content,base64_encode($file['bytes'])),'Unmodified PDF bytes');
}
$plain=nic_mail_payload($config,'tenant@example.test','Anmeldecode','123456',[]);
check(!str_contains($plain['message'],'multipart/'),'Plain login message remains supported');
$invalid=[
    fn()=>nic_mail_payload($config,'tenant@example.test',"Test\r\nBcc: other@example.test",$body,[]),
    fn()=>nic_mail_payload($config,'tenant@example.test','Test',$body,['fromName'=>"Name\r\nBcc: other@example.test"]),
    fn()=>nic_mail_payload($config,'tenant@example.test','Test',$body,['replyTo'=>"one@example.test\r\nBcc: other@example.test"]),
    fn()=>nic_mail_payload($config,'tenant@example.test','Test',$body,['bcc'=>['not-an-address']]),
    fn()=>nic_mail_payload($config,'tenant@example.test','Test',$body,['attachments'=>[['name'=>"A\r\n.pdf",'bytes'=>'%PDF-']]]),
];
foreach ($invalid as $compose) {
    try {
        $compose();
        throw new RuntimeException('Invalid header accepted');
    } catch (InvalidArgumentException $expected) {
    }
}
$defaults=nic_clean_settings(['version'=>1]);
check($defaults['access']['mail']===array_fill_keys(['module','central','account'],'users'),'Mail admin defaults');
foreach (['central','account'] as $method) {
    check(nic_mail_access($defaults,$method,true),'Authenticated default for '.$method);
    check(!nic_mail_access($defaults,$method,false),'Guest default for '.$method);
    $rules=['access'=>['mail'=>['module'=>'all',$method=>'all']]];
    check(!nic_mail_access($rules,$method,false),'Guest hard limit for '.$method);
    $rules['access']['mail'][$method]='hidden';
    check(!nic_mail_access($rules,$method,true),'Disabled method for '.$method);
    $rules['access']['mail']=['module'=>'hidden',$method=>'all'];
    check(!nic_mail_access($rules,$method,true),'Disabled parent for '.$method);
}
check($defaults['access']['mailLimits']===['dailyLimit'=>100,'recipientLimit'=>10,'sizeLimit'=>15,'allowCopies'=>true],'Compatible mail limit defaults');
check(nic_mail_limits(['access'=>['mailLimits'=>['dailyLimit'=>3,'recipientLimit'=>2,'sizeLimit'=>8,'allowCopies'=>false]]])
    ===['dailyLimit'=>3,'recipientLimit'=>2,'sizeLimit'=>8,'allowCopies'=>false],'Configured mail limits');
$rejection=NicSmtpRejected::fromReply(550,'550 5.7.1 DMARC failed for private@example.test');
check($rejection->getCode()===550&&$rejection->enhancedStatus==='5.7.1'&&$rejection->category==='sender-authentication','Structured SMTP rejection');
check(!str_contains($rejection->getMessage(),'private@example.test'),'SMTP rejection omits private provider text');
$unclassified=NicSmtpRejected::fromReply(550,'550 private@example.test');
check($unclassified->enhancedStatus===null&&$unclassified->category===null,'Unknown responses remain unclassified');
$oauthConfig=['pepper'=>str_repeat('p',64),'settlement_mail_oauth'=>['credential_key'=>str_repeat('a',64)]];
$state='microsoft.'.str_repeat('d',64);
check(nic_mail_oauth_state($oauthConfig,'owner','session',$state)!==nic_mail_oauth_state($oauthConfig,'owner','different',$state),'OAuth state bound to session');
check(nic_mail_oauth_state($oauthConfig,'owner','session',$state)!==nic_mail_oauth_verifier($oauthConfig,'owner','session',$state),'OAuth state and PKCE domains separated');
$grant=nic_mail_oauth_encrypt($oauthConfig,'owner','microsoft','account@example.test',['refresh_token'=>'fixture-token']);
check(!str_contains(json_encode($grant,JSON_THROW_ON_ERROR),'fixture-token')&&!$grant['deliveryReady'],'OAuth credential encrypted and pending');
$policyConfig=['settlement_mail_oauth'=>['microsoft'=>[
    'test_account'=>'owner@example.test','test_recipient'=>'Receiver@example.test',
]]];
check(nic_mail_oauth_delivery_policy($policyConfig,'microsoft','owner@example.test')
    ===['deliveryReady'=>true,'testRecipient'=>'receiver@example.test'],'OAuth test account bound to allowlisted recipient');
check(nic_mail_oauth_delivery_policy($policyConfig,'microsoft','other@example.test')
    ===['deliveryReady'=>false],'OAuth testing does not enable another sender');
check(nic_mail_oauth_delivery_policy($policyConfig,'google','owner@example.test')
    ===['deliveryReady'=>false],'OAuth testing does not enable another provider');
$policyConfig['settlement_mail_oauth']['microsoft']['delivery_ready']=true;
check(nic_mail_oauth_delivery_policy($policyConfig,'microsoft','other@example.test')
    ===['deliveryReady'=>true],'Production release does not inherit the test recipient restriction');
echo "SMTP message checks passed\n";


// Personal SMTP foundation: operator allowlist, encrypted owner-bound credentials, public destinations.
$personal=['settlement_mail_smtp'=>['credential_key'=>str_repeat('ab',32),'providers'=>[
    'fixture'=>['enabled'=>true,'host'=>'smtp.example.test','port'=>465,'encryption'=>'tls','delivery_ready'=>false],
    'disabled'=>['enabled'=>false,'host'=>'smtp.example.test','port'=>465,'encryption'=>'tls'],
    'unsafe'=>['enabled'=>true,'host'=>'127.0.0.1','port'=>465,'encryption'=>'tls'],
    'clear'=>['enabled'=>true,'host'=>'smtp.example.test','port'=>25,'encryption'=>'none'],
]]];
check(nic_personal_smtp_profile($personal,'fixture')!==null,'Configured TLS provider');
foreach(['disabled','unsafe','clear','google','unknown'] as $provider)check(nic_personal_smtp_profile($personal,$provider)===null,'Reject unavailable profile '.$provider);
foreach(['127.0.0.1','10.1.2.3','169.254.169.254','192.168.1.1','100.64.0.1','::1','::ffff:127.0.0.1','fe80::1','fc00::1','2002:7f00:1::1'] as $ip)check(!nic_personal_smtp_public_ip($ip),'Reject non-public IP '.$ip);
$grant=nic_personal_smtp_seal($personal,'owner-a','fixture','owner@example.test','synthetic-password');
check(!str_contains(json_encode($grant),'synthetic-password'),'No plaintext grant');
$opened=nic_personal_smtp_open($personal,'owner-a',$grant,'owner@example.test');
check($opened['password']==='synthetic-password'&&$opened['from']==='owner@example.test'&&$opened['personal_account']===true,'Owner-bound SMTP credentials');
foreach([
    fn()=>nic_personal_smtp_open($personal,'owner-b',$grant,'owner@example.test'),
    fn()=>nic_personal_smtp_open($personal,'owner-a',$grant,'other@example.test'),
    fn()=>nic_personal_smtp_open($personal,'owner-a',array_replace($grant,['tag'=>base64_encode(str_repeat('x',16))]),'owner@example.test'),
] as $attempt){
    $rejected=false;try{$attempt();}catch(RuntimeException $e){$rejected=true;}
    check($rejected,'Reject mismatched or modified SMTP grant');
}
echo "Personal SMTP foundation: profile gating, encryption and network address restrictions passed.\n";

$personal['settlement_mail_smtp']['providers']['fixture']['test_account']='owner@example.test';
$personal['settlement_mail_smtp']['providers']['fixture']['test_recipient']='receiver@example.test';
check(nic_mail_oauth_delivery_policy($personal,'fixture','owner@example.test')===['deliveryReady'=>true,'testRecipient'=>'receiver@example.test'],'Personal SMTP restricted test policy');
check(nic_mail_oauth_delivery_policy($personal,'fixture','other@example.test')===['deliveryReady'=>false],'Personal SMTP not publicly released');

// Shared-database pilot is fail-closed even if an operator enables a provider prematurely.
$personal['settlement_mail_smtp']['providers']['fixture']['delivery_ready']=true;
check(nic_mail_account_policy($personal,'owner-a','fixture','owner@example.test')===['deliveryReady'=>false],'Default pilot denies unlisted owner');
$personal['settlement_mail_pilot_owners']=['owner-a'];
check(nic_mail_account_policy($personal,'owner-a','fixture','owner@example.test')===['deliveryReady'=>true,'testRecipient'=>'receiver@example.test'],'Pilot enforces fixed recipient even when delivery_ready true');
check(nic_mail_account_policy($personal,'owner-b','fixture','owner@example.test')===['deliveryReady'=>false],'Pilot rejects different owner with same address');
check(nic_mail_account_policy($personal,'owner-a','fixture','other@example.test')===['deliveryReady'=>false],'Pilot rejects different sender');
$personal['settlement_mail_account_mode']='invalid';
check(nic_mail_account_policy($personal,'owner-a','fixture','owner@example.test')===['deliveryReady'=>false],'Unknown mode denies');
$personal['settlement_mail_account_mode']='released';
check(nic_mail_account_policy($personal,'owner-b','fixture','other@example.test')===['deliveryReady'=>true],'Explicit released mode uses provider policy');

$personal['settlement_mail_smtp']['providers']['custom']=['enabled'=>true];
$connection=['host'=>'SMTP.Example.test','port'=>587,'encryption'=>'starttls','username'=>'fixture-user'];
check(nic_personal_smtp_available($personal,'custom')&&nic_personal_smtp_profile($personal,'custom')===null,'Custom availability never supplies a default endpoint');
foreach([
    ['host'=>'127.0.0.1'], ['host'=>'localhost'], ['host'=>'https://smtp.example.test'],
    ['host'=>'user@smtp.example.test'], ['port'=>25], ['encryption'=>'tls'], ['username'=>"user\r\nQUIT"],
] as $invalid){
    check(nic_personal_smtp_custom_connection(array_replace($connection,$invalid))===null,'Reject unsafe custom connection');
}
$grant=nic_personal_smtp_seal($personal,'owner-a','custom','owner@example.test','synthetic-password',$connection);
$serialized=json_encode($grant,JSON_THROW_ON_ERROR);
foreach(['smtp.example.test','fixture-user','synthetic-password'] as $privateValue){
    check(!str_contains($serialized,$privateValue),'Custom connection details encrypted');
}
$opened=nic_personal_smtp_open($personal,'owner-a',$grant,'owner@example.test');
check($opened['host']==='smtp.example.test'&&$opened['port']===587&&$opened['encryption']==='starttls','Encrypted custom endpoint round trip');
check($opened['user']==='fixture-user'&&$opened['from']==='owner@example.test'&&$opened['password']==='synthetic-password','Custom username separate from verified sender');
$personal['settlement_mail_smtp']['providers']['custom']['enabled']=false;
$rejected=false;
try{nic_personal_smtp_open($personal,'owner-a',$grant,'owner@example.test');}catch(RuntimeException $e){$rejected=true;}
check($rejected,'Disabling custom SMTP blocks saved grants');
