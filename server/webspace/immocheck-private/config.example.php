<?php
// Copy to config.php ON THE SERVER. Never commit the filled file.
return [
    'db' => ['host' => '', 'name' => '', 'user' => '', 'password' => ''],
    'api_origin' => 'https://neustart-immocheck.de',
    'allowed_origins' => ['https://neustart-immocheck.de', 'https://www.neustart-immocheck.de'],
    'smtp' => ['host' => 'smtp.strato.de', 'port' => 465, 'encryption' => 'tls', 'user' => '', 'password' => '', 'from' => '', 'from_name' => 'Neustart ImmoCheck'],
    // Personal SMTP: disabled until each operator-approved provider passes external acceptance.
    // Generate a separate 32-byte random key as 64 lowercase hex characters.
    // Host/port are configured only here, never supplied by a browser.
    'settlement_mail_smtp' => [
        'credential_key' => '',
        'providers' => [
            // 'gmx' => ['enabled'=>false,'host'=>'','port'=>465,'encryption'=>'tls','delivery_ready'=>false],
        ],
    ],
    'admin' => ['first_name' => '', 'last_name' => '', 'email' => ''],
    // Generate independently: at least 64 random characters each. Keep both secret.
    'pepper' => '',
    'setup_key' => '',
    // Set true only after a real administrator recovery drill and protected CLI verification.
    'totp_required_ready' => false,
    // Optional: separate empty recovery database with restricted, independent credentials.
    // Never use the active production database here. Leave unset until provisioned.
    // 'backup_restore_db' => ['host'=>'', 'name'=>'', 'user'=>'', 'password'=>''],
];
