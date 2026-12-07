<?php
// Copy to config.php ON THE SERVER. Never commit the filled file.
return [
    'db' => ['host' => '', 'name' => '', 'user' => '', 'password' => ''],
    'api_origin' => 'https://neustart-immocheck.de',
    'allowed_origins' => ['https://neustart-immocheck.de', 'https://www.neustart-immocheck.de'],
    'smtp' => ['host' => 'smtp.strato.de', 'port' => 465, 'encryption' => 'tls', 'user' => '', 'password' => '', 'from' => '', 'from_name' => 'Neustart ImmoCheck'],
    // Shared-database pilot: only explicitly approved synthetic user IDs, verified addresses and fixed recipients.
    // Switch to 'released' only after documented acceptance. Unknown modes deny access.
    'settlement_mail_account_mode' => 'pilot',
    'settlement_mail_pilot_owners' => [],
    // Personal SMTP: disabled until each operator-approved provider passes external acceptance.
    // Generate a separate 32-byte random key as 64 lowercase hex characters.
    // Host/port are configured only here, never supplied by a browser.
    'settlement_mail_smtp' => [
        'credential_key' => '',
        'providers' => [
            'gmx' => ['label'=>'GMX','enabled'=>false,'host'=>'mail.gmx.net','port'=>587,'encryption'=>'starttls','delivery_ready'=>false],
            'webde' => ['label'=>'WEB.DE','enabled'=>false,'host'=>'smtp.web.de','port'=>587,'encryption'=>'starttls','delivery_ready'=>false],
            'freenet' => ['label'=>'freenet','enabled'=>false,'host'=>'mx.freenet.de','port'=>587,'encryption'=>'starttls','delivery_ready'=>false],
            'icloud' => ['label'=>'Apple / iCloud','enabled'=>false,'host'=>'smtp.mail.me.com','port'=>587,'encryption'=>'starttls','delivery_ready'=>false],
            'telekom' => ['label'=>'Telekom / T-Online','enabled'=>false,'host'=>'securesmtp.t-online.de','port'=>465,'encryption'=>'tls','delivery_ready'=>false],
            'yahoo' => ['label'=>'Yahoo','enabled'=>false,'host'=>'smtp.mail.yahoo.com','port'=>465,'encryption'=>'tls','delivery_ready'=>false],
            'strato' => ['label'=>'STRATO','enabled'=>false,'host'=>'smtp.strato.de','port'=>465,'encryption'=>'tls','delivery_ready'=>false],
            'ionos' => ['label'=>'IONOS','enabled'=>false,'host'=>'smtp.ionos.de','port'=>465,'encryption'=>'tls','delivery_ready'=>false],
            // Customer-supplied public SMTP endpoint. Enable after pilot acceptance.
            'custom' => ['label'=>'Anderer SMTP-Anbieter','enabled'=>false,'delivery_ready'=>false],
            // For a controlled test, set enabled=true and test_account/test_recipient to approved synthetic addresses.
        ],
    ],
    // OAuth web application registrations: fill only on the server.
    'settlement_mail_oauth' => [
        'credential_key' => '',
        'google' => ['client_id'=>'','client_secret'=>'','redirect_uri'=>'','delivery_ready'=>false],
        'microsoft' => ['client_id'=>'','client_secret'=>'','redirect_uri'=>'','delivery_ready'=>false],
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
