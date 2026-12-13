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
$branded=nic_mail_payload($config,'tenant@example.test','Abrechnung 2025',"<script>Test</script>\n\nMit freundlichen Grüßen\nMüller",['settlementFooter'=>true,...$options]);
[$brandedHeaders,$brandedContent]=explode("\r\n\r\n",$branded['message'],2);
check(str_contains($brandedHeaders,'multipart/mixed'),'Branded message retains mixed PDF attachments');
check(str_contains($brandedContent,'multipart/alternative')&&str_contains($brandedContent,'multipart/related'),'Plain and HTML alternatives with related logo');
preg_match_all('/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+\/=\r\n]+?)(?=\r\n--nic-)/',$brandedContent,$encodedParts);
$decoded=array_map(fn($part)=>base64_decode(preg_replace('/\s/','',$part),true),$encodedParts[1]);
check(count($decoded)===5,'Five MIME leaf parts');
check(str_contains($decoded[0],"Müller\n\n\nDiese Abrechnung wurde mit neustart-immocheck.de erstellt."),'Plain footer with spacing');
check(str_contains($decoded[1],'&lt;script&gt;Test&lt;/script&gt;')&&!str_contains($decoded[1],'<script>'),'HTML body safely escaped');
check(str_contains($decoded[1],'padding-bottom:32px')&&str_contains($decoded[1],'width="24" height="24"'),'Signature spacing and small logo');
check(preg_match('~<a href="https://www\.neustart-immocheck\.de/"[^>]*>neustart-immocheck\.de</a>~',$decoded[1])===1,'Footer link');
preg_match('/Content-ID: <([^>]+)>/',$brandedContent,$cid);
check(isset($cid[1])&&str_contains($decoded[1],'cid:'.$cid[1]),'Inline logo CID matches');
check($decoded[2]===base64_decode(NIC_SETTLEMENT_MAIL_ICON,true)&&str_starts_with($decoded[2],"\x89PNG\r\n\x1a\n"),'Embedded original PNG');
check($decoded[3]===$files[0]['bytes']&&$decoded[4]===$files[1]['bytes'],'PDF contents unchanged');
check(strlen($branded['message'])<250000,'MIME overhead fits conservative size allowance');
check(!preg_match('/^Bcc:/mi',$brandedHeaders),'Branded SMTP still hides BCC');
$oauthBranded=nic_mail_payload($config,'tenant@example.test','Abrechnung 2025',$body,['settlementFooter'=>true,'includeBccHeader'=>true,...$options]);
check(str_contains($oauthBranded['message'],'Bcc: <landlord@example.test>'),'OAuth BCC header retained');
check(str_contains($oauthBranded['message'],'multipart/related')&&str_contains($oauthBranded['message'],'Content-ID: <immocheck-'),'OAuth includes embedded footer logo');
check(str_contains($oauthBranded['message'],'filename="immocheck-icon.png"'),'OAuth includes inline PNG');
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


foreach(['127.0.0.1','10.1.2.3','169.254.169.254','192.168.1.1','100.64.0.1','::1','::ffff:127.0.0.1','fe80::1','fc00::1','2002:7f00:1::1'] as $ip)check(!nic_personal_smtp_public_ip($ip),'Reject non-public IP '.$ip);

$personal=['settlement_mail_oauth'=>['google'=>['delivery_ready'=>false]]];
$personal['settlement_mail_oauth']['google']['test_account']='owner@example.test';
$personal['settlement_mail_oauth']['google']['test_recipient']='receiver@example.test';
check(nic_mail_oauth_delivery_policy($personal,'google','owner@example.test')===['deliveryReady'=>true,'testRecipient'=>'receiver@example.test'],'OAuth restricted test policy');
check(nic_mail_oauth_delivery_policy($personal,'google','other@example.test')===['deliveryReady'=>false],'OAuth not publicly released');

// Shared-database pilot is fail-closed even if an operator enables a provider prematurely.
$personal['settlement_mail_oauth']['google']['delivery_ready']=true;
check(nic_mail_account_policy($personal,'owner-a','google','owner@example.test')===['deliveryReady'=>false],'Default pilot denies unlisted owner');
$personal['settlement_mail_pilot_owners']=['owner-a'];
check(nic_mail_account_policy($personal,'owner-a','google','owner@example.test')===['deliveryReady'=>true,'testRecipient'=>'receiver@example.test'],'Pilot enforces fixed recipient even when delivery_ready true');
check(nic_mail_account_policy($personal,'owner-b','google','owner@example.test')===['deliveryReady'=>false],'Pilot rejects different owner with same address');
check(nic_mail_account_policy($personal,'owner-a','google','other@example.test')===['deliveryReady'=>false],'Pilot rejects different sender');
$personal['settlement_mail_account_mode']='invalid';
check(nic_mail_account_policy($personal,'owner-a','google','owner@example.test')===['deliveryReady'=>false],'Unknown mode denies');
$personal['settlement_mail_account_mode']='released';
check(nic_mail_account_policy($personal,'owner-b','google','other@example.test')===['deliveryReady'=>true],'Explicit released mode uses provider policy');
