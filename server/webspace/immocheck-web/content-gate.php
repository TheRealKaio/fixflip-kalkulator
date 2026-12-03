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
    if(is_file($privateRoot.'/maintenance.active')){
        http_response_code(503);header('Retry-After: 30');
        echo '<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wartungsarbeiten – Neustart ImmoCheck</title><style>body{font:16px system-ui;margin:0;background:#f4f6f5;color:#075c55;display:grid;min-height:100vh;place-items:center}main{max-width:480px;padding:24px;text-align:center}button{background:#ffcf40;color:#17231e;padding:12px 24px;border:0;font:inherit;cursor:pointer}</style><main><h1>Wartungsarbeiten</h1><p>Neustart ImmoCheck wird momentan gewartet. Die Anwendung steht nach Abschluss wieder zur Verfügung.</p><button onclick="location.reload()">Verfügbarkeit prüfen</button></main></html>';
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
