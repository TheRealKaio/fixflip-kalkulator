<?php
declare(strict_types=1);

/**
 * STRATO HTML gate: suppress admin-disabled content before HTML reaches the browser.
 * Static assets remain direct. GitHub Pages cannot execute this PHP endpoint.
 */
ini_set('display_errors', '0');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');

function nic_gate_fail(): never {
    http_response_code(503);
    echo '<!doctype html><meta charset="utf-8"><title>Vorübergehend nicht verfügbar</title><p>Die Seite ist vorübergehend nicht verfügbar.</p>';
    exit;
}

try {
    $relative = $_GET['path'] ?? '';
    if (!is_string($relative) || !preg_match('~^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.html$~D', $relative)
        || str_contains($relative, '..') || $relative === 'content-gate.php') {
        http_response_code(404);
        exit;
    }

    $root = realpath(defined('NIC_CONTENT_ROOT') ? NIC_CONTENT_ROOT : __DIR__);
    $page = realpath($root . DIRECTORY_SEPARATOR . $relative);
    if ($root === false || $page === false || !str_starts_with($page, $root . DIRECTORY_SEPARATOR) || !is_file($page)) {
        http_response_code(404);
        exit;
    }

    $publicRoot = defined('NIC_PUBLIC_ROOT') ? NIC_PUBLIC_ROOT : __DIR__;
    $privateRoot=dirname($publicRoot).'/immocheck-private';
    // The dedicated login shell contains no account data and stays accessible.
    if($relative==='admin/index.html'){
        header('X-NIC-Filtered: 1');readfile($page);exit;
    }
    $maintenance=is_file($privateRoot.'/maintenance.active')||is_file($privateRoot.'/restore-pending.json');
    $adminAllowed=false;
    if($maintenance&&!is_file($privateRoot.'/restore-pending.json')&&isset($_COOKIE['__Secure-nic_html_admin'])){
        try{
            require_once $privateRoot.'/app.php';
            if(function_exists('nic_html_admin_allowed')){
                $lock=nic_maintenance_lock(false);
                if($lock!==false){
                    register_shutdown_function(static function()use($lock){flock($lock,LOCK_UN);fclose($lock);});
                    if(!is_file($privateRoot.'/restore-pending.json'))$adminAllowed=nic_html_admin_allowed(nic_db(nic_config()),nic_config());
                }
            }
        }catch(Throwable $error){$adminAllowed=false;}
    }
    if($maintenance&&!$adminAllowed){
        http_response_code(503);header('Retry-After: 30');header('X-NIC-Maintenance: 1');
        echo '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wartungsarbeiten – Neustart ImmoCheck</title><style>body{margin:0}.nic-maintenance{--nic-maintenance-green:var(--nic-green-bg,#075c55);position:relative;isolation:isolate;min-height:100vh;min-height:100dvh;display:grid;grid-template-rows:auto 1fr;overflow:auto;background:#eff8f6;color:var(--nic-maintenance-green);font:16px/1.5 system-ui,sans-serif;text-align:center;box-sizing:border-box}.nic-maintenance *{box-sizing:border-box}.nic-maintenance .nic-maintenance-header{position:relative;background:var(--nic-maintenance-green);padding:24px 7% 55px;text-align:left}.nic-maintenance .nic-maintenance-header img{width:230px;max-width:70vw;height:auto;background:white;border-radius:6px;padding:8px;display:inline-block}.nic-maintenance .nic-maintenance-wave{position:absolute;bottom:-1px;left:0;width:100%;height:44px;color:#eff8f6}.nic-maintenance .nic-maintenance-main{position:relative;z-index:1;align-self:center;justify-self:center;width:min(100%,760px);padding:36px 20px 100px}.nic-maintenance .nic-maintenance-icon{width:88px;height:88px;margin:0 auto 15px;display:block}.nic-maintenance h1{font-size:clamp(28px,4vw,48px);line-height:1.15;margin:0 0 24px;color:var(--nic-maintenance-green)}.nic-maintenance p{font-size:clamp(16px,2vw,21px);margin:0 0 16px;color:#123e3a}.nic-maintenance button{display:inline-flex!important;justify-content:center;align-items:center;min-height:48px;max-width:100%;white-space:normal;padding:12px 24px!important;border:1px solid var(--nic-maintenance-green)!important;border-radius:8px!important;background:var(--nic-maintenance-green)!important;color:#fff!important;font:600 17px/1.4 system-ui,sans-serif!important;box-shadow:none!important;cursor:pointer;margin:12px 5px 0}.nic-maintenance button:focus-visible{outline:2px solid currentColor!important;outline-offset:-4px}.nic-maintenance button:disabled{opacity:.65;cursor:wait}.nic-maintenance .nic-maintenance-landscape{position:absolute;pointer-events:none;bottom:0;left:0;width:100%;height:clamp(85px,17vw,190px);color:var(--nic-maintenance-green);opacity:.15;z-index:-1}@media(max-width:700px){.nic-maintenance .nic-maintenance-header{text-align:center;padding:24px 16px 48px}.nic-maintenance .nic-maintenance-header img{width:190px}.nic-maintenance .nic-maintenance-main{padding:24px 16px 85px}.nic-maintenance .nic-maintenance-icon{width:65px;height:65px}.nic-maintenance button{width:min(100%,340px);margin:10px 0 0}}</style></head><body class="nic-maintenance"><div class="nic-maintenance-header"><img src="/header-logo.png" alt="Neustart ImmoCheck"><svg class="nic-maintenance-wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 25 Q240 65 480 30 T960 25 T1440 20 V60 H0Z"/></svg></div><svg class="nic-maintenance-landscape" viewBox="0 0 1440 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="currentColor" d="M0 120Q180 40 400 115T850 105T1440 95V160H0Z"/><g fill="currentColor"><path d="M1010 100V53l55-46 55 46v47z M1150 105V65l45-37 45 37v40z"/><rect x="1083" y="12" width="12" height="27"/><circle cx="967" cy="72" r="25"/><rect x="963" y="75" width="8" height="45"/></g></svg><main class="nic-maintenance-main"><svg class="nic-maintenance-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M10 2h4l.7 3 2 .9 2.7-1.6 2.8 2.8-1.6 2.7.9 2 3 .7v3l-3 .7-.9 2 1.6 2.7-2.8 2.8-2.7-1.6-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.6-2.8-2.8 1.6-2.7-.9-2-3-.7v-3l3-.7.9-2-1.6-2.7 2.8-2.8 2.7 1.6 2-.9z" transform="translate(2 1) scale(.8)"/><circle cx="12" cy="12" r="3.5"/></svg><h1>Wartungsarbeiten</h1><p>Neustart ImmoCheck wird momentan gewartet.</p><p>Die Anwendung steht nach Abschluss wieder zur Verfügung.</p><button onclick="location.reload()">Verfügbarkeit prüfen</button></main></body></html>';
        exit;
    }
    $configFile = dirname($publicRoot) . '/immocheck-private/config.php';
    if (!is_file($configFile)) nic_gate_fail();
    $config = require $configFile;
    if (!is_array($config) || !isset($config['db']['host'], $config['db']['name'], $config['db']['user'], $config['db']['password'])) nic_gate_fail();
    $pdo = new PDO(
        'mysql:host=' . $config['db']['host'] . ';dbname=' . $config['db']['name'] . ';charset=utf8mb4',
        $config['db']['user'],
        $config['db']['password'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]
    );
    $payload = $pdo->query('SELECT payload FROM nic_settings WHERE id=1')->fetchColumn();
    if (!is_string($payload) || $payload === '') nic_gate_fail();
    $settings = json_decode($payload, true, 32, JSON_THROW_ON_ERROR);
    $rules = $settings['contentSections'] ?? [];
    if (!is_array($rules)) nic_gate_fail();

    $html = file_get_contents($page);
    if (!is_string($html)) nic_gate_fail();
    if (class_exists(DOMDocument::class)) {
        // libxml's HTML serializer can turn Unicode in raw-text elements into
        // HTML entities. Browsers do not decode those in JavaScript or CSS.
        // Mask only their bodies, preserving their attributes and ancestry so
        // disabled script/style elements are still removed by the same filter.
        $rawBodies = [];
        do {
            $rawPrefix = 'NIC_RAW_' . bin2hex(random_bytes(16)) . '_';
        } while (str_contains($html, $rawPrefix));
        $rawPattern = <<<'NIC_RAW_PATTERN'
~<!--.*?-->|(<(script|style)\b(?:[^>"']|"[^"]*"|'[^']*')*>)(.*?)(</\2\s*>)~is
NIC_RAW_PATTERN;
        $masked = preg_replace_callback($rawPattern, static function (array $match) use (&$rawBodies, $rawPrefix): string {
            if (!isset($match[1]) || $match[1] === '') return $match[0];
            $placeholder = $rawPrefix . count($rawBodies);
            $rawBodies[$placeholder] = $match[3];
            return $match[1] . $placeholder . $match[4];
        }, $html);
        if (!is_string($masked)) nic_gate_fail();
        $dom = new DOMDocument('1.0', 'UTF-8');
        $previous = libxml_use_internal_errors(true);
        $loaded = $dom->loadHTML('<?xml encoding="UTF-8">' . $masked, LIBXML_NONET | LIBXML_COMPACT);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        if (!$loaded) nic_gate_fail();

        $xpath = new DOMXPath($dom);
        $nodes = $xpath->query('//*[@data-nic-content-key]');
        if ($nodes === false) nic_gate_fail();
        for ($i = $nodes->length - 1; $i >= 0; $i--) {
            $node = $nodes->item($i);
            if (!$node instanceof DOMElement) continue;
            $key = $node->getAttribute('data-nic-content-key');
            if (($rules[$key]['visible'] ?? true) === false && $node->parentNode) {
                $node->parentNode->removeChild($node);
            }
        }
        // Remove menu tiles disabled in both viewport categories before HTML delivery.
        // Viewport-specific permissions are enforced by initial critical CSS below;
        // a server cannot reliably infer CSS viewport width on a first HTTP request.
        $navVisibility = $settings['navigationVisibility'] ?? [];
        if (!is_array($navVisibility)) nic_gate_fail();
        $navOptions = $xpath->query('//*[contains(concat(" ", normalize-space(@class), " "), " deal-type-option ")]');
        if ($navOptions === false) nic_gate_fail();
        $menuKeys = ['budget','own','rent','flip','finance','settlement'];
        $hideOnMobile = [];
        $hideOnDesktop = [];
        for ($i = $navOptions->length - 1; $i >= 0; $i--) {
            $option = $navOptions->item($i);
            if (!$option instanceof DOMElement) continue;
            $homeAncestors = $xpath->query('ancestor::*[@id="nic-home-intro"]', $option);
            if ($homeAncestors === false) nic_gate_fail();
            $section = $homeAncestors->length ? 'home' : 'calculator';
            $heading = $xpath->query('.//strong', $option)?->item(0)?->textContent ?? '';
            if ($section === 'calculator' && strtolower(trim($heading)) === 'sanierung') {
                // Old tiles can contain the calculator's live radio control.
                // Never remove these DOM nodes: only suppress their visual wrapper.
                $option->setAttribute('data-nic-nav-obsolete', 'true');
                continue;
            }
            $key = $option->getAttribute('data-calculator');
            if (!in_array($key, $menuKeys, true)) {
                $href = $option->getAttribute('href') ?: $option->getAttribute('data-href');
                $byPath = ['/budget/'=>'budget','/eigennutzung/'=>'own','/vermietung/'=>'rent','/fix-flip/'=>'flip','/finanzierungsrechner/'=>'finance','/nebenkostenabrechnung/'=>'settlement'];
                $key = $byPath[$href] ?? '';
            }
            if (!in_array($key, $menuKeys, true)) continue;
            $legacy = $navVisibility['mobile'] ?? [];
            $legacyDesktop = $navVisibility['desktop'] ?? [];
            $mobile = ($navVisibility[$section]['mobile'][$key] ?? $legacy[$key] ?? true) !== false;
            $desktop = ($navVisibility[$section]['desktop'][$key] ?? $legacyDesktop[$key] ?? true) !== false;
            // Preserve calculator controls even if both menu visibility switches
            // are off. Removing a label with its input removes a working calculator.
            // The server emits pre-paint viewport CSS instead of deleting a tile.
            $option->setAttribute('data-nic-nav-key', $key);
            $option->setAttribute('data-nic-nav-context', $section);
            if (!$mobile) $hideOnMobile[$section][] = $key;
            if (!$desktop) $hideOnDesktop[$section][] = $key;
        }
        $criticalNavCss = [
            '[data-nic-nav-obsolete="true"]{display:none!important}',
        ];
        foreach ($hideOnMobile as $section => $keys) {
            foreach (array_unique($keys) as $key) $criticalNavCss[] = '@media(max-width:700px){[data-nic-nav-context="' . $section . '"][data-nic-nav-key="' . $key . '"]{display:none!important}}';
        }
        foreach ($hideOnDesktop as $section => $keys) {
            foreach (array_unique($keys) as $key) $criticalNavCss[] = '@media(min-width:701px){[data-nic-nav-context="' . $section . '"][data-nic-nav-key="' . $key . '"]{display:none!important}}';
        }
        $output = $dom->saveHTML();
        if (!is_string($output)) nic_gate_fail();
        // Restore only placeholders that survived removal of disabled nodes.
        $html = strtr($output, $rawBodies);
        $html = preg_replace('/<\?xml encoding="UTF-8">/', '', $html, 1) ?? $html;
        if ($criticalNavCss) {
            $html = str_replace('</head>', '<style id="nic-server-menu-visibility">' . implode('', $criticalNavCss) . '</style></head>', $html);
        }

    } else {
        // Fail closed: without an HTML parser we cannot reliably remove nested content.
        nic_gate_fail();
    }

    header('X-NIC-Filtered: 1');
    echo $html;
} catch (Throwable $error) {
    error_log('ImmoCheck HTML gate failure: ' . get_class($error));
    nic_gate_fail();
}
