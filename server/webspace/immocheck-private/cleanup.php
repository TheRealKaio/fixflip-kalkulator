<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__.'/app.php';
if(nic_maintenance_active())exit(0);
$lock=nic_maintenance_lock();if($lock===false||nic_maintenance_active())exit(0);
$config=nic_config();
$db=nic_db($config);
nic_query($db,'DELETE FROM nic_sessions WHERE expires_at<?',[nic_now()]);
nic_query($db,'DELETE FROM nic_challenges WHERE expires_at<?',[nic_now()]);
nic_query($db,'DELETE FROM nic_rate_limits WHERE window_start<?',[nic_now(-86400)]);
nic_query($db,"DELETE FROM nic_users WHERE verified_at IS NULL AND role='user' AND created_at<?",[nic_now(-86400*7)]);
nic_query($db,'DELETE FROM nic_audit WHERE created_at<?',[nic_now(-86400*180)]);
echo "Bereinigung abgeschlossen.\n";

$token=$config['genesis_api_token']??'';
if(is_string($token)&&$token!==''){
    require_once __DIR__.'/annual-indices.php';
    try{nic_genesis_refresh(__DIR__.'/annual-indices-cache.json',$token);}
    catch(Throwable $error){fwrite(STDERR,"Destatis-Aktualisierung fehlgeschlagen; vorhandene Jahreswerte bleiben verfügbar.\n");exit(1);}
}
