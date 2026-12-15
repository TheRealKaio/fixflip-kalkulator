<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit(1);
}
require __DIR__.'/app.php';

if ($argc !== 3 || !in_array($argv[1], ['--check','--apply'], true)) {
    fwrite(STDERR, "Usage: php migrate-admin.php --check|--apply EXPECTED_DATABASE\n");
    exit(1);
}
try {
    $config = nic_config();
    if ($config['db']['name'] !== $argv[2]) throw new RuntimeException('Unexpected configured database');
    $db = nic_db($config);
    if (nic_query($db,'SELECT DATABASE()')->fetchColumn() !== $argv[2]) throw new RuntimeException('Unexpected connected database');

    $lock = 'nic-migrations:'.substr(hash('sha256',$argv[2]),0,48);
    if ((int)nic_query($db,'SELECT GET_LOCK(?,0)',[$lock])->fetchColumn() !== 1) {
        throw new RuntimeException('Another migration is running');
    }
    try {
        $role = nic_query($db,"SELECT COLUMN_TYPE FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='nic_users' AND COLUMN_NAME='role'")->fetchColumn();
        $oldRole = "enum('user','admin')";
        $newRole = "enum('user','admin','employee')";
        if (!in_array($role,[$oldRole,$newRole],true)) throw new RuntimeException('Unexpected account role schema');

        if ($argv[1]==='--apply') {
            $files = [
                '20261215-user-roles.sql',
                '20261215-employee-permissions.sql',
                '20261216-product-access.sql',
                '20261216-coupon-settlement-limit.sql',
                '20261216-product-usage.sql',
            ];
            foreach ($files as $file) {
                if ($file==='20261215-user-roles.sql' && $role===$newRole) continue;
                $sql = file_get_contents(__DIR__.'/migrations/'.$file);
                if ($sql===false) throw new RuntimeException('Migration file missing: '.$file);
                foreach (nic_schema_statements($sql) as $statement) $db->exec($statement);
                fwrite(STDOUT,$file."\n");
            }
        }
        $schema = nic_backup_schema($db);
        $roles = array_column($schema['nic_users']['columns'],null,'COLUMN_NAME');
        $couponColumns = array_column($schema['nic_coupons']['columns'],null,'COLUMN_NAME');
        if (($roles['role']['COLUMN_TYPE']??null)!==$newRole ||
            !preg_match('/^int(\([0-9]+\))? unsigned$/D',$couponColumns['settlement_limit']['COLUMN_TYPE']??'')) {
            throw new RuntimeException('Admin migration schema is incomplete');
        }
        fwrite(STDOUT,"Admin migration schema verified.\n");
    } finally {
        nic_query($db,'SELECT RELEASE_LOCK(?)',[$lock]);
    }
} catch (Throwable $error) {
    fwrite(STDERR,'Migration failed: '.$error->getMessage()."\n");
    exit(1);
}
