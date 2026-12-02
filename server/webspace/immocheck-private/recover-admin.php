<?php
declare(strict_types=1);
// No HTTP recovery endpoint. Run only from a trusted server console.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require __DIR__.'/app.php';
if($argc!==2||$argv[1]==='--help'){
    fwrite(STDERR,"Usage: php recover-admin.php ADMIN_EMAIL\n");
    fwrite(STDERR,"Requires independent identity verification and interactive confirmation. No account data is deleted.\n");
    exit($argc===2?0:1);
}
if(!function_exists('stream_isatty')||!stream_isatty(STDIN)||!stream_isatty(STDOUT)){
    fwrite(STDERR,"Interactive trusted terminal required.\n");exit(1);
}
$email=nic_email($argv[1]);
try{
    $c=nic_config();$db=nic_db($c);
    nic_totp_table($db);nic_totp_reset_table($db);nic_email_change_table($db);
    $candidate=nic_query($db,"SELECT id,email,role,status,verified_at FROM nic_users WHERE email=? AND role='admin' AND status='active' AND verified_at IS NOT NULL",[$email])->fetch(PDO::FETCH_ASSOC);
    if(!$candidate)throw new RuntimeException('No active verified administrator found.');
    $enabled=nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=?',[$candidate['id']])->fetchColumn();
    if(!$enabled)throw new RuntimeException('No active second factor to recover. A pending reset must be completed through login.');
    echo "Administrator: ".$candidate['email']."\n";
    echo "Verify the administrator's identity independently of email before proceeding.\n";
    echo "All sessions, old recovery codes and pending email changes will be revoked. Personal data remains.\n";
    echo "Type RESET ADMIN ".$candidate['email']." to confirm: ";
    $answer=fgets(STDIN);
    if($answer===false||trim($answer)!=='RESET ADMIN '.$candidate['email']){fwrite(STDERR,"Cancelled. No changes made.\n");exit(1);}
    $db->beginTransaction();
    $account=nic_query($db,"SELECT id,email,role,status,verified_at FROM nic_users WHERE id=? FOR UPDATE",[$candidate['id']])->fetch(PDO::FETCH_ASSOC);
    if(!$account||$account['email']!==$email||$account['role']!=='admin'||$account['status']!=='active'||!$account['verified_at'])throw new RuntimeException('Administrator changed. Start again.');
    if(!nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=? FOR UPDATE',[$account['id']])->fetchColumn())throw new RuntimeException('Second factor changed. Start again.');
    nic_send_message($c['smtp'],$account['email'],'Sicherheitsinformation: Administrator-2FA zurückgesetzt',"Dein Administratorzugang wurde nach unabhängiger Identitätsprüfung durch den Serverbetreiber zurückgesetzt. Alle alten Sitzungen und Wiederherstellungscodes werden ungültig. Bei der nächsten Anmeldung musst du eine neue Authenticator-App einrichten. Falls du dies nicht veranlasst hast, kontaktiere sofort den Betreiber.");
    nic_totp_reset_account($db,$account['id']);
    nic_audit($db,null,'admin-totp-recovery',$account['id']);
    $db->commit();
    echo "Reset completed. Sign in with email code and enroll a new authenticator before any account session is issued.\n";
}catch(Throwable $e){
    if(isset($db)&&$db->inTransaction())$db->rollBack();
    fwrite(STDERR,"Recovery aborted. Check server configuration, account state and SMTP. No reset committed.\n");exit(1);
}
