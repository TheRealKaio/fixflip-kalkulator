<?php
// Copy to config.php ON THE SERVER. Never commit the filled file.
return [
    'db' => ['host' => '', 'name' => '', 'user' => '', 'password' => ''],
    // Keep gated until checkout and all PDF delivery paths are integrated.
    'checkout_enabled' => false,
    'checkout_prices_cents' => [],
    'pdf_quota_enabled' => false,
    'api_origin' => 'https://neustart-immocheck.de',
    'allowed_origins' => ['https://neustart-immocheck.de', 'https://www.neustart-immocheck.de'],
    'smtp' => ['host' => 'smtp.strato.de', 'port' => 465, 'encryption' => 'tls', 'user' => '', 'password' => '', 'from' => '', 'from_name' => 'Neustart ImmoCheck'],
    // Shared-database pilot: only explicitly approved synthetic user IDs, verified addresses and fixed recipients.
    // Switch to 'released' only after documented acceptance. Unknown modes deny access.
    'settlement_mail_account_mode' => 'pilot',
    'settlement_mail_pilot_owners' => [],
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
    // Optional GENESIS download token. Set only in the private configuration.
    'genesis_api_token' => '',
];
