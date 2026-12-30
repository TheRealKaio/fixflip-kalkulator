"""Temporary, authenticated STRATO runtime probe. No live database writes or release changes."""
import hashlib
import json
import os
import secrets
import stat
import time
from pathlib import Path
from strato_activate import origin_ips, operation_id, APEX, WWW, origin_request
from strato_publish import connection
from strato_sftp_check import CheckError, validate_root
from strato_stage import existing, read_regular, write_new

SOURCE = Path('server/webspace/immocheck-private')
def run(sftp, root, token, ips):
    private = root.rsplit('/',1)[0] + '/immocheck-private'
    if not stat.S_ISDIR(sftp.lstat(private).st_mode):
        raise CheckError('Private directory invalid.')
    if b'Require all denied' not in read_regular(sftp,private+'/.htaccess',4096):
        raise CheckError('Private directory protection missing.')
    suffix = 'nic-acceptance-' + token + '-' + secrets.token_hex(8)
    directory = private + '/' + suffix
    endpoint = root + '/api/' + suffix + '.php'
    secret = secrets.token_hex(32)
    digest = hashlib.sha256(secret.encode()).hexdigest()
    freenet_transport_test = os.environ.get('NIC_FREENET_TRANSPORT_TEST') == 'true'
    icloud_transport_test = os.environ.get('NIC_ICLOUD_TRANSPORT_TEST') == 'true'
    mail_test = os.environ.get('NIC_SETTLEMENT_MAIL_TEST') == 'true'
    envelope_test = os.environ.get('NIC_SETTLEMENT_ENVELOPE_TEST') == 'true'
    code = r'''<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
if(($_SERVER['REQUEST_METHOD']??'')!=='GET'||time()>EXPIRY||!hash_equals('DIGEST',hash('sha256',$_SERVER['HTTP_X_NIC_PREVIEW_TOKEN']??''))){
 http_response_code(403);echo '{"ok":false}';exit;
}
try{
 $private=dirname(__DIR__,2).'/immocheck-private';
 $probe=$private.'/SUFFIX';
 require $probe.'/app.php';
 if(ALLOW_PROVIDER_TRANSPORT_TEST&&($_GET['providerTransportProbe']??'')==='1'){
  $family=($_GET['family']??'')==='6'?6:4;
  $index=filter_var($_GET['address']??'0',FILTER_VALIDATE_INT,['options'=>['min_range'=>0,'max_range'=>7]]);
  if($index===false){http_response_code(400);exit;}
  $result=['providerTransportProbe'=>true,'family'=>$family,'addressIndex'=>$index,'ports'=>[]];
  $host='TRANSPORT_HOST';
  $records=@dns_get_record($host,$family===6?DNS_AAAA:DNS_A);
  if(!is_array($records)){echo json_encode($result+['stage'=>'dns-unavailable']);exit;}
  $addresses=array_values(array_filter(array_column($records,$family===6?'ipv6':'ip'),'nic_personal_smtp_public_ip'));
  if(!$addresses){echo json_encode($result+['stage'=>'no-public-address']);exit;}
  $addresses=array_values(array_unique($addresses));
  sort($addresses,SORT_STRING);
  $result['publicAddresses']=count($addresses);
  if(!isset($addresses[$index])){echo json_encode($result+['stage'=>'address-no-longer-in-dns']);exit;}
  $ip=$addresses[$index];
  $destination=str_contains($ip,':')?'['.$ip.']':$ip;
  foreach([TRANSPORT_PORTS] as $port){
   $context=stream_context_create(['ssl'=>['verify_peer'=>true,'verify_peer_name'=>true,'peer_name'=>$host,'allow_self_signed'=>false]]);
   $phase='tcp-connect';
   $socket=@stream_socket_client('tcp://'.$destination.':'.$port,$errno,$errstr,4,STREAM_CLIENT_CONNECT,$context);
   if(!$socket){$result['ports'][$port]=['stage'=>$phase,'socketError'=>$errno];continue;}
   stream_set_timeout($socket,4);
   $read=static function()use($socket): int {
    for($i=0;$i<32;$i++){
     $line=fgets($socket,4096);
     if(!is_string($line)||!preg_match('/\A([2-5][0-9]{2})([ -])/',$line,$reply))return 0;
     if($reply[2]===' ')return (int)$reply[1];
    }
    return 0;
   };
   try{
    if($port===587){
     $phase='smtp-greeting';if($read()!==220)throw new RuntimeException();
     $phase='ehlo';if(!fwrite($socket,"EHLO immocheck.local\r\n")||$read()!==250)throw new RuntimeException();
     $phase='starttls';if(!fwrite($socket,"STARTTLS\r\n")||$read()!==220)throw new RuntimeException();
    }
    $phase='tls';if(@stream_socket_enable_crypto($socket,true,STREAM_CRYPTO_METHOD_TLS_CLIENT)!==true)throw new RuntimeException();
    if($port===465){$phase='smtp-greeting';if($read()!==220)throw new RuntimeException();}
    $phase='encrypted-ehlo';if(!fwrite($socket,"EHLO immocheck.local\r\n")||$read()!==250)throw new RuntimeException();
    $result['ports'][$port]=['stage'=>'tls-and-smtp-ok'];
    @fwrite($socket,"QUIT\r\n");
   }catch(Throwable $e){$result['ports'][$port]=['stage'=>$phase,'timedOut'=>stream_get_meta_data($socket)['timed_out']];}
   finally{fclose($socket);}
  }
  echo json_encode($result);exit;
 }
 $config=require $private.'/config.php';
 $db=nic_db($config);
 $testRecipient='fixture@example.test';
 $approvedRecipientHash='b56a6f7e54a6edd536ce8a92ed85555748d43ce16544e077f67c0acf077ffb13';
 $smtp=$config['smtp']??[];
 $smtpConfigured=is_array($smtp)&&isset($smtp['host'],$smtp['port'],$smtp['encryption'],$smtp['user'],$smtp['password'],$smtp['from'],$smtp['from_name']);
 $approvedRecipientAvailable=is_string(nic_query($db,'SELECT email FROM nic_users WHERE SHA2(LOWER(email),256)=? AND verified_at IS NOT NULL LIMIT 1',[$approvedRecipientHash])->fetchColumn());

 if(ALLOW_ENVELOPE_TEST&&($_GET['smtpEnvelopeProbe']??'')==='1'){
  $target=nic_query($db,'SELECT email FROM nic_users WHERE SHA2(LOWER(email),256)=? AND verified_at IS NOT NULL LIMIT 1',[$approvedRecipientHash])->fetchColumn();
  if(!is_string($target)){echo '{"smtpEnvelopeProbe":true,"ok":false,"stage":"recipient-not-confirmed"}';exit;}
  try{
   nic_send_message($smtp,$target,'Neustart ImmoCheck – SMTP-Prüfung','',null,['fromName'=>'Neustart ImmoCheck','replyTo'=>$target],true);
   echo '{"smtpEnvelopeProbe":true,"ok":true,"dataTransmitted":false}';
  }catch(Throwable $e){
   $known=['SMTP TLS required','SMTP configuration','SMTP unavailable','SMTP response','Invalid SMTP response','SMTP rejected','Unexpected SMTP response','SMTP write','SMTP TLS','Invalid mail address','Invalid mail header'];
   $stage=in_array($e->getMessage(),$known,true)?$e->getMessage():'unexpected-failure';
   echo json_encode(['smtpEnvelopeProbe'=>true,'ok'=>false,'stage'=>$stage,'dataTransmitted'=>false]);
  }
  exit;
 }
 if(ALLOW_MAIL_TEST&&($_GET['settlementMailTest']??'')==='1'){
  $testRecipient=nic_query($db,'SELECT email FROM nic_users WHERE SHA2(LOWER(email),256)=? AND verified_at IS NOT NULL LIMIT 1',
   [$approvedRecipientHash])->fetchColumn();
  if(!is_string($testRecipient)){echo '{"smtpDeliveryProbe":true,"ok":false,"stage":"recipient-not-confirmed"}';exit;}
  $claim=fopen($probe.'/mail-test.claim','x');
  if($claim===false){http_response_code(409);echo '{"smtpDeliveryProbe":true,"ok":false,"stage":"claim-unavailable"}';exit;}
  fclose($claim);
  try {
   // Match the standard transport, using its configured sender and a generated fixture PDF.
   nic_send_message($smtp,$testRecipient,'Neustart ImmoCheck – Test Standardversand',
    'Dies ist eine vereinbarte Test-E-Mail. Die angehängte PDF ist eine synthetische Testabrechnung.',
    base64_decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUgODQyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggNzkgPj4Kc3RyZWFtCkJUIC9GMSAxNCBUZiA1MCA3ODAgVGQgKE5ldXN0YXJ0IEltbW9DaGVjayAtIHN5bnRoZXRpc2NoZSBUZXN0YWJyZWNobnVuZykgVGogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjQ0MAolJUVPRgo=',true));
   echo '{"smtpDeliveryProbe":true,"ok":true,"smtpAccepted":true,"smtpCode":250}';
  }catch(NicSmtpRejected $e){
   echo json_encode(['smtpDeliveryProbe'=>true,'ok'=>false,'stage'=>$e->getMessage()==='SMTP DATA rejected'?'message-rejected':'rejected-before-message','smtpCode'=>$e->getCode(),'enhancedStatus'=>$e->enhancedStatus,'category'=>$e->category]);
  }catch(NicSmtpOutcomeUnknown $e){
   echo '{"smtpDeliveryProbe":true,"ok":false,"stage":"acceptance-unknown"}';
  }catch(Throwable $e){
   $allowed=['SMTP TLS required','SMTP configuration','SMTP unavailable','SMTP response','Invalid SMTP response','Unexpected SMTP response','SMTP write','SMTP TLS','Invalid mail address','Invalid mail header'];
   $stage=in_array($e->getMessage(),$allowed,true)?$e->getMessage():'unexpected-failure';
   echo json_encode(['smtpDeliveryProbe'=>true,'ok'=>false,'stage'=>$stage]);
  }
  exit;
 }
 $mailDefaults=nic_clean_settings(['version'=>1]);
 if(!nic_mail_access($mailDefaults,'central',true)||nic_mail_access($mailDefaults,'central',false)
  ||nic_mail_access(['access'=>['mail'=>['module'=>'hidden']]],'central',true))throw new RuntimeException('Mail policy');

 $db->exec('SET TRANSACTION READ ONLY');
 $db->beginTransaction();
 try{
  $tables=nic_query($db,'SELECT TABLE_NAME,ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')->fetchAll(PDO::FETCH_ASSOC);
  // Match the current classified backup schema, including the user access,
  // permission and entitlement tables. Do not query or print customer rows.
  $expected=['nic_users','nic_settings','nic_user_data','nic_user_documents','nic_totp','nic_totp_reset_required','nic_sessions','nic_challenges','nic_rate_limits','nic_email_changes','nic_audit','nic_statistics_daily','nic_budget_statistics','nic_budget_statistics_windows','nic_media','nic_employee_defaults','nic_employee_permissions','nic_coupons','nic_product_grants','nic_product_usage'];
  $names=array_column($tables,'TABLE_NAME');
  $missing=array_values(array_diff($expected,$names));
  $unknown=array_values(array_diff($names,$expected));
  $engines=!array_filter($tables,static fn($t)=>$t['ENGINE']!=='InnoDB');
  $schemaInventoryVerified=false;
  // Validate classified schema metadata without initializing tables (which
  // would write to the live database) or exposing customer-specific values.
  if(!$missing&&!$unknown&&$engines){
   $schemaInventoryVerified=count(nic_backup_schema($db))===count($expected);
   if(!$schemaInventoryVerified)throw new RuntimeException('Schema inventory');
  }
  if(!in_array('nic_user_data',$missing,true)&&nic_mail_reply_address($db,['id'=>bin2hex(random_bytes(16)),'email'=>$testRecipient])!==$testRecipient)
   throw new RuntimeException('Reply address');

  $db->rollBack();
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
 $pass=bin2hex(random_bytes(24));
 $synthetic=['test'=>base64_encode(random_bytes(2400000))];
 $packed=nic_backup_pack($synthetic,$pass);
 if($packed['partsCount']<2||nic_backup_open($packed,$pass)!==$synthetic)throw new RuntimeException('Multipart');
 $bad=$packed;$bad['parts'][0]['tag']=base64_encode(random_bytes(16));
 try{nic_backup_open($bad,$pass);throw new LogicException('Tampering accepted');}catch(InvalidArgumentException $expected){}
 $file=$probe.'/synthetic.json';
 $json=nic_backup_json($packed);
 if(file_put_contents($file,$json,LOCK_EX)!==strlen($json)||!chmod($file,0600))throw new RuntimeException('Private write');
 try{if(nic_backup_open(json_decode(file_get_contents($file),true,64,JSON_THROW_ON_ERROR),$pass)!==$synthetic)throw new RuntimeException('Private readback');}finally{unlink($file);}
 $shared=nic_maintenance_lock();if($shared===false)throw new RuntimeException('Shared lock');
 try{if(nic_maintenance_lock(true)!==false)throw new RuntimeException('Exclusive lock bypass');}finally{flock($shared,LOCK_UN);fclose($shared);}
 $exclusive=nic_maintenance_lock(true);if($exclusive===false)throw new RuntimeException('Exclusive lock');
 try{nic_maintenance_set(true);if(!nic_maintenance_active())throw new RuntimeException('Marker');nic_maintenance_set(false);if(nic_maintenance_active())throw new RuntimeException('Marker cleanup');}finally{if(nic_maintenance_active())nic_maintenance_set(false);flock($exclusive,LOCK_UN);fclose($exclusive);}
 echo json_encode(['ok'=>true,'php'=>PHP_VERSION,'databaseReadOnly'=>true,'missingTables'=>$missing,'unknownTables'=>$unknown,'innodb'=>$engines,'schemaInventoryVerified'=>$schemaInventoryVerified,'multipart'=>true,'tamperRejected'=>true,'privateFileRoundtrip'=>true,'isolatedMaintenanceLock'=>true,'isolatedMarker'=>true,'smtpConfigured'=>$smtpConfigured,'settlementMailPersonalReplyReady'=>($config['settlement_mail_personal_reply_ready']??false)===true,'approvedRecipientAvailable'=>$approvedRecipientAvailable]);
}catch(Throwable $e){http_response_code(500);echo json_encode(['ok'=>false,'errorType'=>get_class($e)]);}
'''.replace('ALLOW_PROVIDER_TRANSPORT_TEST', 'true' if freenet_transport_test or icloud_transport_test else 'false').replace('TRANSPORT_HOST', 'smtp.mail.me.com' if icloud_transport_test else 'mx.freenet.de').replace('TRANSPORT_PORTS', '587' if icloud_transport_test else '465,587').replace('ALLOW_ENVELOPE_TEST', 'true' if envelope_test else 'false').replace('ALLOW_MAIL_TEST', 'true' if mail_test else 'false').replace('EXPIRY',str(int(time.time())+600)).replace('DIGEST',digest).replace('SUFFIX',suffix).encode()
    created=[]
    if existing(sftp,directory) is not None or existing(sftp,endpoint) is not None:
        raise CheckError('Probe path collision.')
    sftp.mkdir(directory,mode=0o700)
    try:
        for name in ('app.php','smtp.php','schema.sql'):
            path=directory+'/'+name
            payload=(SOURCE/name).read_bytes()
            write_new(sftp,path,payload);created.append(path)
            sftp.chmod(path,0o600)
            if read_regular(sftp,path,500000)!=payload:
                raise CheckError('Probe source transfer failed.')
        write_new(sftp,endpoint,code)
        try:
            if read_regular(sftp,endpoint,50000)!=code:
                raise CheckError('Probe endpoint transfer failed.')
            for ip in ips:
                for host in (APEX,WWW):
                    path='/api/'+suffix+'.php'
                    if origin_request(host,ip,path,'GET')[0]!=403:
                        raise CheckError('Unauthenticated probe access not rejected.')
                    status,_,body,_=origin_request(host,ip,path,'GET',preview_token=secret)
                    result=json.loads(body)
                    if status!=200 or result.get('ok') is not True:
                        raise CheckError('Runtime probe failed: '+str(result.get('errorType','HTTP '+str(status))))
                    print(host+': '+json.dumps(result,ensure_ascii=False),flush=True)
                    if result['unknownTables'] or not result['innodb']:
                        raise CheckError('Unclassified or nontransactional database tables.')
                    if result['missingTables']:
                        print('Schema prerequisites still missing; production restore not approved.',flush=True)
                        raise CheckError('Database schema not complete.')
                    if result.get('schemaInventoryVerified') is not True:
                        raise CheckError('Classified schema inventory not verified.')
            if freenet_transport_test or icloud_transport_test:
                provider_name = 'iCloud' if icloud_transport_test else 'Freenet'
                for family in (4, 6):
                    address_count = 1
                    index = 0
                    while index < address_count:
                        status, _, body, _ = origin_request(
                            WWW, next(iter(ips)), f'/api/{suffix}.php?providerTransportProbe=1&family={family}&address={index}',
                            'GET', preview_token=secret)
                        result = json.loads(body)
                        if status != 200 or result.get('providerTransportProbe') is not True:
                            raise CheckError('The protected provider transport probe did not return its marker.')
                        print(provider_name+' transport probe: '+json.dumps(result,ensure_ascii=False),flush=True)
                        address_count = min(result.get('publicAddresses', 0), 2 if icloud_transport_test else 8)
                        index += 1
            if envelope_test:
                status, _, body, _ = origin_request(WWW, next(iter(ips)), '/api/'+suffix+'.php?smtpEnvelopeProbe=1', 'GET', preview_token=secret)
                result=json.loads(body)
                if status != 200 or result.get('smtpEnvelopeProbe') is not True:
                    raise CheckError('Query-based SMTP probe did not reach the protected handler (HTTP '+str(status)+').')
                print('SMTP envelope probe: '+json.dumps(result,ensure_ascii=False),flush=True)
                if result.get('ok') is not True:
                    raise CheckError('SMTP envelope check did not pass.')
            if mail_test:
                if not ips:
                    raise CheckError('No verified STRATO origin available.')
                status, _, body, _ = origin_request(WWW, next(iter(ips)), '/api/'+suffix+'.php?settlementMailTest=1', 'GET', preview_token=secret)
                result=json.loads(body)
                if result.get('smtpDeliveryProbe') is not True:
                    raise CheckError('The protected SMTP delivery handler did not return its marker (HTTP '+str(status)+').')
                print('SMTP delivery probe: '+json.dumps(result,ensure_ascii=False),flush=True)
                if status != 200 or result.get('smtpAccepted') is not True:
                    raise CheckError('The test mail was not confirmed. No automatic retry.')
                print('PASS: STRATO SMTP accepted the approved standard-transport message with the synthetic PDF.',flush=True)
        finally:
            if existing(sftp,endpoint) is not None:
                if read_regular(sftp,endpoint,50000)!=code:
                    raise CheckError('Probe endpoint changed externally.')
                sftp.remove(endpoint)
    finally:
        for name in ('synthetic.json','maintenance.active','maintenance.lock','mail-test.claim'):
            path=directory+'/'+name
            if existing(sftp,path) is not None:sftp.remove(path)
        for path in reversed(created):sftp.remove(path)
        sftp.rmdir(directory)
    print('PASS: STRATO candidate PHP runtime, read-only database inventory, private synthetic encrypted file roundtrip and isolated maintenance locks. No live restore, no live maintenance activation, no release deployment.',flush=True)

if __name__=='__main__':
    root=validate_root(os.environ.get('STRATO_SFTP_ROOT','/immocheck-web').rstrip('/'))
    token=operation_id(os.environ['STRATO_OPERATION_ID'])
    with connection() as sftp:
        run(sftp,root,token,origin_ips())
