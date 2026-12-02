<?php
// Test-only adapter for PHP's loopback HTTP server. Never deploy this file.
if(PHP_SAPI!=='cli-server'||getenv('NIC_DISPOSABLE_DB')!=='1'||($_SERVER['REMOTE_ADDR']??'')!=='127.0.0.1'){http_response_code(404);exit;}
$_SERVER['HTTPS']='on';
require getenv('NIC_TEST_WEB').'/api/index.php';
