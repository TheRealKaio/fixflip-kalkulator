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
nic_budget_statistics_windows_table($db);nic_query($db,'DELETE FROM nic_budget_statistics_windows WHERE expires_at<=?',[nic_now()]);nic_query($db,'DELETE FROM nic_budget_statistics WHERE stat_date<?',[(new DateTimeImmutable('today',new DateTimeZone('Europe/Berlin')))->modify('-89 days')->format('Y-m-d')]);
nic_feedback_cleanup(nic_feedback_dir());
echo "Bereinigung abgeschlossen.\n";
