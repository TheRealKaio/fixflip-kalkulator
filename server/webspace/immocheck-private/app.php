<?php
declare(strict_types=1);
require_once __DIR__ . '/smtp.php';

function nic_reply(array $body, int $status = 200): never {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}
function nic_fail(string $message, int $status = 400): never { nic_reply(['error' => $message], $status); }
function nic_now(int $offset = 0): string { return gmdate('Y-m-d H:i:s', time() + $offset); }
function nic_query(PDO $db, string $sql, array $args = []): PDOStatement {
    $s = $db->prepare($sql); $s->execute($args); return $s;
}
function nic_hash(string $value, array $config): string { return hash_hmac('sha256', $value, $config['pepper']); }
function nic_email(mixed $value): string {
    if (!is_string($value)) nic_fail('Bitte eine gültige E-Mail-Adresse eingeben.');
    $email = strtolower(trim($value));
    if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[^\x21-\x7e]/', $email)) nic_fail('Bitte eine gültige E-Mail-Adresse eingeben.');
    return $email;
}
function nic_name(mixed $value): string {
    if (!is_string($value) || !preg_match('//u', $value) || trim($value) === '' || strlen($value) > 100 || preg_match('/[\x00-\x1f\x7f]/', $value)) nic_fail('Bitte Vor- und Nachname eingeben (je maximal 100 Bytes).');
    return trim($value);
}
function nic_config(): array {
    if (!is_file(__DIR__ . '/config.php')) nic_fail('Die Serverkonfiguration fehlt noch.', 503);
    $c = require __DIR__ . '/config.php';
    if (!is_array($c) || strlen($c['pepper'] ?? '') < 64 || strlen($c['setup_key'] ?? '') < 64) nic_fail('Die Serverkonfiguration ist unvollständig.', 503);
    return $c;
}
// The bundled schema uses standalone SQL line comments and CREATE TABLE statements.
function nic_schema_statements(string $schema): array {
    $schema=preg_replace('/^[ \t]*--[^\r\n]*$/m','',$schema);
    return array_values(array_filter(array_map('trim',explode(';',$schema)),static fn($sql)=>$sql!==''));
}
// One canonical SQL definition per table. Existing installations retain the
// lazy ensure behaviour; fresh setup and backup initialization use the same file.
function nic_table_definitions(): array {
    static $definitions=null;
    if($definitions!==null)return $definitions;
    $schema=file_get_contents(__DIR__.'/schema.sql');
    if($schema===false)throw new RuntimeException('Canonical schema unavailable');
    $tables=[];
    foreach(nic_schema_statements($schema) as $sql){
        if(!preg_match('/^CREATE TABLE IF NOT EXISTS (nic_[a-z_]+)\s*\(/D',$sql,$match)||isset($tables[$match[1]]))
            throw new RuntimeException('Invalid canonical table definition');
        $tables[$match[1]]=$sql;
    }
    return $definitions=$tables;
}
function nic_ensure_table(PDO $db,string $name): void {
    $tables=nic_table_definitions();
    if(!isset($tables[$name]))throw new RuntimeException('Unknown canonical table');
    $db->exec($tables[$name]);
}
function nic_ensure_schema(PDO $db): void {
    foreach(nic_table_definitions() as $sql)$db->exec($sql);
}
function nic_db(array $c): PDO {
    foreach (['host','name','user','password'] as $key) if (!is_string($c['db'][$key] ?? null) || $c['db'][$key] === '') nic_fail('Die Datenbankkonfiguration ist unvollständig.', 503);
    if (preg_match('/[;\x00-\x20]/', $c['db']['host'] . $c['db']['name'])) throw new RuntimeException('Invalid DB configuration');
    $db = new PDO('mysql:host=' . $c['db']['host'] . ';dbname=' . $c['db']['name'] . ';charset=utf8mb4', $c['db']['user'], $c['db']['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]);
    $db->exec("SET time_zone = '+00:00'");
    $GLOBALS['nic_db'] = $db;
    return $db;
}
function nic_limit(PDO $db, array $c, string $scope, string $key, int $seconds, int $max): void {
    $bucket = nic_hash($scope . '|' . $key . '|' . (int)floor(time() / $seconds), $c);
    nic_query($db, 'INSERT INTO nic_rate_limits(bucket,hits,window_start) VALUES (?,1,?) ON DUPLICATE KEY UPDATE hits=hits+1', [$bucket, nic_now()]);
    if ((int)nic_query($db, 'SELECT hits FROM nic_rate_limits WHERE bucket=?', [$bucket])->fetchColumn() > $max) nic_fail('Zu viele Versuche. Bitte später erneut versuchen.', 429);
}
function nic_session(PDO $db, array $c, bool $required = true): ?array {
    $token = $_COOKIE['__Host-nic_session'] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)) {
        if ($required) nic_fail('Bitte zuerst anmelden.', 401);
        return null;
    }
    $u = nic_query($db, 'SELECT u.id,u.email,u.first_name,u.last_name,u.role,u.status,s.csrf_hash FROM nic_sessions s JOIN nic_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.verified_at IS NOT NULL', [nic_hash('session|' . $token, $c), nic_now()])->fetch(PDO::FETCH_ASSOC);
    if (!$u || $u['status'] !== 'active') {
        if ($required) nic_fail('Die Sitzung ist abgelaufen oder das Konto ist gesperrt.', 401);
        return null;
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        $csrf = $_SERVER['HTTP_X_NIC_CSRF'] ?? '';
        if (!is_string($csrf) || !hash_equals($u['csrf_hash'], hash('sha256', $csrf))) nic_fail('Die Anfrage konnte nicht bestätigt werden. Bitte erneut anmelden.', 403);
    }
    if(nic_totp_required(nic_auth_settings($db),$u['role'])){
        if(!nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=?',[$u['id']])->fetchColumn()){
            if($required)nic_fail('Bitte erneut anmelden und 2FA einrichten.',401);return null;
        }
    }
    unset($u['csrf_hash']);
    return $u;
}
// A separate signed proof for the public HTML gate; never accepted as API authentication.
// The actual __Host session remains host-only and all API requests retain CSRF/role checks.
function nic_html_admin_cookie(array $c, ?array $u): void {
    if(!in_array(strtolower($_SERVER['HTTP_HOST']??''),['neustart-immocheck.de','www.neustart-immocheck.de'],true))return;
    $token=$_COOKIE['__Host-nic_session']??'';
    $value='';
    if(($u['role']??null)==='admin'&&is_string($token)&&preg_match('/^[a-f0-9]{64}$/D',$token)){
        $hash=nic_hash('session|'.$token,$c);
        $value=$hash.'.'.nic_hash('html-admin|'.$hash,$c);
    }
    setcookie('__Secure-nic_html_admin',$value,['expires'=>$value===''?1:time()+86400*14,'path'=>'/','domain'=>'neustart-immocheck.de','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
}
function nic_html_admin_allowed(PDO $db,array $c): bool {
    $proof=$_COOKIE['__Secure-nic_html_admin']??'';
    if(!is_string($proof)||!preg_match('/^([a-f0-9]{64})\\.([a-f0-9]{64})$/D',$proof,$m)||!hash_equals(nic_hash('html-admin|'.$m[1],$c),$m[2]))return false;
    $u=nic_query($db,"SELECT u.id,u.role FROM nic_sessions s JOIN nic_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.verified_at IS NOT NULL AND u.status='active' AND u.role='admin'",[$m[1],nic_now()])->fetch(PDO::FETCH_ASSOC);
    if(!$u)return false;
    if(nic_totp_required(nic_auth_settings($db),'admin')&&!nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=?',[$u['id']])->fetchColumn())return false;
    return true;
}
function nic_assert_locked_owner(PDO $db,array $c,string $owner): void {
    $active=nic_session($db,$c);
    if(!hash_equals($owner,$active['id']))nic_fail('Benutzerkonto gewechselt.',409);
}
function nic_admin(PDO $db, array $c): array {
    $u = nic_session($db, $c);
    if ($u['role'] !== 'admin') nic_fail('Nur für Administratoren verfügbar.', 403);
    return $u;
}
function nic_employee_rights(): array {
    return [
        'users.read' => 'Benutzer einsehen',
        'users.edit' => 'Benutzernamen bearbeiten',
        'users.block' => 'Benutzer sperren',
        'users.unblock' => 'Benutzer entsperren',
        'grants.create' => 'Kostenlose Freischaltungen vergeben',
        'grants.permanent' => 'Unbefristete Freischaltungen vergeben',
        'coupons.create' => 'Gutscheinentwürfe erstellen',
    ];
}
function nic_employee_limits(): array {
    return [
        'accessDays' => ['Maximale Zugangsdauer in Tagen', 36500],
        'settlements' => ['Maximale kostenlose Abrechnungen pro Benutzer', 1000000],
        'discountPercent' => ['Maximaler Gutscheinrabatt in Prozent', 100],
        'discountCents' => ['Maximaler Gutscheinwert in Cent', 100000000],
        'redemptions' => ['Maximale Einlösungen pro Gutschein', 1000000],
    ];
}
function nic_employee_policy(PDO $db, ?string $owner): array {
    $payload = $owner === null
        ? nic_query($db, 'SELECT policy FROM nic_employee_defaults WHERE id=1')->fetchColumn()
        : nic_query($db, 'SELECT policy FROM nic_employee_permissions WHERE user_id=?', [$owner])->fetchColumn();
    return $payload === false ? ['rights' => [], 'limits' => []] : json_decode($payload,true,16,JSON_THROW_ON_ERROR);
}
function nic_require_employee_right(PDO $db,array $c,string $right): array {
    $user = nic_session($db,$c);
    if ($user['role']==='admin') return $user;
    if ($user['role']!=='employee' || !isset(nic_employee_rights()[$right])) nic_fail('Zugriff verweigert.',403);
    $mode = nic_employee_policy($db,$user['id'])['rights'][$right] ?? 'inherit';
    if ($mode==='allow' || ($mode==='inherit' && (nic_employee_policy($db,null)['rights'][$right]??null)==='allow')) return $user;
    nic_fail('Zugriff verweigert.',403);
}
function nic_clean_employee_policy(array $input,bool $defaults): array {
    $rights = $input['rights'] ?? [];
    $limits = $input['limits'] ?? [];
    if (!is_array($rights) || !is_array($limits) || ($defaults && $limits)) nic_fail('Ungültige Mitarbeiterrechte.');
    $clean = ['rights' => [], 'limits' => []];
    foreach ($rights as $key => $mode) {
        if (!isset(nic_employee_rights()[$key]) || !in_array($mode, ['inherit','allow','deny'],true)) nic_fail('Unbekanntes Mitarbeiterrecht.');
        if ($mode==='allow' || (!$defaults && $mode==='deny')) $clean['rights'][$key] = $mode;
    }
    foreach ($limits as $key => $value) {
        $limit = nic_employee_limits()[$key] ?? null;
        if ($limit===null || !is_int($value) || $value<0 || $value>$limit[1]) nic_fail('Ungültiger Mitarbeitergrenzwert.');
        $clean['limits'][$key] = $value;
    }
    return $clean;
}
function nic_products(): array {
    return [
        'settlement' => 'Nebenkostenabrechnung',
        'finance-report' => 'Finanzierungsbericht',
        'budget-report' => 'Bericht zur Immobilienleistbarkeit',
        'own-report' => 'Eigenheim-Bericht',
        'rent-report' => 'Kapitalanlage-Bericht',
        'flip-report' => 'Fix-&-Flip-Bericht',
    ];
}
function nic_product_number(mixed $value,int $max,bool $optional=true): ?int {
    if($value===null && $optional)return null;
    if(!is_int($value)||$value<1||$value>$max)nic_fail('Ungültiger Wert für Laufzeit, Menge oder Rabatt.');
    return $value;
}
function nic_product_id(mixed $id): string {
    if(!is_string($id)||!preg_match('/^[a-f0-9]{32}$/D',$id))nic_fail('Ungültige Datensatz-ID.');
    return $id;
}
function nic_product_key(mixed $product): string {
    if(!is_string($product)||!isset(nic_products()[$product]))nic_fail('Unbekannte Leistung.');
    return $product;
}
function nic_product_until(?int $days,string $start): ?string {
    return $days===null?null:(new DateTimeImmutable($start,new DateTimeZone('UTC')))->modify('+'.$days.' days')->format('Y-m-d H:i:s');
}
function nic_product_grant(PDO $db,string $owner,string $product,?int $days,?int $quantity,string $reason,?string $coupon=null): string {
    $id=bin2hex(random_bytes(16));
    $now=nic_now();
    nic_query($db,'INSERT INTO nic_product_grants(id,user_id,coupon_id,product,starts_at,ends_at,remaining,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        [$id,$owner,$coupon,$product,$now,nic_product_until($days,$now),$quantity,$reason,$now]);
    return $id;
}
function nic_product_status(array $grant,string $now): string {
    if($grant['revoked_at']!==null)return 'Widerrufen';
    if($grant['starts_at']>$now)return 'Geplant';
    if($grant['ends_at']!==null&&$grant['ends_at']<=$now)return 'Abgelaufen';
    if($grant['remaining']!==null&&(int)$grant['remaining']===0)return 'Aufgebraucht';
    return 'Aktiv';
}
// Use only from trusted fulfillment handlers, inside the transaction that
// persists the successful result. A stable fulfillment ID survives retries.
function nic_fulfill_product_grant(PDO $db,string $owner,string $product,string $fulfillmentId): bool {
    if(!$db->inTransaction())throw new LogicException('Product fulfillment requires a transaction');
    if($fulfillmentId===''||!isset(nic_products()[$product]))throw new InvalidArgumentException('Invalid fulfillment');
    if(nic_query($db,"SELECT id FROM nic_users WHERE id=? AND status='active' FOR UPDATE",[$owner])->fetchColumn()===false)
        return false;
    $key=hash('sha256',$fulfillmentId);
    if(nic_query($db,'SELECT 1 FROM nic_product_usage WHERE user_id=? AND product=? AND fulfillment_key=? FOR UPDATE',
        [$owner,$product,$key])->fetchColumn()!==false)return true;

    $now=nic_now();
    $grant=nic_query($db,'SELECT id,remaining FROM nic_product_grants
        WHERE user_id=? AND product=? AND starts_at<=? AND (ends_at IS NULL OR ends_at>?)
        AND revoked_at IS NULL AND (remaining IS NULL OR remaining>0)
        ORDER BY remaining IS NOT NULL,ends_at IS NULL,ends_at,id LIMIT 1 FOR UPDATE',
        [$owner,$product,$now,$now])->fetch(PDO::FETCH_ASSOC);
    if(!$grant)return false;
    if($grant['remaining']!==null)
        nic_query($db,'UPDATE nic_product_grants SET remaining=remaining-1 WHERE id=?',[$grant['id']]);
    nic_query($db,'INSERT INTO nic_product_usage(user_id,product,fulfillment_key,fulfilled_at) VALUES (?,?,?,?)',
        [$owner,$product,$key,$now]);
    return true;
}
function nic_coupon_discount(int $subtotalCents,string $kind,int $value): int {
    if($subtotalCents<0||$subtotalCents>100000000||$value<1
        ||!in_array($kind,['percent','fixed'],true)||($kind==='percent'&&$value>100))
        throw new InvalidArgumentException('Invalid checkout discount');
    if($kind==='fixed')return min($subtotalCents,$value);
    return intdiv($subtotalCents*$value+50,100);
}
// The caller supplies the product and subtotal from the server-side order.
// A quote never redeems a code. Settlement must revalidate under a coupon lock.
function nic_checkout_coupon_quote(PDO $db,string $code,string $product,int $subtotalCents): ?array {
    $now=nic_now();
    $coupon=nic_query($db,"SELECT id,kind,value FROM nic_coupons WHERE code=? AND product=?
        AND kind IN ('percent','fixed') AND enabled=1 AND starts_at<=?
        AND (ends_at IS NULL OR ends_at>?) AND used<max_uses",
        [strtoupper(trim($code)),$product,$now,$now])->fetch(PDO::FETCH_ASSOC);
    if(!$coupon)return null;
    $discount=nic_coupon_discount($subtotalCents,$coupon['kind'],(int)$coupon['value']);
    return ['couponId'=>$coupon['id'],'discountCents'=>$discount,'totalCents'=>$subtotalCents-$discount];
}
function nic_employee_limit(array $limits,string $key,int $amount): void {
    if(!isset($limits[$key])||$amount>$limits[$key])
        nic_fail('Der persönliche Grenzwert fehlt oder wird überschritten.',403);
}
// The caller holds the account row lock for both manual grants and redemptions.
function nic_settlement_grant_limit(PDO $db,string $owner,int $limit,int $quantity): void {
    $existing=nic_query($db,
        "SELECT COALESCE(SUM(remaining),0) AS quantity, COUNT(*)-COUNT(remaining) AS uncapped
         FROM nic_product_grants WHERE user_id=? AND product='settlement' AND revoked_at IS NULL
         AND (ends_at IS NULL OR ends_at>?)",[$owner,nic_now()])->fetch(PDO::FETCH_ASSOC);
    if((int)$existing['uncapped']>0||$quantity+(int)$existing['quantity']>$limit)
        nic_fail('Das Abrechnungskontingent für dieses Konto ist ausgeschöpft.',409);
}
function nic_product_actor(PDO $db,array $c,string $route,string $method,mixed $action): array {
    if($method==='POST'&&$action==='create'){
        $actor=nic_require_employee_right($db,$c,$route==='coupons'?'coupons.create':'grants.create');
        if($actor['role']==='employee'&&$route==='product-grants')nic_require_employee_right($db,$c,'users.read');
        return $actor;
    }
    return nic_admin($db,$c);
}
function nic_product_routes(PDO $db,array $c,string $route,string $method,array $input): void {
    if(!in_array($route,['product-access','product-grants','coupons','coupon-redeem','coupon-quote'],true))return;
    if($route==='product-access'&&$method==='GET'){
        $user=nic_session($db,$c);
        $grants=nic_query($db,'SELECT product,starts_at,ends_at,remaining,revoked_at FROM nic_product_grants WHERE user_id=? ORDER BY created_at DESC,id',[$user['id']])->fetchAll(PDO::FETCH_ASSOC);
        $now=nic_now();
        foreach($grants as &$grant)$grant['status']=nic_product_status($grant,$now);
        unset($grant);
        nic_reply(['products'=>nic_products(),'grants'=>$grants]);
    }
    if($route==='coupon-quote'&&$method==='POST'){
        $user=nic_session($db,$c);
        if(($c['checkout_enabled']??false)!==true)nic_fail('Der Kaufablauf ist noch deaktiviert.',409);
        nic_limit($db,$c,'coupon-quote',$user['id'],600,30);
        $product=nic_product_key($input['product']??null);
        $code=is_string($input['code']??null)?trim($input['code']):'';
        $price=$c['checkout_prices_cents'][$product]??null;
        if(!is_int($price)||$price<1||$price>100000000)nic_fail('Für diese Leistung ist der Checkout noch nicht freigegeben.',409);
        if(!preg_match('/^[A-Za-z0-9][A-Za-z0-9-]{5,47}$/D',$code))nic_fail('Ungültiger Gutscheincode.');
        $quote=nic_checkout_coupon_quote($db,$code,$product,$price);
        if(!$quote)nic_fail('Der Rabattgutschein ist für diese Leistung nicht verfügbar.',409);
        unset($quote['couponId']);
        nic_reply($quote+['subtotalCents'=>$price]);
    }
    if($route==='coupon-redeem'&&$method==='POST'){
        $user=nic_session($db,$c);
        $code=is_string($input['code']??null)?strtoupper(trim($input['code'])):'';
        if(!preg_match('/^[A-Z0-9][A-Z0-9-]{5,47}$/D',$code))nic_fail('Ungültiger Gutscheincode.');
        nic_limit($db,$c,'coupon-redeem',$user['id'],600,20);
        $db->beginTransaction();
        try{
            nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$user['id']]);
            nic_assert_locked_owner($db,$c,$user['id']);
            $coupon=nic_query($db,'SELECT * FROM nic_coupons WHERE code=? FOR UPDATE',[$code])->fetch(PDO::FETCH_ASSOC);
            $now=nic_now();
            if(!$coupon||!$coupon['enabled']||$coupon['starts_at']>$now||
              ($coupon['ends_at']!==null&&$coupon['ends_at']<=$now)||(int)$coupon['used']>=(int)$coupon['max_uses'])
                nic_fail('Der Gutschein ist derzeit nicht einlösbar.',409);
            $isDiscount=$coupon['kind']!=='access';
            if($isDiscount){
                if(($c['checkout_enabled']??false)!==true)nic_fail('Rabattgutscheine sind verfügbar, sobald der Kaufablauf freigegeben ist.',409);
                $price=$c['checkout_prices_cents'][$coupon['product']]??null;
                if(($input['confirmedProduct']??null)!==$coupon['product']||!is_int($price)||$price<1||$price>100000000)
                    nic_fail('Bitte den Rabatt zuerst im Checkout prüfen.',409);
                if(nic_coupon_discount($price,$coupon['kind'],(int)$coupon['value'])!==$price)
                    nic_fail('Für den Restbetrag ist eine Zahlung erforderlich. Der Gutschein wurde nicht eingelöst.',409);
            }
            if(nic_query($db,'SELECT id FROM nic_product_grants WHERE coupon_id=? AND user_id=?',[$coupon['id'],$user['id']])->fetchColumn())
                nic_fail('Du hast den Gutschein bereits eingelöst.',409);
            if($coupon['settlement_limit']!==null)
                nic_settlement_grant_limit($db,$user['id'],(int)$coupon['settlement_limit'],(int)$coupon['quantity']);
            $id=nic_product_grant($db,$user['id'],$coupon['product'],$coupon['days']===null?null:(int)$coupon['days'],
                $isDiscount?1:($coupon['quantity']===null?null:(int)$coupon['quantity']),'Gutschein',$coupon['id']);
            nic_query($db,'UPDATE nic_coupons SET used=used+1 WHERE id=?',[$coupon['id']]);
            nic_audit($db,$user['id'],'coupon-redeem',$id);
            $db->commit();
        }catch(Throwable $error){if($db->inTransaction())$db->rollBack();throw $error;}
        nic_reply(['ok'=>true]);
    }
    if(!in_array($route,['product-grants','coupons'],true))nic_fail('Nicht gefunden.',404);
    $action=$input['action']??'';
    $actor=nic_product_actor($db,$c,$route,$method,$action);
    if($method==='GET'){
        if($route==='coupons'){
            $rows=nic_query($db,'SELECT * FROM nic_coupons ORDER BY created_at DESC,id LIMIT 200')->fetchAll(PDO::FETCH_ASSOC);
        }else{
            $rows=nic_query($db,'SELECT g.*,u.email FROM nic_product_grants g JOIN nic_users u ON u.id=g.user_id ORDER BY g.created_at DESC,g.id LIMIT 200')->fetchAll(PDO::FETCH_ASSOC);
            $now=nic_now();
            foreach($rows as &$row)$row['status']=nic_product_status($row,$now);
            unset($row);
        }
        nic_reply(['products'=>nic_products(),'rows'=>$rows,'checkoutEnabled'=>($c['checkout_enabled']??false)===true]);
    }
    if($method!=='POST')nic_fail('Nicht gefunden.',404);
    $db->beginTransaction();
    try{
        nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
        $actor=nic_product_actor($db,$c,$route,$method,$action);
        $limits=$actor['role']==='employee'?nic_employee_policy($db,$actor['id'])['limits']:null;
        if($route==='product-grants'&&$action==='create'){
            $owner=nic_product_id($input['owner']??null);
            $products=array_key_exists('products',$input)?$input['products']:[$input['product']??null];
            if(!is_array($products)||!$products||array_keys($products)!==range(0,count($products)-1)
                ||count($products)>count(nic_products())||(isset($input['product'])&&isset($input['products'])))
                nic_fail('Bitte Leistungen eindeutig auswählen.');
            $products=array_map('nic_product_key',$products);
            if(count(array_unique($products))!==count($products))nic_fail('Leistung doppelt ausgewählt.');
            $reason=nic_name($input['reason']??null);
            $days=nic_product_number($input['days']??null,36500);
            $quantity=nic_product_number($input['quantity']??null,1000000);
            $targetRole=nic_query($db,'SELECT role FROM nic_users WHERE id=? FOR UPDATE',[$owner])->fetchColumn();
            if($targetRole===false)nic_fail('Benutzer nicht gefunden.',404);
            if($limits!==null){
                if($targetRole!=='user')nic_fail('Zugriff verweigert.',403);
                if($days===null)nic_require_employee_right($db,$c,'grants.permanent');
                else nic_employee_limit($limits,'accessDays',$days);
                if(in_array('settlement',$products,true)){
                    if($quantity===null)nic_fail('Für Abrechnungen ist ein Nutzungskontingent erforderlich.',403);
                    nic_employee_limit($limits,'settlements',$quantity);
                    nic_settlement_grant_limit($db,$owner,$limits['settlements'],$quantity);
                }
            }
            $ids=[];
            foreach($products as $product){
                $id=nic_product_grant($db,$owner,$product,$days,$quantity,$reason);
                $ids[]=$id;
                nic_audit($db,$actor['id'],'product-grant-create',$id);
            }
        }elseif($route==='product-grants'&&$action==='revoke'){
            $id=nic_product_id($input['id']??null);
            if(nic_query($db,'UPDATE nic_product_grants SET revoked_at=? WHERE id=? AND revoked_at IS NULL',[nic_now(),$id])->rowCount()!==1)
                nic_fail('Die Freischaltung ist nicht mehr änderbar.',409);
            nic_audit($db,$actor['id'],'product-grant-revoke',$id);
        }elseif($route==='coupons'&&$action==='create'){
            $product=nic_product_key($input['product']??null);
            $label=nic_name($input['label']??null);
            $kind=$input['kind']??null;
            if(!in_array($kind,['access','percent','fixed'],true))nic_fail('Ungültige Gutscheinart.');
            $raw=$input['code']??'';
            $code=is_string($raw)?strtoupper(trim($raw)):'';
            if($code==='')$code=strtoupper(bin2hex(random_bytes(12)));
            if(!preg_match('/^[A-Z0-9][A-Z0-9-]{5,47}$/D',$code))nic_fail('Bitte 6 bis 48 Buchstaben, Ziffern oder Bindestriche verwenden.');
            if(nic_query($db,'SELECT id FROM nic_coupons WHERE code=?',[$code])->fetchColumn())nic_fail('Der Gutscheincode existiert bereits.',409);
            $days=$kind==='access'?nic_product_number($input['days']??null,36500):null;
            $quantity=$kind==='access'?nic_product_number($input['quantity']??null,1000000):null;
            if($kind==='access'&&$days===null&&$quantity===null)nic_fail('Für Leistungsgutscheine ist eine Laufzeit oder Menge erforderlich.');
            $value=$kind==='access'?null:nic_product_number($input['value']??null,$kind==='percent'?100:100000000,false);
            $uses=nic_product_number($input['maxUses']??null,1000000,false);
            $validity=nic_product_number($input['validDays']??null,36500);
            $settlementLimit=null;
            if($limits!==null){
                nic_employee_limit($limits,'redemptions',$uses);
                if($kind==='percent')nic_employee_limit($limits,'discountPercent',$value);
                elseif($kind==='fixed')nic_employee_limit($limits,'discountCents',$value);
                else{
                    if($days===null)nic_fail('Für Mitarbeiter-Gutscheine ist eine Zugangsdauer erforderlich.',403);
                    nic_employee_limit($limits,'accessDays',$days);
                    if($product==='settlement'){
                        if($quantity===null)nic_fail('Für Abrechnungen ist ein Nutzungskontingent erforderlich.',403);
                        nic_employee_limit($limits,'settlements',$quantity);
                        $settlementLimit=$limits['settlements'];
                    }
                }
            }
            $id=bin2hex(random_bytes(16));
            $now=nic_now();
            nic_query($db,'INSERT INTO nic_coupons(id,code,label,product,kind,value,days,quantity,starts_at,ends_at,max_uses,created_at,settlement_limit) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [$id,$code,$label,$product,$kind,$value,$days,$quantity,$now,nic_product_until($validity,$now),$uses,$now,$settlementLimit]);
            nic_audit($db,$actor['id'],'coupon-create',$id);
        }elseif($route==='coupons'&&in_array($action,['enable','disable'],true)){
            $id=nic_product_id($input['id']??null);
            if($action==='enable'&&($c['checkout_enabled']??false)!==true){
                $kind=nic_query($db,'SELECT kind FROM nic_coupons WHERE id=?',[$id])->fetchColumn();
                if(in_array($kind,['percent','fixed'],true))nic_fail('Rabattgutscheine können nach Freigabe des Kaufablaufs aktiviert werden.',409);
            }
            if(nic_query($db,'UPDATE nic_coupons SET enabled=? WHERE id=?',[$action==='enable'?1:0,$id])->rowCount()!==1)
                nic_fail('Der Gutscheinstatus wurde bereits geändert oder der Gutschein fehlt.',409);
            nic_audit($db,$actor['id'],'coupon-'.$action,$id);
        }else nic_fail('Unbekannte Aktion.');
        $db->commit();
    }catch(Throwable $error){if($db->inTransaction())$db->rollBack();throw $error;}
    nic_reply(isset($ids)?['ok'=>true,'id'=>$ids[0],'ids'=>$ids]:['ok'=>true,'id'=>$id]);
}
function nic_audit(PDO $db, ?string $actor, string $action, ?string $target = null): void {
    nic_query($db, 'INSERT INTO nic_audit(actor_id,action,target_id,created_at) VALUES (?,?,?,?)', [$actor,$action,$target,nic_now()]);
}
function nic_statistics_table(PDO $db): void { nic_ensure_table($db,'nic_statistics_daily'); }
function nic_budget_statistics_table(PDO $db): void { nic_ensure_table($db,'nic_budget_statistics'); }
function nic_budget_statistics_windows_table(PDO $db): void {
    nic_budget_statistics_table($db);nic_ensure_table($db,'nic_budget_statistics_windows');
}
// Caller holds the transaction. The first accepted result starts a non-sliding
// 24-hour window. A unique temporary key protects concurrent tabs; sequence
// checks stop a delayed older result from replacing its newer counterpart.
function nic_budget_statistics_record(PDO $db,array $c,string $token,int $sequence,string $today,array $budget): void {
    $hash=nic_hash('budget-statistics-window|'.$token,$c);
    $now=nic_now();$expires=nic_now(86400);
    nic_query($db,'INSERT INTO nic_budget_statistics_windows(window_hash,expires_at) VALUES (?,?) ON DUPLICATE KEY UPDATE window_hash=VALUES(window_hash)',[$hash,$expires]);
    $window=nic_query($db,'SELECT budget_id,expires_at,last_sequence FROM nic_budget_statistics_windows WHERE window_hash=? FOR UPDATE',[$hash])->fetch(PDO::FETCH_ASSOC);
    if($window['budget_id']===null||$window['expires_at']<=$now){
        nic_query($db,'INSERT INTO nic_budget_statistics(stat_date,monthly_income,monthly_expenses,loan_amount,adults,children) VALUES (?,?,?,?,?,?)',[$today,...$budget]);
        nic_query($db,'UPDATE nic_budget_statistics_windows SET budget_id=?,expires_at=?,last_sequence=? WHERE window_hash=?',[$db->lastInsertId(),$expires,$sequence,$hash]);
    }elseif($sequence>(int)$window['last_sequence']){
        nic_query($db,'UPDATE nic_budget_statistics SET stat_date=?,monthly_income=?,monthly_expenses=?,loan_amount=?,adults=?,children=? WHERE id=?',[$today,...$budget,$window['budget_id']]);
        nic_query($db,'UPDATE nic_budget_statistics_windows SET last_sequence=? WHERE window_hash=?',[$sequence,$hash]);
    }
}
function nic_budget_statistics_values(mixed $value): ?array {
    if(!is_array($value)||count($value)!==5)return null;
    $limits=['income'=>[0,1000000,100],'expenses'=>[0,1000000,100],'loan'=>[0,100000000,1000],'adults'=>[1,4,1],'children'=>[0,5,1]];
    $out=[];foreach($limits as $key=>[$min,$max,$step]){
        $n=$value[$key]??null;if(!is_int($n)||$n<$min||$n>$max||$n%$step!==0)return null;$out[]=$n;
    }return $out;
}
function nic_budget_statistics_page(PDO $db,string $from,string $through,?string $before=null): array {
    $params=[$from,$through];$filter='stat_date>=? AND stat_date<=?';
    if($before!==null){$filter.=' AND id<?';$params[]=$before;}
    $rows=nic_query($db,'SELECT CAST(id AS CHAR) AS id,stat_date AS date,monthly_income AS income,monthly_expenses AS expenses,loan_amount AS loan,adults,children FROM nic_budget_statistics WHERE '.$filter.' ORDER BY id DESC LIMIT 101',$params)->fetchAll(PDO::FETCH_ASSOC);
    $more=count($rows)>100;if($more)array_pop($rows);
    $next=$more?(string)$rows[count($rows)-1]['id']:null;
    foreach($rows as &$row){$row['id']=(string)$row['id'];foreach(['income','expenses','loan','adults','children'] as $key)$row[$key]=(int)$row[$key];}unset($row);
    return ['rows'=>$rows,'nextBefore'=>$next];
}
function nic_remove_account(PDO $db, string $id): void {
    nic_query($db,'UPDATE nic_settings SET updated_by=NULL WHERE updated_by=?',[$id]);
    nic_query($db,'UPDATE nic_audit SET actor_id=NULL WHERE actor_id=?',[$id]);
    nic_query($db,'UPDATE nic_audit SET target_id=NULL WHERE target_id=?',[$id]);
    nic_query($db,'DELETE FROM nic_users WHERE id=?',[$id]);
}
function nic_email_change_table(PDO $db): void { nic_ensure_table($db,'nic_email_changes'); }
function nic_email_change_dispatch(PDO $db, array $c, string $userId): array {
    nic_limit($db,$c,'email-change-send',$userId,3600,5);
    $db->beginTransaction();
    $change=nic_query($db,'SELECT * FROM nic_email_changes WHERE user_id=? FOR UPDATE',[$userId])->fetch(PDO::FETCH_ASSOC);
    $u=nic_query($db,'SELECT email,status FROM nic_users WHERE id=? FOR UPDATE',[$userId])->fetch(PDO::FETCH_ASSOC);
    if(!$change||!$u||$u['status']!=='active'||!nic_email_change_valid($change,$u['email'],'approved')){$db->rollBack();nic_fail('Bitte zuerst die bisherige Adresse bestätigen oder den Vorgang neu starten.',400);}
    $code=(string)random_int(10000000,99999999);$hash=nic_hash('email-change-code|'.$userId.'|'.$code,$c);
    nic_query($db,'UPDATE nic_email_changes SET code_hash=?,expires_at=? WHERE user_id=?',[$hash,nic_now(600),$userId]);$db->commit();
    try{nic_send_message($c['smtp'],$change['new_email'],'Dein ImmoCheck-Bestätigungscode',"Dein Bestätigungscode für die neue E-Mail-Adresse lautet: $code\n\nGib ihn innerhalb von 10 Minuten in deinem Nutzerkonto unter Email ändern ein. Nur dieser zuletzt angeforderte Code gilt.");}
    catch(Throwable $e){error_log('ImmoCheck: email change SMTP submission failed');nic_fail('Die bisherige Adresse ist bestätigt, aber der Versand an die neue Adresse konnte nicht bestätigt werden. Bitte im Nutzerkonto Code erneut senden wählen.',502);}
    return ['ok'=>true,'smtpAccepted'=>true,'recipient'=>$change['new_email']];
}
function nic_complete_email_change(PDO $db, string $userId, string $oldEmail, string $newEmail): string {
    $email=nic_email($newEmail);
    $changed=nic_query($db,'UPDATE nic_users SET email=?,verified_at=? WHERE id=? AND email=? AND status=?',[$email,nic_now(),$userId,$oldEmail,'active']);
    if($changed->rowCount()!==1) throw new RuntimeException('Email change was not saved');
    if(nic_query($db,'SELECT email FROM nic_users WHERE id=?',[$userId])->fetchColumn()!==$email) throw new RuntimeException('Email change verification failed');
    nic_query($db,'DELETE FROM nic_sessions WHERE user_id=?',[$userId]);
    nic_query($db,'DELETE FROM nic_challenges WHERE user_id=?',[$userId]);
    nic_query($db,'DELETE FROM nic_email_changes WHERE user_id=?',[$userId]);
    return $email;
}
function nic_email_change_valid(array $change, string $email, string $stage): bool {
    return $change['old_email']===$email && $change['stage']===$stage && $change['expires_at']>=nic_now() && (int)$change['attempts']<5;
}
function nic_calculator_report_mode(array $settings, string $action, ?string $calculator): string {
    if(!in_array($action,['pdfDownload','pdfShare'],true))return 'hidden';
    $calculators=['budget','own','rent','flip','finance'];
    if($calculator!==null&&!in_array($calculator,$calculators,true))return 'hidden';
    $mode='all';
    // Legacy callers without a route cannot bypass any narrower rule.
    foreach($calculator===null?$calculators:[$calculator] as $key){
        $rule=$settings['contentSections'][$key.($action==='pdfDownload'?'.pdf-download':'.pdf-share')]??null;
        if(is_array($rule)&&($rule['visible']??true)!==true)return 'hidden';
        if(($settings['access']['calculators']??true)!==true||
            (is_array($rule)?($rule['guestAllowed']??true)!==true:($settings['access'][$action]??true)!==true))$mode='users';
    }
    return $mode;
}
function nic_settlement_access(array $settings, string $action, bool $authenticated): bool {
    if($action==='archive')return nic_settlement_access($settings,'reports',$authenticated)||nic_settlement_access($settings,'sending',$authenticated);
    $rules=$settings['access']['settlement']??[];
    $parents=[
        'app'=>['module'],'contacts'=>['app'],'properties'=>['app'],'objects'=>['properties'],'units'=>['properties'],
        'objectHeating'=>['objects'],'unitHeating'=>['units'],'objectMeters'=>['objects'],'unitMeters'=>['units'],
        'objectFinancing'=>['objects'],'unitFinancing'=>['units'],'objectWg'=>['objects'],'unitWg'=>['units'],
        'subtenants'=>['contacts'],'subtenantConditions'=>['subtenants'],
        'billing'=>['app'],'step1'=>['billing'],'step2'=>['billing'],'step3'=>['billing'],'step4'=>['billing'],'step5'=>['billing'],
        'import'=>['step1'],'manual'=>['step2'],'reports'=>['billing'],'edit'=>['reports'],'view'=>['reports'],
        'print'=>['reports'],'download'=>['reports'],'sending'=>['billing'],'share'=>['sending'],'markSent'=>['sending'],'statistics'=>['app'],'settings'=>['app']];
    $legacy=['objectHeating'=>'heating','unitHeating'=>'heating','objectMeters'=>'meters','unitMeters'=>'meters','print'=>'download','markSent'=>'share','sending'=>'reports'];
    $keys=[$action];
    for($i=0;$i<count($keys);$i++)foreach($parents[$keys[$i]]??($keys[$i]==='module'?[]:['app']) as $parent)
        if(!in_array($parent,$keys,true))$keys[]=$parent;
    foreach($keys as $key){
        $mode=$rules[$key]??($rules[$legacy[$key]??'']??(in_array($key,['objectHeating','unitHeating','objectMeters','unitMeters','heating','meters'],true)?'users':'all'));
        if(!in_array($mode,['all','users','hidden'],true)||$mode==='hidden'||($mode==='users'&&!$authenticated))return false;
    }
    return true;
}
// Compare protected parts of one user's state before storing. Rule changes never remove existing records.
function nic_settlement_changed_rules(array $next,array $previous): array {
    $draft=static function(array $state): array {
        $raw=$state['values']['nic-settlement-draft-v1']??null;
        $value=is_string($raw)?json_decode($raw,true):null;
        return is_array($value)?$value:[];
    };
    $before=$draft($previous);$after=$draft($next);$required=[];
    foreach(['nic-settlement-letter-template-v1','nic-settlement-letter-format-v1','nic-settlement-custom-positions-v1',
        'nic-settlement-heating-catalog-v1','nic-settlement-default-mail-method-v1','nic-settlement-default-cc-v1'] as $key)
        if(($previous['values'][$key]??null)!==($next['values'][$key]??null))$required[]='settings';
    foreach(['contacts','objects','units'] as $scope)
        if(($before[$scope]??[])!==($after[$scope]??[]))$required[]=$scope;
    foreach(['objects'=>'objectWg','units'=>'unitWg'] as $scope=>$rule){
        $wg=static function(array $draft)use($scope):array{
            $result=[];foreach($draft[$scope]??[] as $record)if(($record['wg']??false)===true)$result[]=$record['id']??'';
            sort($result);return $result;
        };
        if($wg($before)!==$wg($after))$required[]=$rule;
    }
    $subtenants=static function(array $draft,bool $terms):array{
        $result=[];
        foreach($draft['leases']??[] as $lease)foreach($lease['residents']??[] as $resident){
            if(($resident['role']??'')!=='Untermieter')continue;
            $id=($lease['id']??'').'|'.($resident['id']??'');
            if($terms){if(isset($resident['shortTerm']))$result[$id]=$resident['shortTerm'];}
            else {unset($resident['shortTerm']);$result[$id]=$resident;}
        }
        ksort($result);return $result;
    };
    if($subtenants($before,false)!==$subtenants($after,false))$required[]='subtenants';
    if($subtenants($before,true)!==$subtenants($after,true))$required[]='subtenantConditions';
    // Main-tenancy changes may originate in the property editor or the wizard,
    // but neither path is allowed to bypass contact access.
    $mainLeases=static function(array $draft):array{
        $result=[];foreach($draft['leases']??[] as $lease){unset($lease['residents']);$result[$lease['id']??'']=$lease;}
        ksort($result);return $result;
    };
    if($mainLeases($before)!==$mainLeases($after))$required[]='contacts';
    $masterFields=['billingObjectLandlord','objectName','objectStreet','objectPostal','objectCity','billingObjectArea',
        'billingObjectUnits','billingObjectShare','billingBuildYear','reviewUnit','unitLocation','billingUnitArea',
        'billingUnitObjectArea','billingUnitShare','tenantContact','tenantFrom','tenantTo','billingLandlord','billingObjectManager'];
    // Date inputs may be prefilled by the UI before the first actual draft is saved.
    if($before)$masterFields=array_merge($masterFields,['wizardYear','wizardFrom','wizardTo']);
    foreach($masterFields as $field)
        if(($before['fields'][$field]??'')!==($after['fields'][$field]??''))$required[]='step2';
    if(($before['followUpDrafts']??[])!==($after['followUpDrafts']??[])||($before['activeFollowUpId']??'')!==($after['activeFollowUpId']??'')){
        array_push($required,'edit','billing','archive','step2','step3','step4');
    }
    if(($before['confirmedVacancy']??'')!==($after['confirmedVacancy']??''))$required[]='step2';
    if(empty($before['manualTemplatePrepared'])&&!empty($after['manualTemplatePrepared']))$required[]='manual';
    if(($before['taxDraftUnit']??'')!==($after['taxDraftUnit']??'')&&!empty($after['taxDraftUnit']))$required[]='step2';
    if(($previous['values']['nic-settlement-statistics-v1']??null)!==($next['values']['nic-settlement-statistics-v1']??null))
        $required[]='statistics';

    $meaningful=static function(mixed $value) use (&$meaningful):mixed {
        if(!is_array($value))return $value;
        $result=[];foreach($value as $key=>$item){$item=$meaningful($item);if($item!==''&&$item!==null&&$item!==[])$result[$key]=$item;}
        return $result;
    };
    foreach(['rows'=>'step3','references'=>'step3','settlementPayments'=>'step4'] as $key=>$rule)
        if($meaningful($before[$key]??[])!==$meaningful($after[$key]??[]))$required[]=$rule;
    if(($before['ocrImportAudit']??null)!==($after['ocrImportAudit']??null)&&!empty($after['ocrImportAudit']))$required[]='import';
    $archive=static function(array $state):array{
        $raw=$state['values']['nic-settlement-archive-v1']??null;$records=is_string($raw)?json_decode($raw,true):null;
        $result=[];foreach(is_array($records)?$records:[] as $record)if(is_string($record['id']??null))$result[$record['id']]=$record;
        return $result;
    };
    $old=$archive($previous);$new=$archive($next);
    foreach($new as $id=>$record){
        if(!isset($old[$id])){$required[]='step5';$required[]='reports';continue;}
        if(($record['editing']??false)!==($old[$id]['editing']??false))$required[]='edit';
        if(($record['sentBy']??null)==='user'||($old[$id]['sentBy']??null)==='user'){
            foreach(['sentBy','sentAt','sentTo'] as $key)if(($record[$key]??null)!==($old[$id][$key]??null))$required[]='markSent';
        }
    }
    if(array_diff_key($old,$new))$required[]='reports';
    return array_values(array_unique($required));
}
function nic_mail_reply_address(PDO $db,array $u): string {
    $payload=nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-mail-reply'",[$u['id']])->fetchColumn();
    $verified=is_string($payload)?json_decode($payload,true,8,JSON_THROW_ON_ERROR):[];
    return ($verified['accountEmail']??null)===$u['email']&&is_string($verified['email']??null)?$verified['email']:$u['email'];
}
function nic_mail_challenge_id(array $c,string $owner,string $session,string $address): string {
    return nic_hash('settlement-mail-reply|'.$owner.'|'.$session.'|'.$address,$c);
}
function nic_mail_access(array $settings,string $method,bool $authenticated): bool {
    if(!$authenticated||!in_array($method,['central','account'],true))return false;
    foreach(['module',$method] as $key){
        $mode=$settings['access']['mail'][$key]??'users';
        if($mode!=='all'&&($mode!=='users'||!$authenticated))return false;
    }
    return true;
}
function nic_mail_oauth_provider(array $config,string $provider): ?array {
    $endpoints=[
        'google'=>[
            'label'=>'Google / Gmail','authorize'=>'https://accounts.google.com/o/oauth2/v2/auth',
            'token'=>'https://oauth2.googleapis.com/token','profile'=>'https://openidconnect.googleapis.com/v1/userinfo',
            'scope'=>'openid email https://www.googleapis.com/auth/gmail.send',
        ],
        'microsoft'=>[
            'label'=>'Microsoft / Outlook','authorize'=>'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
            'token'=>'https://login.microsoftonline.com/common/oauth2/v2.0/token',
            'profile'=>'https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName',
            'scope'=>'offline_access https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.Send',
        ],
    ];
    $providerConfig=$config['settlement_mail_oauth'][$provider]??null;
    $key=$config['settlement_mail_oauth']['credential_key']??null;
    if(!isset($endpoints[$provider])||!is_array($providerConfig)||!is_string($key)||!preg_match('/\A[a-f0-9]{64}\z/',$key)||!function_exists('curl_init'))return null;
    foreach(['client_id','client_secret','redirect_uri'] as $name){
        if(!is_string($providerConfig[$name]??null)||trim($providerConfig[$name])===''||strlen($providerConfig[$name])>1024)return null;
    }
    $redirects=array_map(static fn(string $origin):string=>$origin.'/api/index.php/mail-oauth-return',$config['allowed_origins']??[]);
    if(!str_starts_with($providerConfig['redirect_uri'],'https://')||!in_array($providerConfig['redirect_uri'],$redirects,true))return null;
    return $endpoints[$provider]+array_intersect_key($providerConfig,array_flip(['client_id','client_secret','redirect_uri']));
}
function nic_mail_oauth_state(array $config,string $owner,string $session,string $state): string {
    return nic_hash('settlement-oauth-state|'.$owner.'|'.$session.'|'.$state,$config);
}
function nic_mail_oauth_verifier(array $config,string $owner,string $session,string $state): string {
    return nic_hash('settlement-oauth-pkce|'.$owner.'|'.$session.'|'.$state,$config);
}
function nic_mail_oauth_json(string $endpoint,?array $form=null,?string $token=null): array {
    $headers=['Accept: application/json'];
    if($token!==null){
        if(!preg_match('/\A[A-Za-z0-9._~+\/=-]+\z/',$token))throw new RuntimeException('Invalid OAuth token.');
        $headers[]='Authorization: Bearer '.$token;
    }
    $curl=curl_init($endpoint);
    curl_setopt_array($curl,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
        CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>12,CURLOPT_HTTPHEADER=>$headers]);
    if($form!==null)curl_setopt($curl,CURLOPT_POSTFIELDS,http_build_query($form,'','&',PHP_QUERY_RFC3986));
    try{
        $body=curl_exec($curl);$status=curl_getinfo($curl,CURLINFO_RESPONSE_CODE);
        if($status!==200||!is_string($body)||strlen($body)>100000)throw new RuntimeException('OAuth provider request failed.');
        $result=json_decode($body,true,16,JSON_THROW_ON_ERROR);
        if(!is_array($result))throw new RuntimeException('Invalid OAuth response.');
        return $result;
    }finally{curl_close($curl);}
}
function nic_mail_oauth_encrypt(array $config,string $owner,string $provider,string $email,array $tokens): array {
    $key=hex2bin($config['settlement_mail_oauth']['credential_key']);
    $nonce=random_bytes(12);
    $cipher=openssl_encrypt(json_encode($tokens,JSON_THROW_ON_ERROR),'aes-256-gcm',$key,OPENSSL_RAW_DATA,$nonce,$tag,$owner.'|'.$provider.'|'.$email);
    if($cipher===false)throw new RuntimeException('OAuth encryption failed.');
    return ['version'=>1,'provider'=>$provider,'email'=>$email,'connectedAt'=>gmdate('c'),'deliveryReady'=>false,
        'cipher'=>base64_encode($cipher),'nonce'=>base64_encode($nonce),'tag'=>base64_encode($tag)];
}
function nic_mail_oauth_delivery_policy(array $config,string $provider,string $email): array {
    $settings=$config['settlement_mail_oauth'][$provider]??[];
    if(($settings['delivery_ready']??false)===true)return ['deliveryReady'=>true];
    $testAccount=$settings['test_account']??null;
    $testRecipient=$settings['test_recipient']??null;
    if(is_string($testAccount)&&strcasecmp($testAccount,$email)===0&&
       is_string($testRecipient)&&filter_var($testRecipient,FILTER_VALIDATE_EMAIL)){
        return ['deliveryReady'=>true,'testRecipient'=>strtolower($testRecipient)];
    }
    return ['deliveryReady'=>false];
}
// On the shared production database, pilot access requires an explicitly approved user ID.
function nic_mail_account_policy(array $config,string $owner,string $provider,string $email): array {
    $policy=nic_mail_oauth_delivery_policy($config,$provider,$email);
    $mode=$config['settlement_mail_account_mode']??'pilot';
    if($mode==='released')return $policy;
    if($mode!=='pilot')return ['deliveryReady'=>false];
    $owners=$config['settlement_mail_pilot_owners']??[];
    if(!is_array($owners)||!in_array($owner,$owners,true))return ['deliveryReady'=>false];
    // Even an accidentally enabled provider cannot bypass recipient restriction in pilot mode.
    $settings=$config['settlement_mail_oauth'][$provider]??[];
    $account=$settings['test_account']??null;$recipient=$settings['test_recipient']??null;
    if(!is_string($account)||strcasecmp($account,$email)!==0||!is_string($recipient)||!filter_var($recipient,FILTER_VALIDATE_EMAIL))return ['deliveryReady'=>false];
    return ['deliveryReady'=>true,'testRecipient'=>strtolower($recipient)];
}
function nic_mail_oauth_deliver(array $config,string $owner,array $grant,string $recipient,string $subject,string $body,string $pdf,array $copies,string $fromName): ?string {
    $name=$grant['provider'];
    $provider=nic_mail_oauth_provider($config,$name);
    $email=$grant['email'];
    $cipher=base64_decode($grant['cipher']??'',true);
    $nonce=base64_decode($grant['nonce']??'',true);
    $tag=base64_decode($grant['tag']??'',true);
    if(!$provider||$cipher===false||$nonce===false||strlen($nonce)!==12||$tag===false||strlen($tag)!==16)throw new RuntimeException('Invalid OAuth grant.');
    $key=hex2bin($config['settlement_mail_oauth']['credential_key']);
    $plain=openssl_decrypt($cipher,'aes-256-gcm',$key,OPENSSL_RAW_DATA,$nonce,$tag,$owner.'|'.$name.'|'.$email);
    $stored=is_string($plain)?json_decode($plain,true,8,JSON_THROW_ON_ERROR):[];
    $refresh=$stored['refresh_token']??null;
    if(!is_string($refresh)||$refresh==='')throw new RuntimeException('OAuth connection incomplete.');
    $tokens=nic_mail_oauth_json($provider['token'],[
        'grant_type'=>'refresh_token','refresh_token'=>$refresh,'client_id'=>$provider['client_id'],'client_secret'=>$provider['client_secret'],
    ]);
    $access=$tokens['access_token']??null;
    if(!is_string($access)||!preg_match('/\A[A-Za-z0-9._~+\/=-]+\z/',$access))throw new RuntimeException('Invalid OAuth token.');
    $payload=nic_mail_payload(['from'=>$email,'from_name'=>$fromName],$recipient,$subject,$body,[
        ...$copies,'includeBccHeader'=>true,'settlementFooter'=>true,'attachments'=>[['name'=>'Abrechnung.pdf','bytes'=>$pdf]],
    ]);
    $gmail=$name==='google';
    $message=base64_encode($payload['message']);
    $endpoint=$gmail?'https://gmail.googleapis.com/gmail/v1/users/me/messages/send':'https://graph.microsoft.com/v1.0/me/sendMail';
    $packet=$gmail?json_encode(['raw'=>rtrim(strtr($message,'+/','-_'),'=')],JSON_THROW_ON_ERROR):$message;
    $curl=curl_init($endpoint);
    curl_setopt_array($curl,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
        CURLOPT_CONNECTTIMEOUT=>6,CURLOPT_TIMEOUT=>35,CURLOPT_POSTFIELDS=>$packet,
        CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$access,'Content-Type: '.($gmail?'application/json':'text/plain')],
    ]);
    try{
        $result=curl_exec($curl);$status=curl_getinfo($curl,CURLINFO_RESPONSE_CODE);
        if($result===false||$status>=500||$status===408)throw new NicSmtpOutcomeUnknown('OAuth delivery outcome unknown.');
        if($status!==($gmail?200:202))throw new RuntimeException('OAuth provider rejected delivery.');
    }finally{curl_close($curl);}
    $rotated=$tokens['refresh_token']??null;
    return is_string($rotated)&&$rotated!==''&&$rotated!==$refresh?$rotated:null;
}
function nic_mail_limits(array $settings): array {
    $limits=[];
    foreach(['dailyLimit'=>100,'recipientLimit'=>10,'sizeLimit'=>15] as $key=>$maximum){
        $value=$settings['access']['mailLimits'][$key]??$maximum;
        if(!is_int($value)||$value<1||$value>$maximum)nic_fail('Ungültiges E-Mail-Versandlimit.');
        $limits[$key]=$value;
    }
    $allowCopies=$settings['access']['mailLimits']['allowCopies']??true;
    if(!is_bool($allowCopies))nic_fail('Ungültige Einstellung für CC und BCC.');
    $limits['allowCopies']=$allowCopies;
    return $limits;
}
// The administrator's settlement workspace is a browser-local demo. Reject
// productive account mutations even if the request bypasses its frontend.
function nic_require_personal_settlement_actor(array $user): void {
    if(($user['role']??'')==='admin')nic_fail('Administratoren nutzen die Nebenkostenabrechnung ausschließlich im Demo-Modus.',403);
}
function nic_require_settlement_access(PDO $db,string $action): void {
    $raw=nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn();
    if(!$raw)nic_fail('Einrichtung fehlt.',503);
    if(!nic_settlement_access(json_decode($raw,true,16,JSON_THROW_ON_ERROR),$action,true))nic_fail('Diese Funktion ist deaktiviert.',403);
}
function nic_auth_allowed(array $settings, ?array $user, bool $register): bool {
    if (($user['role'] ?? '') === 'admin') return true;
    if (($settings['access']['loginBlocked'] ?? false) === true) return false;
    if ($register && ($settings['access']['registrationBlocked'] ?? false) === true) return false;
    return true;
}
function nic_totp_required(array $settings,string $role): bool {
    return $role === 'employee' || ($settings['access']['totp'][$role]??'optional')==='required';
}
function nic_auth_settings(PDO $db): array {
    $payload=nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn();
    if (!$payload) nic_fail('Einrichtung fehlt.',503);
    return json_decode($payload,true,16,JSON_THROW_ON_ERROR);
}
function nic_media_table(PDO $db): void { nic_ensure_table($db,'nic_media'); }
function nic_clean_settings(mixed $raw): array {
    if (!is_array($raw) || ($raw['version'] ?? null) !== 1) nic_fail('Ungültige Einstellungen.');
    $keys = ['version','company','layout','social','meta','favicon','websiteLogo','appleTouchIcon','imageAlts','sharing','reporting','legal','access','contentSections','navigationVisibility','seoIndexing','mediaLibrary','settlementLetterDefault'];
    $s = array_intersect_key($raw, array_flip($keys));
    foreach (['company','layout','social','meta','imageAlts','sharing','reporting','legal','access','seoIndexing'] as $key) if (isset($s[$key]) && !is_array($s[$key])) nic_fail('Ungültiges Einstellungsfeld: ' . $key);
    $letter = $s['settlementLetterDefault'] ?? '';
    if (!is_string($letter) || strlen($letter)>400000 || !preg_match('//u',$letter)) nic_fail('Ungültige Standardvorlage.');
    $s['settlementLetterDefault']=$letter;
    $media = $s['mediaLibrary'] ?? [];
    if (!is_array($media) || count($media) > 100) nic_fail('Ungültige Medienbibliothek.');
    $cleanMedia = [];
    foreach ($media as $id => $item) {
        if (!is_string($id) || !preg_match('/^[a-f0-9-]{36}$/i', $id) || !is_array($item)) nic_fail('Ungültiger Medieneintrag.');
        $name = $item['name'] ?? ''; $type = $item['type'] ?? '';
        if (!is_string($name) || strlen($name) > 255 || !preg_match('//u', $name) || preg_match('/[\\x00-\\x1f\\x7f]/u', $name)) nic_fail('Ungültiger Medienname.');
        if (!in_array($type,['image','pdf'],true)) nic_fail('Ungültiger Medientyp.');
        $cleanMedia[$id] = ['id'=>$id,'name'=>$name,'type'=>$type];
    }
    $s['mediaLibrary'] = $cleanMedia;
    $s['access'] = $s['access'] ?? [];
    foreach (['registrationBlocked','loginBlocked','calculators','pdfDownload','pdfShare','budgetInsightsLoginRequired'] as $key) {
        $value = $s['access'][$key] ?? !in_array($key,['registrationBlocked','loginBlocked','budgetInsightsLoginRequired'],true);
        if (array_key_exists($key,$s['access']) && !is_bool($s['access'][$key])) nic_fail('Ungültige Zugangsregel.');
        $s['access'][$key] = $value;
    }
    $s['access'] = array_intersect_key($s['access'], array_flip(['registrationBlocked','loginBlocked','calculators','pdfDownload','pdfShare','budgetInsightsLoginRequired']));
    $s['access']['totp']=[];foreach(['admin','user'] as $role){$value=$raw['access']['totp'][$role]??'optional';if(!in_array($value,['disabled','optional','required'],true))nic_fail('Ungültige 2FA-Regel.');$s['access']['totp'][$role]=$value;}
    $s['access']['mail']=[];
    foreach(['module','central','account'] as $key){
        $value=$raw['access']['mail'][$key]??'users';
        if(!in_array($value,['all','users','hidden'],true))nic_fail('Ungültiger Zugang zum E-Mail-Versand.');
        $s['access']['mail'][$key]=$value;
    }
    $s['access']['mailLimits']=nic_mail_limits($raw);
    $s['access']['settlement'] = [];
    $legacySettlementRules=['objectHeating'=>'heating','unitHeating'=>'heating','objectMeters'=>'meters','unitMeters'=>'meters','print'=>'download','markSent'=>'share','sending'=>'reports'];
    foreach (['module','app','contacts','properties','billing','reports','sending','statistics','objects','units','objectHeating','unitHeating','objectMeters','unitMeters','objectFinancing','unitFinancing','objectWg','unitWg','subtenants','subtenantConditions','step1','step2','step3','step4','step5','import','manual','edit','view','print','download','share','markSent','settings','heating','meters'] as $key) {
        $value = $raw['access']['settlement'][$key] ?? (isset($legacySettlementRules[$key])?($raw['access']['settlement'][$legacySettlementRules[$key]]??(in_array($key,['print','markSent','sending'],true)?'all':'users')):(in_array($key,['heating','meters'],true)?'users':'all'));
        if (!in_array($value,['all','users','hidden'],true)) nic_fail('Ungültiger Zugang zur Nebenkostenabrechnung.');
        $s['access']['settlement'][$key] = $value;
    }
    $sections = $s['contentSections'] ?? [];
    if (!is_array($sections) || count($sections) > 200) nic_fail('Ungültige Box-Einstellungen.');
    foreach ($sections as $key => $rule) {
        if (!is_string($key) || !preg_match('/^[a-z0-9][a-z0-9._-]{0,120}$/', $key) || !is_array($rule)) nic_fail('Ungültige Box-Einstellung.');
        foreach (['visible','guestAllowed'] as $field) {
            if (array_key_exists($field,$rule) && !is_bool($rule[$field])) nic_fail('Ungültige Box-Einstellung.');
            $rule[$field] = $rule[$field] ?? true;
        }
        $sections[$key] = array_intersect_key($rule, array_flip(['visible','guestAllowed']));
    }
    foreach(['budget','own','rent','flip','finance'] as $calculator)foreach(['pdf-download'=>'pdfDownload','pdf-share'=>'pdfShare'] as $suffix=>$action){
        $key=$calculator.'.'.$suffix;
        if(!isset($sections[$key]))$sections[$key]=['visible'=>true,'guestAllowed'=>($s['access'][$action]??true)===true];
    }
    $s['contentSections'] = $sections;
    // Preparatory payment metadata; no entitlement or payment gate is active.
    $paid=$raw['access']['paidFeatures']??[];
    if(!is_array($paid)||count($paid)>250)nic_fail('Ungültige Zahlungsmerkmale.');
    $cleanPaid=[];
    foreach($paid as $key=>$value){
        if(!is_string($key)||!is_bool($value))nic_fail('Ungültiges Zahlungsmerkmal.');
        if($value&&(isset($sections[$key])||(str_starts_with($key,'settlement.')&&isset($s['access']['settlement'][substr($key,11)]))))$cleanPaid[$key]=true;
    }
    ksort($cleanPaid);
    $s['access']['paidFeatures']=$cleanPaid;

    $visibility = $s['navigationVisibility'] ?? [];
    if (!is_array($visibility)) nic_fail('Ungültige Menü-Einstellungen.');
    $headerKeys = ['budget','own','rent','flip','finance','settlement','settlementApp'];
    $navigationPages = ['website','company','budget','own','rent','flip','finance','settlement','settlementApp','prices','why','immobilien-abc','about','contact','login','impressum','agbs','datenschutz','haftungsausschluss','widerruf','avv','cookie-hinweis','admin'];
    $cleanVisibility = [];
    foreach (['header','dropdown'] as $section) {
        $values = $visibility[$section] ?? [];
        if (!is_array($values)) nic_fail('Ungültige Menü-Einstellungen.');
        $cleanVisibility[$section] = [];
        foreach (['mobile','desktop'] as $screen) {
            $screenValues = $values[$screen] ?? [];
            if (!is_array($screenValues)) nic_fail('Ungültige Menü-Einstellungen.');
            $cleanVisibility[$section][$screen] = [];
            foreach ($section === 'dropdown' ? $navigationPages : $headerKeys as $key) {
                $fallback = $key === 'settlementApp' ? 'settlement' : $key;
                $legacySection = $key === 'website' ? 'dropdownHome' : 'dropdownOther';
                $legacy = $section === 'dropdown' ? ($visibility[$legacySection][$screen]['dropdown'] ?? $visibility[$screen]['dropdown'] ?? true) : true;
                $value = $screenValues[$key] ?? $screenValues[$fallback] ?? $legacy;
                if (!is_bool($value)) nic_fail('Ungültige Menü-Einstellung.');
                $cleanVisibility[$section][$screen][$key] = $value;
            }
        }
    }
    $s['navigationVisibility'] = $cleanVisibility;
    // Inputs are public website settings, never server configuration or account data.
    $check = function (mixed $v, int $depth = 0) use (&$check): void {
        if ($depth > 5) nic_fail('Einstellungen zu tief verschachtelt.');
        if (is_array($v)) { if(count($v)>100)nic_fail('Zu viele Einstellungsfelder.'); foreach ($v as $k=>$item) {if (!is_string($k) || strlen($k)>100)nic_fail('Ungültiges Einstellungsfeld.');$check($item,$depth+1);} }
        elseif (!is_string($v) && !is_bool($v) && !is_int($v) && !is_float($v) && $v !== null) nic_fail('Ungültiger Einstellungswert.');
        elseif (is_string($v) && (strlen($v)>700000 || !preg_match('//u',$v))) nic_fail('Einstellungswert zu lang oder ungültig.');
    };
    $check($s);
    if (strlen(json_encode($s, JSON_THROW_ON_ERROR)) > 4000000) nic_fail('Einstellungen zu groß.');
    return $s;
}
// The personal catalog is stored inside settlement-state with the other settlement data.
function nic_heating_catalog_valid(mixed $raw): bool {
    if (!is_string($raw) || strlen($raw)>100000) return false;
    try {$catalog=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}
    catch (JsonException $error) {return false;}
    if (!is_array($catalog) || ($catalog['version']??null)!==1 ||
        array_diff(array_keys($catalog),['version','heating','water','meters'])) return false;
    $standard=[
        'heating'=>[
            'heat-gas'=>['kWh','m³','Liter'],'heat-oil'=>['Liter'],'heat-district'=>['kWh','MWh'],
            'heat-pump'=>['kWh'],'heat-biomass'=>['kg','t','m³'],'heat-electric'=>['kWh'],'heat-other'=>['Individuell']
        ],
        'water'=>[
            'water-heating'=>[],'water-separate'=>[],'water-electric'=>[],'water-gas'=>[],'water-other'=>[]
        ],
        'meters'=>[
            'meter-cold-water'=>['m³'],'meter-hot-water'=>['m³'],'meter-allocator'=>['Einheiten'],
            'meter-heat'=>['kWh','MWh'],'meter-gas'=>['m³'],'meter-electric'=>['kWh']
        ]
    ];
    $validText=static fn($value,$length)=>is_string($value) && $value!=='' &&
        preg_match('/^\s|\s$|[\x00-\x1f\x7f]/uD',$value)===0 &&
        preg_match('/^.{1,'.$length.'}$/usD',$value)===1;
    $seen=[];
    foreach($standard as $group=>$defaults){
        $rows=$catalog[$group]??null;
        if(!is_array($rows)||!array_is_list($rows)||count($rows)>100)return false;
        $found=[];
        foreach($rows as $row){
            if(!is_array($row)||array_diff(array_keys($row),['id','label','units','active','source']))return false;
            $id=$row['id']??null;$units=$row['units']??null;
            if(!is_string($id)||isset($seen[$id])||!$validText($row['label']??null,80)||
                !is_bool($row['active']??null)||!is_array($units)||!array_is_list($units)||count($units)>6)return false;
            $seen[$id]=true;
            foreach($units as $unit)if(!$validText($unit,24))return false;
            if(count(array_unique($units))!==count($units))return false;
            if(array_key_exists($id,$defaults)){
                if(($row['source']??null)!=='standard'||$units!==$defaults[$id])return false;
                $found[$id]=true;
            }else{
                if(($row['source']??null)!=='custom'||preg_match('/^custom-[a-f0-9]{32}$/D',$id)!==1||
                    ($group==='water'?count($units)!==0:count($units)===0))return false;
            }
        }
        if(count($found)!==count($defaults))return false;
    }
    return true;
}
function nic_validate_statistic_values(array $payload): void {
    $values=$payload['values']??null;
    $key='nic-settlement-statistics-v1';
    if(!is_array($values)||!array_key_exists($key,$values))return;
    $raw=$values[$key];
    $settings=is_string($raw)&&strlen($raw)<=32000?json_decode($raw,true,8):null;
    $years=$settings['years']??[];
    if(!is_array($settings)||array_diff(array_keys($settings),['years','showEstimate','tiles'])||
        !is_bool($settings['showEstimate']??false)||!is_array($years)||count($years)>150)
        nic_fail('Ungültige Statistikeinstellungen.');
    if(array_key_exists('tiles',$settings)){
        $typed=json_decode($raw,false,8);$tiles=$settings['tiles'];
        $allowed=['income','coldRent','expenses','operatingAdvance','heatingAdvance','rate','allocatable','nonAllocatable','afterFinancing','rentPerSqm'];
        if(!is_object($typed)||!is_array($typed->tiles??null)||!is_array($tiles)||!array_is_list($tiles)||!in_array(count($tiles),[6,9],true))
            nic_fail('Ungültige Statistikkacheln.');
        $seen=[];
        foreach($tiles as $tile){
            if(!is_string($tile)||!in_array($tile,$allowed,true)||isset($seen[$tile]))nic_fail('Ungültige oder doppelte Statistikkachel.');
            $seen[$tile]=true;
        }
    }
    foreach($years as $year=>$entries){
        if(!preg_match('/^(19|20|21)\d{2}$/D',(string)$year)||!is_array($entries)||
            array_diff(array_keys($entries),['tax','property','rent']))nic_fail('Ungültiges Statistikjahr.');
        foreach($entries as $key=>$entry){
            if(!is_array($entry)||array_diff(array_keys($entry),['source','rate'])||
                !in_array($entry['source']??null,['auto','own','off'],true))nic_fail('Ungültige Berechnungsgrundlage.');
            $rate=$entry['rate']??null;
            if(($entry['source']==='own'||$rate!==null)&&
                ((!is_float($rate)&&!is_int($rate))||!is_finite($rate)||$rate<=-100||$rate>100||($key==='tax'&&$rate<0)))
                nic_fail('Ungültiger Statistikprozentsatz.');
        }
    }
}

// The public demo seed is a distinct, versioned settings document (row 2).
// The ordinary website settings remain row 1; the existing system backup
// captures both without introducing a second storage mechanism or migration.
function nic_demo_template_values(mixed $values): array {
    $draftKey='nic-settlement-draft-v1';$archiveKey='nic-settlement-archive-v1';
    $allowed=[$draftKey,$archiveKey,'nic-settlement-statistics-v1','nic-settlement-heating-catalog-v1'];
    if(!is_array($values)||array_diff(array_keys($values),$allowed)||!isset($values[$draftKey],$values[$archiveKey]))
        nic_fail('Ungültiger Demodatenstand.');
    $size=0;$decoded=[];
    foreach($values as $key=>$value){
        if(!is_string($value)||($size+=strlen($value))>1800000)nic_fail('Demodaten überschreiten die zulässige Größe.',413);
        try{$decoded[$key]=json_decode($value,true,64,JSON_THROW_ON_ERROR);}catch(JsonException){nic_fail('Ungültige Demodaten.');}
    }
    $draft=$decoded[$draftKey];$archive=$decoded[$archiveKey];
    if(!is_array($draft)||($draft['modelVersion']??null)!==2||($draft['contactVersion']??null)!==1||
       !is_array($draft['contacts']??null)||($draft['ocrImportAudit']??null)!==null||
       !is_array($draft['fields']??null)||!is_array($draft['rows']??null)||!empty($draft['followUpDrafts'])||!empty($draft['activeFollowUpId'])||
       !is_array($archive)||!array_is_list($archive)||count($archive)>250)nic_fail('Ungültige Demo-Stammdaten oder Abrechnungen.');
    $validId=static fn($id)=>is_string($id)&&preg_match('/^[a-zA-Z0-9._:-]{1,128}$/D',$id);
    $ids=[];
    foreach(['objects','units','leases'] as $group){
        if(!is_array($draft[$group]??null)||!array_is_list($draft[$group])||count($draft[$group])>500)nic_fail('Ungültige Demo-Stammdaten.');
        foreach($draft[$group] as $entry){
            if(!is_array($entry)||!$validId($entry['id']??null)||isset($ids[$group][$entry['id']]))nic_fail('Ungültige oder doppelte Demo-Kennung.');
            $ids[$group][$entry['id']]=true;
        }
    }
    if(count($draft['contacts'])>500)nic_fail('Zu viele Demo-Kontakte.');
    foreach($draft['contacts'] as $id=>$contact)if(!$validId((string)$id)||!is_array($contact))nic_fail('Ungültiger Demo-Kontakt.');
    foreach($draft['units'] as $unit)if(!$validId($unit['objectId']??null)||!isset($ids['objects'][$unit['objectId']]))nic_fail('Demo-Einheit ohne Objekt.');
    foreach($draft['leases'] as $lease)if(!$validId($lease['unitId']??null)||!isset($ids['units'][$lease['unitId']])||
        !$validId($lease['tenantId']??null)||!array_key_exists($lease['tenantId'],$draft['contacts']))nic_fail('Demo-Mietverhältnis ohne Einheit oder Kontakt.');
    $checkRows=static function($rows):void{
        if(!is_array($rows)||!array_is_list($rows)||count($rows)>1000)nic_fail('Ungültige Demo-Kostenpositionen.');
        foreach($rows as $row){
            if(!is_array($row)||!array_is_list($row)||count($row)<2||!is_array($row[1])||
               (array_key_exists(2,$row)&&!is_array($row[2]))||
               (isset($row[3])&&(!is_array($row[3])||array_key_exists('ocrOriginal',$row[3])||array_key_exists('ocrInitial',$row[3]))))
                nic_fail('Ungültige Demo-Kostenposition oder unveröffentlichter Importtext.');
        }
    };
    $checkRows($draft['rows']);$archiveIds=[];
    $checkReport=static function($node,$depth=0)use(&$checkReport):void{
        if(is_string($node))return;
        if($depth>45||!is_array($node)||!array_is_list($node)||count($node)!==4||
           !is_string($node[0])||!is_string($node[1])||!is_array($node[3])||!array_is_list($node[3]))
            nic_fail('Ungültige Demo-Berichtstruktur.');
        foreach($node[3] as $child)$checkReport($child,$depth+1);
    };
    foreach($archive as $record){
        if(!is_array($record)||!$validId($record['id']??null)||isset($archiveIds[$record['id']])||
           array_intersect(['history','mailConfirmations','sentTo','attachmentSignature'],array_keys($record))||
           !in_array($record['sentBy']??null,[null,'demo'],true)||($record['demoPreview']??null)!==true)
            nic_fail('Ungültige oder nicht bereinigte Demo-Abrechnung.');
        $archiveIds[$record['id']]=true;
        if(isset($record['editData'])){
            if(!is_array($record['editData'])||isset($record['editData']['ocrVerification']))nic_fail('Ungültige Abrechnungsdaten.');
            $checkRows($record['editData']['rows']??[]);
        }
        if(isset($record['report'])){
            if(!is_array($record['report'])||($record['pdfId']??null)!=='demo-file-published-'.$record['id']||!is_array($record['letter']??null)||
               (!empty($record['leaseId'])&&!count($record['letter'])))nic_fail('Demo-Abrechnung ohne gültige Vorschau.');
            $checkReport($record['report']);
            foreach($record['letter'] as $line)
                if(!is_array($line)||!array_is_list($line)||count($line)!==4||array_filter($line,static fn($value)=>!is_string($value)))nic_fail('Ungültiges Demo-Anschreiben.');
        }elseif(!preg_match('/^demo-archive-[02]-20(?:23|24|25)(?:-|$)/D',$record['id'])||
                 !is_string($record['pdfId']??null)||!str_starts_with($record['pdfId'],'demo-file-')||!is_string($record['editData']['master']??null))
            nic_fail('Demo-Abrechnung ohne rekonstruierbaren Bericht.');
    }
    $payload=['values'=>$values];
    nic_validate_settlement_term_ids($payload);nic_validate_statistic_values($payload);nic_validate_heating_values($payload);
    return $values;
}

function nic_validate_heating_values(array $payload): void {
    $values=$payload['values']??null;
    if(is_array($values)&&array_key_exists('nic-settlement-heating-catalog-v1',$values)&&
        !nic_heating_catalog_valid($values['nic-settlement-heating-catalog-v1']))
        nic_fail('Ungültige Heizungs-, Warmwasser- oder Zählerstammdaten.');
}

function nic_validate_settlement_term_ids(array $payload): void {
    $raw=$payload['values']['nic-settlement-draft-v1']??null;
    $draft=is_string($raw)?json_decode($raw,true):null;
    $leases=$draft['leases']??[];
    if(!is_array($leases))nic_fail('Ungültige Mietverhältnisse.');
    $ids=[];
    foreach($leases as $lease){
        $periods=$lease['periods']??[];
        if(!is_array($periods))nic_fail('Ungültige Mietkonditionen.');
        foreach($periods as $term){
            if(!is_array($term))nic_fail('Ungültige Mietkondition.');
            if(!array_key_exists('id',$term))continue;
            $id=$term['id'];
            if(!is_string($id)||!preg_match('/^[a-zA-Z0-9-]{1,64}$/D',$id)||isset($ids[$id]))
                nic_fail('Ungültige oder doppelte Mietkondition-ID.');
            $ids[$id]=true;
        }
        foreach($lease['residents']??[] as $resident){
            $amendments=$resident['shortTerm']['terms']??[];
            if(!is_array($amendments)||!array_is_list($amendments))nic_fail('Ungültige Untermietkonditionen.');
            foreach($amendments as $term){
                $id=is_array($term)?($term['id']??null):null;
                if(!nic_canonical_record_id($id)||isset($ids[$id]))nic_fail('Ungültige oder doppelte Untermietkondition-ID.');
                $ids[$id]=true;
            }
        }
    }
}

// The history is a single owner-scoped profile; no parallel active balance.
function nic_loan_portfolio_valid($record): bool {
    $known=static fn($value,$keys)=>is_array($value)&&!array_diff(array_keys($value),$keys);
    $money=static fn($value)=>$value===null||(is_int($value)&&$value>=0&&$value<=999999999999);
    $year=static fn($value)=>is_int($value)&&$value>=1000&&$value<=9999;
    $date=static function($value):bool{
        if(!is_string($value))return false;
        if($value==='')return true;
        if(!preg_match('/^([1-9][0-9]{3})-([0-9]{2})-([0-9]{2})$/D',$value,$m))return false;
        return checkdate((int)$m[2],(int)$m[3],(int)$m[1]);
    };
    $ids=[];
    $id=static function($value)use(&$ids):bool{
        if(!is_string($value)||!preg_match('/^[a-zA-Z0-9-]{1,64}$/D',$value)||isset($ids[$value]))return false;
        $ids[$value]=true;return true;
    };
    if(!$known($record,['status','annualDepreciationCents','loans'])||!array_key_exists('annualDepreciationCents',$record)||
       !$money($record['annualDepreciationCents'])||!is_array($record['loans']??null)||!array_is_list($record['loans'])||
       count($record['loans'])>100||($record['status']??null)!==($record['loans']?'financed':'unfinanced'))return false;
    foreach($record['loans'] as $loan){
        if(!$known($loan,['id','name','kind','start','end','termMonths','principalCents','specialRepaymentCents','undatedSpecialRepaymentCents','undatedSpecialRepaymentYear','terms','annualValues'])||
           !$id($loan['id']??null)||!is_string($loan['name']??null)||trim($loan['name'])===''||mb_strlen($loan['name'])>150||
           !$date($loan['start']??null)||!$date($loan['end']??null)||($loan['end']!==''&&$loan['start']!==''&&$loan['end']<$loan['start'])||
           !array_key_exists('principalCents',$loan)||!$money($loan['principalCents'])||
           (isset($loan['termMonths'])&&(!is_int($loan['termMonths'])||$loan['termMonths']<1||$loan['termMonths']>1200))||
           !array_key_exists('undatedSpecialRepaymentCents',$loan)||!$money($loan['undatedSpecialRepaymentCents'])||
           !is_array($loan['terms']??null)||!array_is_list($loan['terms'])||!$loan['terms']||count($loan['terms'])>240||
           !is_array($loan['annualValues']??null)||!array_is_list($loan['annualValues'])||count($loan['annualValues'])>200)return false;
        if(isset($loan['kind'])){
            if(!in_array($loan['kind'],['mortgage','refinancing','buildingSociety','subsidized'],true)||!array_key_exists('specialRepaymentCents',$loan)||!$money($loan['specialRepaymentCents'])||
               count($loan['terms'])!==1||($loan['terms'][0]['validFrom']??null)!==$loan['start']||
               (!$loan['annualValues']&&!$loan['undatedSpecialRepaymentCents']&&$loan['principalCents']!==null&&$loan['specialRepaymentCents']>$loan['principalCents']))return false;
        }elseif(array_key_exists('specialRepaymentCents',$loan))return false;
        $extra=$loan['undatedSpecialRepaymentCents'];$extraYear=$loan['undatedSpecialRepaymentYear']??null;
        if($extra>0?(!$year($extraYear)||($loan['start']!==''&&$extraYear<(int)substr($loan['start'],0,4))||($loan['principalCents']!==null&&$extra>$loan['principalCents'])):$extraYear!==null)return false;
        $dates=[];$years=[];
        foreach($loan['terms'] as $term){
            if(!$known($term,['id','validFrom','monthlyRateCents','monthlyInterestCents','openingBalanceCents'])||!$id($term['id']??null)||!$date($term['validFrom']??null)||
               ($loan['start']!==''&&($term['validFrom']===''||$term['validFrom']<$loan['start']))||
               ($loan['end']!==''&&$term['validFrom']!==''&&$term['validFrom']>$loan['end'])||isset($dates[$term['validFrom']]))return false;
            $dates[$term['validFrom']]=true;
            foreach(['monthlyRateCents','monthlyInterestCents'] as $k)if(!array_key_exists($k,$term)||!$money($term[$k]))return false;
            if($term['monthlyRateCents']!==null&&$term['monthlyInterestCents']!==null&&$term['monthlyInterestCents']>$term['monthlyRateCents'])return false;
            if(isset($term['openingBalanceCents'])){
                if(!$money($term['openingBalanceCents'])||$term['validFrom']==='')return false;
                $previous=false;
                foreach($loan['terms'] as $other)if(is_array($other)&&is_string($other['validFrom']??null)&&$other['validFrom']<$term['validFrom']){$previous=true;break;}
                if(!$previous)return false;
            }
        }
        foreach($loan['annualValues'] as $row){
            if(!$known($row,['id','year','interestCents','principalCents','specialRepaymentCents'])||!$id($row['id']??null)||!$year($row['year']??null)||
               ($loan['start']!==''&&$row['year']<(int)substr($loan['start'],0,4))||($loan['end']!==''&&$row['year']>(int)substr($loan['end'],0,4))||isset($years[$row['year']]))return false;
            $years[$row['year']]=true;$hasValue=false;
            foreach(['interestCents','principalCents','specialRepaymentCents'] as $k){if(!array_key_exists($k,$row)||!$money($row[$k]))return false;if($row[$k]!==null)$hasValue=true;}
            if(!$hasValue)return false;
        }
    }
    return true;
}
// Financing remains nested in the same versioned, owner-scoped settlement draft.
function nic_property_financing_valid($record,bool $profile=false): bool {
    if($profile&&is_array($record)&&array_key_exists('loans',$record))return nic_loan_portfolio_valid($record);
    $fields=['principalCents','monthlyRateCents','monthlyInterestCents','annualDepreciationCents'];
    if(!is_array($record)||array_diff(array_keys($record),['status',...$fields,...($profile?['startYear','startMonth','termMonths']:[])])||
        !in_array($record['status']??null,['financed','unfinanced'],true))return false;
    if($profile&&isset($record['startYear'])&&(!is_int($record['startYear'])||$record['startYear']<1000||$record['startYear']>9999))return false;
    if($profile&&isset($record['startMonth'])&&(!is_int($record['startMonth'])||$record['startMonth']<1||$record['startMonth']>12||!isset($record['startYear'])||$record['status']!=='financed'))return false;
    if($profile&&isset($record['termMonths'])&&(!is_int($record['termMonths'])||$record['termMonths']<1||$record['termMonths']>1200||$record['status']!=='financed'))return false;
    foreach($fields as $key){
        if(!array_key_exists($key,$record))return false;
        $amount=$record[$key];
        if($amount!==null&&(!is_int($amount)||$amount<0||$amount>999999999999))return false;
    }
    if($record['status']==='unfinanced')return $record['principalCents']===null&&$record['monthlyRateCents']===null&&$record['monthlyInterestCents']===null;
    return $record['monthlyInterestCents']===null||($record['monthlyRateCents']===null?$profile:$record['monthlyInterestCents']<=$record['monthlyRateCents']);
}
function nic_settlement_financing_records(array $payload): ?array {
    $raw=$payload['values']['nic-settlement-draft-v1']??null;
    $result=['objects'=>[],'units'=>[]];
    if($raw===null)return $result;
    if(!is_string($raw))return null;
    $draft=json_decode($raw,true);
    if(!is_array($draft))return null;
    $objects=[];$units=[];$loanIds=[];
    foreach(['objects','units'] as $scope){
        if(!is_array($draft[$scope]??[]))return null;
        $ids=&$objects;
        if($scope==='units')$ids=&$units;
        foreach($draft[$scope]??[] as $entity){
            if(!is_array($entity))continue;
            $id=$entity['id']??null;
            if(is_string($id)&&$id!=='')$ids[$id]=($ids[$id]??0)+1;
        }
        foreach($draft[$scope]??[] as $entity){
            if(!is_array($entity))continue;
            $hasHistory=array_key_exists('financing',$entity);
            $hasProfile=array_key_exists('financingProfile',$entity);
            if(!$hasHistory&&!$hasProfile)continue;
            $id=$entity['id']??null;$history=$hasHistory?$entity['financing']:[];
            $profile=$entity['financingProfile']??null;
            if($profile!==null&&!nic_property_financing_valid($profile,true))return null;
            foreach($profile['loans']??[] as $loan){
                foreach([$loan,...$loan['terms'],...$loan['annualValues']] as $sub){
                    if(isset($loanIds[$sub['id']]))return null;$loanIds[$sub['id']]=true;
                }
            }

            if($profile!==null){if(!array_key_exists('loans',$profile)){$profile['startYear']??=null;foreach(['startMonth','termMonths'] as $key)if(!isset($profile[$key]))unset($profile[$key]);}ksort($profile);}
            if(!is_string($id)||$id===''||strlen($id)>800||($ids[$id]??0)!==1||!is_array($history))return null;
            $parent=$entity['objectId']??null;
            if($scope==='units'&&(!is_string($parent)||($objects[$parent]??0)!==1))return null;
            if(!$history&&!$hasProfile)continue;
            foreach($history as $year=>&$record){
                if(!is_int($year)||$year<1000||$year>9999||!nic_property_financing_valid($record))return null;
                ksort($record);
            }
            unset($record);
            ksort($history);
            $result[$scope][$id]=['parent'=>$scope==='units'?$parent:null,'years'=>$history,...($hasProfile?['profile'=>$profile]:[])];
        }
        unset($ids);
        ksort($result[$scope]);
    }
    return $result;
}
// Only newly entered or economically changed independent modeled loans are
// guarded here. Old imports, bank statements and historic balance corrections
// remain readable and are not rewritten or silently limited.
function nic_model_loan_overpaid(array $loan): bool {
    if(!isset($loan['kind'])||!empty($loan['annualValues'])||!empty($loan['undatedSpecialRepaymentCents'])||
       empty($loan['start'])||empty($loan['end'])||!is_int($loan['principalCents']??null))return false;
    $term=$loan['terms'][0]??[];$rate=$term['monthlyRateCents']??null;$interest=$term['monthlyInterestCents']??null;
    if(!is_int($rate)||!is_int($interest)||$rate<$interest)return false;
    $principal=$loan['principalCents'];$paid=$loan['specialRepaymentCents']??0;
    [$ys,$ms,$ds]=array_map('intval',explode('-',$loan['start']));
    [$ye,$me,$de]=array_map('intval',explode('-',$loan['end']));
    if($paid>$principal)return true;
    if($rate===$interest)return false;
    // Match the JS reporting model: prorate boundary months by calendar days,
    // round rate and interest separately per year, then subtract.
    for($y=$ys;$y<=$ye;$y++){
        if($y>$ys&&$y<$ye){
            $paid+=($ye-$ys-1)*12*($rate-$interest);
            if($paid>$principal)return true;
            $y=$ye-1;continue;
        }
        $r=0.0;$i=0.0;
        for($m=$y===$ys?$ms:1;$m<=($y===$ye?$me:12);$m++){
            $days=(int)(new DateTimeImmutable(sprintf('%04d-%02d-01',$y,$m),new DateTimeZone('UTC')))->format('t');
            $first=$y===$ys&&$m===$ms?$ds:1;
            $last=$y===$ye&&$m===$me?$de:$days;
            $fraction=($last-$first+1)/$days;$r+=$rate*$fraction;$i+=$interest*$fraction;
        }
        $paid+=(int)round($r)-(int)round($i);
        if($paid>$principal)return true;
    }
    return false;
}
function nic_changed_model_loan_overpaid(array $after,array $before): bool {
    $signature=static fn(array $loan)=>[
        $loan['start']??null,$loan['end']??null,$loan['principalCents']??null,$loan['specialRepaymentCents']??null,
        $loan['terms'][0]['monthlyRateCents']??null,$loan['terms'][0]['monthlyInterestCents']??null
    ];
    foreach($after as $scope=>$records)foreach($records as $id=>$record){
        $oldLoans=$before[$scope][$id]['profile']['loans']??[];$previous=[];$legacyTermIds=[];
        foreach($oldLoans as $oldLoan){
            $previous[$oldLoan['id']]=$oldLoan;
            if(!isset($oldLoan['kind']))foreach($oldLoan['terms']??[] as $term)$legacyTermIds[$term['id']]=true;
        }
        foreach($record['profile']['loans']??[] as $loan){
            if(isset($previous[$loan['id']])&&$signature($previous[$loan['id']])===$signature($loan))continue;
            // Do not block a conversion of old terms into independent records.
            if(isset($legacyTermIds[$loan['terms'][0]['id']??'']))continue;
            if(nic_model_loan_overpaid($loan))return true;
        }
    }
    return false;
}
function nic_validate_settlement_financing_update(PDO $db,array $next,array $previous,bool $preserveImportedHistory=false): void {
    $after=nic_settlement_financing_records($next);
    if($after===null)nic_fail('Ungültige objektspezifische Finanzierungsdaten.');
    $before=nic_settlement_financing_records($previous)??['objects'=>[],'units'=>[]];
    foreach($after as $scope=>$records){
        if($records!==$before[$scope]){nic_require_settlement_access($db,$scope);nic_require_settlement_access($db,$scope==='objects'?'objectFinancing':'unitFinancing');}
    }
    if(!$preserveImportedHistory&&nic_changed_model_loan_overpaid($after,$before))
        nic_fail('Rechnerische Übertilgung: Tilgung und Sondertilgung überschreiten die finanzierte Summe. Bitte prüfe die Kreditdaten.');
}

function nic_settlement_meter_records(array $payload, string $scope): array {
    $raw=$payload['values']['nic-settlement-draft-v1']??null;
    $draft=is_string($raw)?json_decode($raw,true):null;
    $records=[];
    $objectIds=[];
    foreach(($draft['objects']??[]) as $object) {
        if(is_string($object['id']??null)) $objectIds[$object['id']]=true;
    }
    foreach(($draft[$scope]??[]) as $record) {
        if(!array_key_exists('meters',$record)) continue;
        $id=$record['id']??null;
        $meters=$record['meters'];
        if(!is_string($id)||$id===''||isset($records[$id])||!is_array($meters)||!array_is_list($meters)||
            ($scope==='units'&&(!is_string($record['objectId']??null)||!isset($objectIds[$record['objectId']]))))
            nic_fail('Zähler müssen eindeutig einem gespeicherten Objekt oder einer Einheit zugeordnet sein.');
        $records[$id]=$meters;
    }
    ksort($records);
    return $records;
}

function nic_validate_settlement_meters(array $records,string $scope): void {
    $dateValid=static fn($value)=>is_string($value)&&preg_match('/^([1-9][0-9]{3})-([0-9]{2})-([0-9]{2})$/D',$value,$parts)&&
        checkdate((int)$parts[2],(int)$parts[3],(int)$parts[1]);
    $textValid=static fn($value)=>is_string($value)&&strlen($value)<=800;
    $numberValid=static fn($value)=>is_string($value)&&is_numeric($value)&&is_finite((float)$value)&&(float)$value>=0;
    $standardUnits=['meter-cold-water'=>['m³'],'meter-hot-water'=>['m³'],'meter-allocator'=>['Einheiten'],
        'meter-heat'=>['kWh','MWh'],'meter-gas'=>['m³'],'meter-electric'=>['kWh']];
    $ids=[];
    foreach($records as $meters) {
        $numbers=[];
        foreach($meters as $meter) {
            $id=$meter['id']??null;
            $kind=$meter['kind']??null;
            $number=$meter['number']??null;
            $unit=$meter['unit']??null;
            if(!is_string($id)||!preg_match('/^[a-zA-Z0-9-]{1,64}$/D',$id)||isset($ids[$id])||
                !is_string($kind)||(!isset($standardUnits[$kind])&&$kind!=='meter-other'&&!preg_match('/^custom-[a-f0-9]{32}$/D',$kind))||
                ($scope==='objects'&&$kind==='meter-allocator')||
                !$textValid($unit)||trim($unit)===''||(isset($standardUnits[$kind])&&!in_array($unit,$standardUnits[$kind],true))||
                !$textValid($number)||trim($number)===''||!$textValid($meter['label']??null)||trim($meter['label'])===''||
                !$textValid($meter['location']??null)||trim($meter['location'])===''||
                !is_bool($meter['active']??null)||!$dateValid($meter['installed']??null))
                nic_fail('Ungültige Zählerstammdaten.');
            $normalized=strtolower(preg_replace('/\s+/u',' ',trim($number)));
            if(isset($numbers[$normalized])) nic_fail('Zählernummer ist bereits vorhanden.');
            $numbers[$normalized]=true;
            $ids[$id]=true;
            if(($meter['calibration']??'')!==''&&(!$dateValid($meter['calibration'])||$meter['calibration']<$meter['installed']))
                nic_fail('Ungültiges Eich- oder Austauschdatum.');
            foreach(['note','room','radiator'] as $name)
                if(isset($meter[$name])&&!$textValid($meter[$name])) nic_fail('Ungültige Zählerangabe.');
            if((isset($meter['rated'])&&!is_bool($meter['rated']))||
                (($meter['factor']??'')!==''&&(!$numberValid($meter['factor'])||(float)$meter['factor']<=0)))
                nic_fail('Ungültige Bewertung des Heizkostenverteilers.');
            $readings=$meter['readings']??null;
            if(!is_array($readings)||!array_is_list($readings)) nic_fail('Ungültige Ablesehistorie.');
            $dates=[];
            $readingIds=[];
            foreach($readings as $reading) {
                if(!is_array($reading))nic_fail('Ungültige Ablesung.');
                if(array_key_exists('id',$reading)){
                    $readingId=$reading['id'];
                    if(!is_string($readingId)||!preg_match('/^[a-zA-Z0-9-]{1,64}$/D',$readingId)||isset($readingIds[$readingId]))
                        nic_fail('Ungültige oder doppelte Ablesung-ID.');
                    $readingIds[$readingId]=true;
                }
                $date=$reading['date']??null;
                if(!$dateValid($date)||$date<$meter['installed']||isset($dates[$date])||
                    !$numberValid($reading['value']??null)||!$textValid($reading['note']??null)||
                    !in_array($reading['method']??null,['Vor Ort','Fernablesung','Selbstablesung'],true))
                    nic_fail('Ungültige oder doppelte Ablesung.');
                $dates[$date]=true;
            }
        }
    }
}

// Compare only active object/unit masters, not historical report snapshots.
function nic_retired_master_fields(array $payload): array {
    $raw=$payload['values']['nic-settlement-draft-v1']??null;
    $draft=is_string($raw)?json_decode($raw,true):null;
    $out=[];
    foreach(['objects','units'] as $scope){
        foreach(($draft[$scope]??[]) as $entity){
            if(!is_array($entity))continue;
            $legacy=array_intersect_key($entity,array_flip(['heating','heatingPeriods','wealthBasis']));
            if(!$legacy)continue;
            $id=$entity['id']??null;
            if(!is_string($id)||$id===''||isset($out[$scope][$id]))throw new InvalidArgumentException('Ungültige Stammdatenkennung');
            $out[$scope][$id]=$legacy;
        }
    }
    return $out;
}
function nic_retired_master_fields_unchanged(array $next,array $previous): bool {
    try{$retained=nic_retired_master_fields($next);}
    catch(InvalidArgumentException $e){return false;}
    if(!$retained)return true;
    try{$before=nic_retired_master_fields($previous);}
    catch(InvalidArgumentException $e){return false;}
    foreach($retained as $scope=>$entities)
        foreach($entities as $id=>$fields)
            foreach($fields as $key=>$value)
                if(!array_key_exists($key,$before[$scope][$id]??[])||$before[$scope][$id][$key]!==$value)return false;
    return true;
}
function nic_validate_settlement_meter_update(PDO $db,array $next,array $previous): void {
    foreach(['objects'=>'objectHeating','units'=>'unitHeating'] as $scope=>$feature){
        $masters=static function(array $payload)use($scope):array{
            $raw=$payload['values']['nic-settlement-draft-v1']??null;$draft=is_string($raw)?json_decode($raw,true):null;$out=[];
            foreach(($draft[$scope]??[]) as $r)if(isset($r['heatingMaster'])){
                $m=$r['heatingMaster'];$id=$r['id']??null;
                if(!is_string($id)||!is_array($m)||array_diff(array_keys($m),['supply','energy','technology','water','note','waterDetail']))nic_fail('Ungültige Heizungsstammdaten.');
                foreach(['supply','energy','technology','water','note'] as $k)if(!is_string($m[$k]??null)||mb_strlen($m[$k])>200)nic_fail('Ungültige Heizungsstammdaten.');
                if(isset($m['waterDetail'])&&(!is_string($m['waterDetail'])||mb_strlen($m['waterDetail'])>200))nic_fail('Ungültige Warmwassertechnik.');
                $out[$id]=$m;
            }ksort($out);return $out;
        };
        if($masters($next)!==$masters($previous)){nic_require_settlement_access($db,$scope);nic_require_settlement_access($db,$feature);}
    }
    // The automatic heating editor and property-acquisition editor are retired.
    // Only removal of historic active-master fields is allowed. Old archived
    // statements/backup snapshots are not modified; retained data has no active
    // calculation path. Never parse extinct structures or allow new values.
    if(!nic_retired_master_fields_unchanged($next,$previous))
        nic_fail('Veraltete Stammdatenfelder können nur entfernt, nicht neu angelegt oder geändert werden.',403);
    foreach(['objects','units'] as $scope) {
        $records=nic_settlement_meter_records($next,$scope);
        if($records===nic_settlement_meter_records($previous,$scope)) continue;
        nic_require_settlement_access($db,$scope==='objects'?'objectMeters':'unitMeters');
        nic_require_settlement_access($db,$scope);
        nic_validate_settlement_meters($records,$scope);
    }
}

function nic_contact_migration_json(mixed $value, string $where): mixed {
    if(!is_string($value))throw new InvalidArgumentException($where.': JSON-Text erwartet.');
    try{return json_decode($value,false,64,JSON_THROW_ON_ERROR);}
    catch(JsonException){throw new InvalidArgumentException($where.': Ungültiges JSON.');}
}
function nic_contact_migration_list(mixed $value, string $where): array {
    if(!is_array($value)||!array_is_list($value))throw new InvalidArgumentException($where.': Liste erwartet.');
    return $value;
}
function nic_valid_contact_id(mixed $id): bool {
    return is_string($id)&&preg_match('/^[a-zA-Z0-9_-]{1,64}$/D',$id)===1&&!ctype_digit($id)&&
        !in_array($id,['__proto__','constructor','prototype'],true);
}
function nic_contact_migration_id(): string {
    $id=random_bytes(16);
    $id[6]=chr((ord($id[6])&15)|64);
    $id[8]=chr((ord($id[8])&63)|128);
    $hex=bin2hex($id);
    return substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20);
}
function nic_contact_migration_directory(stdClass $draft,array $knownPositions,array &$allocated,string $where): array {
    $directory=[];$positions=[];
    foreach(nic_contact_migration_list($draft->contacts??[],$where.'.contacts') as $position=>$entry){
        if($entry===null)continue;
        $fields=is_array($entry)?$entry:($entry->fields??null);
        if(!is_array($fields)||!in_array($fields[0]??null,['Mieter/in','Vermieter/in','Verwalter/in','Mitbewohner','Untermieter'],true))
            throw new InvalidArgumentException($where.': Ungültiger Kontaktdatensatz.');
        $known=$knownPositions[$position]??null;
        $id=is_object($entry)?($entry->id??null):null;
        if($id===null)$id=$known??nic_contact_migration_id();
        if(!nic_valid_contact_id($id)||isset($directory[$id])||
            ($known!==null&&$id!==$known)||($known===null&&isset($allocated[$id])))
            throw new InvalidArgumentException($where.': Ungültige, doppelte oder widersprüchliche Kontaktkennung.');
        $directory[$id]=$fields;
        $positions[$position]=$id;
        $allocated[$id]=true;
    }
    return [$directory,$positions];
}
function nic_contact_migration_resolve(array $contacts,mixed $value,?string $role,string $where,bool $required=false): mixed {
    if($value===null||$value===''){
        if($required)throw new InvalidArgumentException($where.': Kontaktverweis fehlt.');
        return $value;
    }
    if(!is_string($value)&&(!is_int($value)||$value<0))
        throw new InvalidArgumentException($where.': Ungültiger Kontaktverweis.');
    [$directory,$positions]=$contacts;
    $key=(string)$value;
    $id=$positions[$key]??$key;
    if(!isset($directory[$id]))throw new InvalidArgumentException($where.': Verwaister Kontaktverweis.');
    if($role!==null&&$directory[$id][0]!==$role)throw new InvalidArgumentException($where.': Kontaktrolle widerspricht der Zuordnung.');
    return $id;
}
function nic_contact_migration_fields(mixed $fields,array $contacts,string $where): void {
    if($fields===null)return;
    if(!$fields instanceof stdClass)throw new InvalidArgumentException($where.': Felder erwartet.');
    foreach([
        'tenantContact'=>'Mieter/in','billingUnitTenant'=>'Mieter/in','objectLandlord'=>'Vermieter/in',
        'billingLandlord'=>'Vermieter/in','billingObjectLandlord'=>'Vermieter/in',
        'objectManager'=>'Verwalter/in','billingObjectManager'=>'Verwalter/in',
    ] as $key=>$role){
        if(property_exists($fields,$key))$fields->$key=nic_contact_migration_resolve($contacts,$fields->$key,$role,$where.'.'.$key);
    }
}
function nic_contact_migration_tenancy(string $lease,string $unit,string $tenant): string {
    return json_encode([$lease,$unit,$tenant],JSON_THROW_ON_ERROR);
}
// The initial condition remains on the original resident; amendments have
// immutable IDs and apply until the next amendment or the effective lease end.
function nic_short_term_history_valid(mixed $short,string $start,string $end,callable $date): bool {
    $values=static function(mixed $value,array $keys): bool {
        return $value instanceof stdClass&&is_int($value->amountCents??null)&&
            $value->amountCents>=0&&$value->amountCents<=999999999999&&
            in_array($value->basis??null,['total','monthly'],true)&&is_bool($value->includeSurplus??null)&&
            (!property_exists($value,'deductAncillary')||is_bool($value->deductAncillary))&&
            !array_diff(array_keys((array)$value),$keys);
    };
    $base=['amountCents','basis','includeSurplus','deductAncillary'];
    if(!$values($short,[...$base,'terms']))return false;
    $terms=property_exists($short,'terms')?$short->terms:[];
    if(!is_array($terms)||!array_is_list($terms)||count($terms)>240)return false;
    $byDate=[$start=>$short];$ids=[];
    foreach($terms as $term){
        if(!$values($term,[...$base,'id','validFrom'])||!nic_canonical_record_id($term->id??null)||
           isset($ids[$term->id])||!$date($term->validFrom??null)||$term->validFrom<=$start||
           ($end!==''&&$term->validFrom>$end)||isset($byDate[$term->validFrom]))return false;
        $ids[$term->id]=true;$byDate[$term->validFrom]=$term;
    }
    ksort($byDate,SORT_STRING);$dates=array_keys($byDate);
    foreach($dates as $i=>$from){
        if($byDate[$from]->basis!=='total')continue;
        $utc=new DateTimeZone('UTC');
        $to=isset($dates[$i+1])?(new DateTimeImmutable($dates[$i+1],$utc))->modify('-1 day')->format('Y-m-d'):$end;
        // An open total remains pending, as in previous versions; no
        // unsupported amount is attributed until its duration is known.
        if($to!==''&&(new DateTimeImmutable($from,$utc))->diff(new DateTimeImmutable($to,$utc))->days>3660)return false;
    }
    return true;
}
function nic_contact_migration_master(array $objects,array $units,array $leases,array $contacts,array &$tenancies,string $where): void {
    foreach($objects as $object){
        if(!$object instanceof stdClass)throw new InvalidArgumentException($where.': Ungültiges Objekt.');
        nic_contact_migration_fields($object->fields??null,$contacts,$where.'.objects');
    }
    foreach($units as $unit){
        if(!$unit instanceof stdClass)throw new InvalidArgumentException($where.': Ungültige Einheit.');
        if(property_exists($unit,'tenant'))$unit->tenant=nic_contact_migration_resolve($contacts,$unit->tenant,'Mieter/in',$where.'.units');
    }
    $ids=[];
    foreach($leases as $lease){
        if(!$lease instanceof stdClass||!is_string($lease->id??null)||$lease->id===''||
            !is_string($lease->unitId??null)||$lease->unitId===''||isset($ids[$lease->id]))
            throw new InvalidArgumentException($where.': Ungültiges oder doppeltes Mietverhältnis.');
        $ids[$lease->id]=true;
        $lease->tenantId=nic_contact_migration_resolve($contacts,$lease->tenantId??null,'Mieter/in',$where.'.leases',true);
        $residentIds=[];
        $residentIntervals=[];
        $date=static function(mixed $value): bool {
            return is_string($value)&&preg_match('/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/D',$value,$parts)
                &&checkdate((int)$parts[2],(int)$parts[3],(int)$parts[1]);
        };
        foreach(nic_contact_migration_list($lease->residents??[],$where.'.leases.residents') as $resident){
            if(!$resident instanceof stdClass||!is_string($resident->id??null)||$resident->id===''||
                isset($residentIds[$resident->id])||!in_array($resident->role??null,['Mitmieter','Mitbewohner','Untermieter'],true))
                throw new InvalidArgumentException('Ungültige Bewohnerzuordnung.');
            $residentIds[$resident->id]=true;
            $resident->contactId=nic_contact_migration_resolve($contacts,$resident->contactId??null,null,$where.'.leases.residents',true);
            $start=$resident->start??null;
            $end=$resident->end??null;
            $leaseStart=$lease->start??null;
            $leaseEnd=$lease->end??'';
            if($resident->contactId===$lease->tenantId||!$date($leaseStart)||($leaseEnd!==''&&!$date($leaseEnd))||
                ($start!==''&&(!$date($start)||$start<$leaseStart))||
                ($end!==''&&(!$date($end)||$end<($start?:$leaseStart)))||
                ($leaseEnd!==''&&($start>$leaseEnd||$end>$leaseEnd)))
                throw new InvalidArgumentException('Bewohner oder Ein- und Auszugsdatum prüfen.');
            if(property_exists($resident,'shortTerm')){
                $short=$resident->shortTerm;
                $effectiveEnd=isset($short->terms)&&is_array($short->terms)&&$short->terms?($end?:$leaseEnd):$end;
                if($resident->role!=='Untermieter'||!$date($start)||!nic_short_term_history_valid($short,$start,$effectiveEnd,$date))
                    throw new InvalidArgumentException('Kurzzeitvermietung: Bitte Zeitraum, Pauschalmiete und Mietkonditionen prüfen.');
            }
            $start=$start?:$leaseStart;
            $end=$end?:($leaseEnd?:'9999-12-31');
            foreach($residentIntervals[$resident->contactId]??[] as [$from,$to]){
                if($start<=$to&&$from<=$end)throw new InvalidArgumentException('Bewohnerzuordnungen überschneiden sich.');
            }
            $residentIntervals[$resident->contactId][]=[$start,$end];
        }
        $tenancies[nic_contact_migration_tenancy($lease->id,$lease->unitId,$lease->tenantId)]=true;
    }
}
function nic_contact_migration_timing(array $rows,array $contacts,string $where): void {
    foreach($rows as $row){
        if(!is_array($row))throw new InvalidArgumentException($where.': Abrechnungszeile erwartet.');
        $timing=$row[3]??null;
        if(!($timing->externalTarget??false))continue;
        $target=nic_contact_migration_json($timing->externalTarget,$where.'.externalTarget');
        if(!is_array($target)||!in_array(count($target),[4,7],true))
            throw new InvalidArgumentException($where.': Unbekannte zeitliche Zuordnung.');
        if(count($target)===7){
            $target[4]=nic_contact_migration_resolve($contacts,$target[4],'Mieter/in',$where.'.externalTarget',true);
            $timing->externalTarget=json_encode($target,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
        }
    }
}
function nic_contact_migration_draft(stdClass $draft,array $contacts,array &$tenancies,string $where): void {
    nic_contact_migration_fields($draft->fields??null,$contacts,$where.'.fields');
    nic_contact_migration_master(
        nic_contact_migration_list($draft->objects??[],$where.'.objects'),
        nic_contact_migration_list($draft->units??[],$where.'.units'),
        nic_contact_migration_list($draft->leases??[],$where.'.leases'),
        $contacts,$tenancies,$where
    );
    nic_contact_migration_timing(nic_contact_migration_list($draft->rows??[],$where.'.rows'),$contacts,$where.'.rows');
    $draft->contacts=(object)$contacts[0];
    $draft->contactVersion=1;
}
function nic_contact_migration_archive(array $records,array $contacts,array &$tenancies,int $depth=0): void {
    if($depth>32)throw new InvalidArgumentException('Abrechnungshistorie ist zu tief verschachtelt.');
    foreach($records as $record){
        if(!$record instanceof stdClass)throw new InvalidArgumentException('Ungültige archivierte Abrechnung.');
        if(property_exists($record,'tenantId')||($record->leaseId??false))
            $record->tenantId=nic_contact_migration_resolve($contacts,$record->tenantId??null,'Mieter/in','Archiv',!empty($record->leaseId));
        $edit=$record->editData??null;
        if($edit!==null){
            if(!$edit instanceof stdClass)throw new InvalidArgumentException('Ungültige Bearbeitungsdaten im Archiv.');
            nic_contact_migration_fields($edit->fields??null,$contacts,'Archiv.fields');
            nic_contact_migration_timing(nic_contact_migration_list($edit->rows??[],'Archiv.rows'),$contacts,'Archiv.rows');
            $master=$edit->master??null;
            if($master!==null){
                $wasText=is_string($master);
                if($wasText)$master=nic_contact_migration_json($master,'Archiv.master');
                if(!is_array($master)||count($master)!==3)
                    throw new InvalidArgumentException('Stammdatensicherung im Archiv erwartet.');
                [$object,$unit,$leases]=$master;
                $leases=nic_contact_migration_list($leases??[],'Archiv.master.leases');
                nic_contact_migration_master($object===null?[]:[$object],$unit===null?[]:[$unit],$leases,$contacts,$tenancies,'Archiv.master');
                foreach($leases as $lease){
                    if($lease->id===($record->leaseId??null)&&
                        ($lease->tenantId!==$record->tenantId||($record->unitId??$lease->unitId)!==$lease->unitId))
                        throw new InvalidArgumentException('Historische Abrechnung widerspricht ihrem Mietverhältnis.');
                }
                $edit->master=$wasText?json_encode($master,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR):$master;
            }
        }
        if(is_string($record->leaseId??null)&&$record->leaseId!==''&&is_string($record->unitId??null)&&$record->unitId!=='')
            $tenancies[nic_contact_migration_tenancy($record->leaseId,$record->unitId,$record->tenantId)]=true;
        nic_contact_migration_archive(nic_contact_migration_list($record->history??[],'Archiv.history'),$contacts,$tenancies,$depth+1);
    }
}
function nic_prepare_contact_migration(string $payload,array $documents): array {
    $store=nic_contact_migration_json($payload,'Abrechnungsdaten');
    if(!($store instanceof stdClass)||!(($store->values??null) instanceof stdClass))
        throw new InvalidArgumentException('Abrechnungsspeicher erwartet.');
    $values=$store->values;
    $draftKey='nic-settlement-draft-v1';$backupKey=$draftKey.'-backup-v1';$archiveKey='nic-settlement-archive-v1';
    $draft=property_exists($values,$draftKey)?nic_contact_migration_json($values->$draftKey,$draftKey):null;
    $backup=property_exists($values,$backupKey)?nic_contact_migration_json($values->$backupKey,$backupKey):null;
    if(($draft!==null&&!($draft instanceof stdClass))||($backup!==null&&!($backup instanceof stdClass)))
        throw new InvalidArgumentException('Entwurf oder Sicherungsstand ungültig.');
    if(($draft->contactVersion??null)===1&&($backup===null||($backup->contactVersion??null)===1))return [$payload,[]];
    if(isset($draft->contactVersion)||isset($backup->contactVersion))
        throw new InvalidArgumentException('Unbekannte oder gemischte Kontaktversion.');
    $allocated=[];$tenancies=[];
    $contacts=nic_contact_migration_directory($draft??new stdClass(),[],$allocated,$draftKey);
    if($draft!==null){
        nic_contact_migration_draft($draft,$contacts,$tenancies,$draftKey);
        $values->$draftKey=json_encode($draft,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    }
    if($backup!==null){
        $backupContacts=nic_contact_migration_directory($backup,$contacts[1],$allocated,$backupKey);
        $backupTenancies=[];
        nic_contact_migration_draft($backup,$backupContacts,$backupTenancies,$backupKey);
        $values->$backupKey=json_encode($backup,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    }
    if(property_exists($values,$archiveKey)){
        $archive=nic_contact_migration_list(nic_contact_migration_json($values->$archiveKey,$archiveKey),$archiveKey);
        nic_contact_migration_archive($archive,$contacts,$tenancies);
        $values->$archiveKey=json_encode($archive,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    }
    $updates=[];
    foreach($documents as $document){
        $kind=$document['kind'];
        if(!in_array($kind,['contactdocs','attachments'],true))throw new InvalidArgumentException('Ungültiger Dokumentenbereich.');
        $meta=nic_contact_migration_json($document['metadata'],'Dokumentmetadaten');
        if(!$meta instanceof stdClass)throw new InvalidArgumentException('Ungültige Dokumentmetadaten.');
        if($kind==='contactdocs'){
            $meta->contactId=nic_contact_migration_resolve($contacts,$meta->contactId??null,null,'Kontaktdokument',true);
        }else{
            $meta->tenantId=nic_contact_migration_resolve($contacts,$meta->tenantId??null,'Mieter/in','Heizkostenanlage',true);
            if(!is_string($meta->leaseId??null)||!is_string($meta->unitId??null)||
                !isset($tenancies[nic_contact_migration_tenancy($meta->leaseId,$meta->unitId,$meta->tenantId)]))
                throw new InvalidArgumentException('Anlage ohne passendes Mietverhältnis.');
        }
        $updates[]=[$kind,$document['document_key'],json_encode($meta,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)];
    }
    if($draft===null&&$backup===null&&!property_exists($values,$archiveKey)&&!$updates)return [$payload,[]];
    return [json_encode($store,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$updates];
}

function nic_validate_versioned_contact_draft(string $raw): stdClass {
    $draft=nic_contact_migration_json($raw,'Abrechnungsentwurf');
    if(!($draft instanceof stdClass)||!(($draft->contacts??null) instanceof stdClass))
        throw new InvalidArgumentException('Ungültiges Kontaktverzeichnis.');
    $directory=(array)$draft->contacts;
    $externalReferences=[];
    foreach($directory as $id=>$person){
        if(!nic_valid_contact_id($id)||!is_array($person)||
            !in_array($person[0]??null,['Mieter/in','Vermieter/in','Verwalter/in','Mitbewohner','Untermieter'],true))
            throw new InvalidArgumentException('Ungültiger Kontaktdatensatz.');
        $partner=$person[16]??null;
        if($partner!==null){
            if(!($partner instanceof stdClass)||count((array)$partner)!==2)
                throw new InvalidArgumentException('Ungültiger weiterer Vertragspartner.');
            foreach(['firstName','lastName'] as $name){
                $value=$partner->{$name}??null;
                if(!is_string($value)||trim($value)===''||mb_strlen($value,'UTF-8')>200)
                    throw new InvalidArgumentException('Vor- und Nachnamen des weiteren Vertragspartners prüfen.');
            }
        }
        // Positional contact field 15 is optional import evidence, never an identity or authorization key.
        $reference=$person[15]??null;
        if($reference!==null){
            if(!($reference instanceof stdClass)||count((array)$reference)!==2)
                throw new InvalidArgumentException('Externe Kundennummer und Herkunft gemeinsam angeben.');
            $parts=[];
            foreach(['source','number'] as $name){
                $value=$reference->{$name}??null;
                if(!is_string($value)||strlen($value)>800||mb_strlen($value,'UTF-8')>200||preg_match('/[\x00-\x1f\x7f]/',$value))
                    throw new InvalidArgumentException('Ungültige externe Kundennummer oder Herkunft.');
                $canonical=trim(preg_replace('/[\p{Z}\x{0085}\x{FEFF}]+/u',' ',$value)??'');
                if($canonical==='')throw new InvalidArgumentException('Externe Kundennummer und Herkunft gemeinsam angeben.');
                $parts[]=mb_strtolower($canonical,'UTF-8');
            }
            $key=json_encode($parts,JSON_THROW_ON_ERROR);
            if(isset($externalReferences[$key]))throw new InvalidArgumentException('Externe Kundennummer derselben Herkunft ist mehrfach zugeordnet.');
            $externalReferences[$key]=true;
        }
    }
    $tenancies=[];
    nic_contact_migration_draft($draft,[$directory,[]],$tenancies,'Abrechnungsentwurf');
    nic_validate_follow_up_drafts($draft);
    return $draft;
}
function nic_contact_archive_references(array $archive,array $deleted,array $landlordObjects,int $depth=0): bool {
    if($depth>32)throw new InvalidArgumentException('Abrechnungshistorie ist zu tief verschachtelt.');
    $references=static function(mixed $value)use($deleted):bool{
        return is_string($value)&&isset($deleted[$value]);
    };
    $fields=static function(mixed $record)use($references):bool{
        foreach(['tenantContact','billingUnitTenant','objectLandlord','billingLandlord','billingObjectLandlord','objectManager','billingObjectManager'] as $name){
            if($references($record->$name??null))return true;
        }
        return false;
    };
    foreach($archive as $record){
        if(!($record instanceof stdClass))throw new InvalidArgumentException('Ungültige archivierte Abrechnung.');
        if($references($record->tenantId??null)||isset($landlordObjects[(string)($record->objectId??'')]))return true;
        $edit=$record->editData??null;
        if($fields($edit->fields??null))return true;
        $master=$edit->master??null;
        if(is_string($master))$master=nic_contact_migration_json($master,'Archiv.master');
        if($master!==null){
            if(!is_array($master)||count($master)!==3)throw new InvalidArgumentException('Ungültige Stammdatensicherung im Archiv.');
            [$object,$unit,$leases]=$master;
            if($fields($object->fields??null)||$references($unit->tenant??null))return true;
            foreach(nic_contact_migration_list($leases??[],'Archiv.master.leases') as $lease){
                if($references($lease->tenantId??null))return true;
                foreach($lease->residents??[] as $resident){
                    if($references($resident->contactId??null))return true;
                }
            }
        }
        if(!empty($record->history)&&nic_contact_archive_references(
            nic_contact_migration_list($record->history,'Archiv.history'),$deleted,$landlordObjects,$depth+1
        ))return true;
    }
    return false;
}
function nic_settlement_contact_deletions(PDO $db,string $owner,array $previous,array $incoming,stdClass $draft): array {
    $recorded=$previous['deletedContacts']??[];
    if(!is_array($recorded)||!array_is_list($recorded))throw new InvalidArgumentException('Ungültiges Kontakt-Löschregister.');
    $registered=[];
    foreach($recorded as $id){
        if(!nic_valid_contact_id($id))throw new InvalidArgumentException('Ungültiges Kontakt-Löschregister.');
        $registered[$id]=true;
    }
    $current=(array)$draft->contacts;
    foreach($current as $id=>$person)
        if(isset($registered[$id]))throw new InvalidArgumentException('Ein gelöschter Kontakt darf nur mit neuer Kennung angelegt werden.');

    $raw=$previous['values']['nic-settlement-draft-v1']??null;
    $before=is_string($raw)?nic_contact_migration_json($raw,'Abrechnungsentwurf'):null;
    if(($before->contactVersion??null)!==1)return $recorded;
    if(!(($before->contacts??null) instanceof stdClass))throw new InvalidArgumentException('Ungültiges Kontaktverzeichnis.');
    $removed=array_diff_key((array)$before->contacts,$current);
    if(!$removed)return $recorded;

    $landlordObjects=[];
    foreach($before->objects??[] as $object){
        if(isset($removed[$object->fields->objectLandlord??'']))$landlordObjects[(string)$object->id]=true;
    }
    $archives=array_unique([
        $previous['values']['nic-settlement-archive-v1']??'[]',
        $incoming['values']['nic-settlement-archive-v1']??'[]',
    ],SORT_REGULAR);
    foreach($archives as $archive){
        if(nic_contact_archive_references(
            nic_contact_migration_list(nic_contact_migration_json($archive,'Archiv'),'Archiv'),$removed,$landlordObjects
        ))throw new InvalidArgumentException('Kontakt kann wegen einer gespeicherten Abrechnung nicht gelöscht werden.');
    }

    $documents=nic_query($db,"SELECT kind,document_key,metadata FROM nic_user_documents WHERE user_id=? AND kind IN ('contactdocs','attachments')",[$owner])->fetchAll(PDO::FETCH_ASSOC);
    $removedDocuments=[];
    foreach($documents as $document){
        $kind=$document['kind'];
        $meta=nic_contact_migration_json($document['metadata'],'Dokumentmetadaten');
        $id=$kind==='contactdocs'?($meta->contactId??null):($meta->tenantId??null);
        if(is_string($id)&&isset($removed[$id])){
            $key=$document['document_key'];
            if(nic_delete_owned_document($db,$owner,$kind,$key))$removedDocuments[]=[$kind,$key];
        }
    }
    nic_document_tombstones_extend($db,$owner,$removedDocuments);
    return array_keys($registered+$removed);
}

// The parked drafts live inside the existing revisioned, owner-scoped draft state.
// IDs enter the normal deletion registry; no extra document or database namespace.
function nic_validate_follow_up_drafts(stdClass $draft): void {
    if(!property_exists($draft,'followUpDrafts')&&!property_exists($draft,'activeFollowUpId'))return;
    $items=$draft->followUpDrafts??null;$active=$draft->activeFollowUpId??'';
    if(!is_array($items)||!array_is_list($items)||count($items)>500||!is_string($active))
        throw new InvalidArgumentException('Ungültige Folgejahresentwürfe.');
    $units=[];$objects=[];$leases=[];
    foreach($draft->objects??[] as $object)$objects[$object->id]=$object;
    foreach($draft->units??[] as $unit)$units[$unit->id]=$unit;
    foreach($draft->leases??[] as $lease)$leases[$lease->id]=$lease;
    $ids=[];$keys=[];
    $date=static function(mixed $value):bool{
        return is_string($value)&&preg_match('/^([1-9][0-9]{3})-([0-9]{2})-([0-9]{2})$/D',$value,$m)===1&&checkdate((int)$m[2],(int)$m[3],(int)$m[1]);
    };
    $strings=static fn(mixed $value):bool=>$value instanceof stdClass&&!array_filter((array)$value,static fn($v)=>!is_string($v));
    foreach($items as $item){
        if(!$item instanceof stdClass||!nic_canonical_record_id($item->id??null)||isset($ids[$item->id])||
            !is_string($item->objectId??null)||!isset($objects[$item->objectId])||!is_string($item->unitId??null)||
            !isset($units[$item->unitId])||$units[$item->unitId]->objectId!==$item->objectId||
            !is_string($item->sourceYear??null)||!preg_match('/^[1-9][0-9]{3}$/D',$item->sourceYear)||
            !is_string($item->year??null)||!preg_match('/^[1-9][0-9]{3}$/D',$item->year)||(int)$item->year<=(int)$item->sourceYear||
            !$date($item->periodStart??null)||!$date($item->periodEnd??null)||$item->periodStart>$item->periodEnd||
            !$strings($item->fields??null)||!$strings($item->payments??null)||!(($item->references??null) instanceof stdClass)||
            !is_array($item->rows??null)||!array_is_list($item->rows)||count($item->rows)>1000||
            !is_bool($item->manualTemplatePrepared??null)||
            array_diff(array_keys((array)$item),['id','objectId','unitId','year','sourceYear','periodStart','periodEnd','fields','rows','references','payments','manualTemplatePrepared']))
            throw new InvalidArgumentException('Ungültiger Folgejahresentwurf oder verwaiste Einheit.');
        $ids[$item->id]=true;$key=json_encode([$item->objectId,$item->unitId,$item->year],JSON_THROW_ON_ERROR);
        if(isset($keys[$key]))throw new InvalidArgumentException('Doppelter Folgejahresentwurf.');$keys[$key]=true;
        if(($item->fields->wizardYear??null)!==$item->year)throw new InvalidArgumentException('Abweichendes Jahr im Folgejahresentwurf.');
        nic_contact_migration_fields($item->fields,[(array)$draft->contacts,[]],'Folgejahresentwurf.fields');
        foreach($item->rows as $row){
            if(!is_array($row)||count($row)!==4||!is_string($row[0])||!is_array($row[1])||count($row[1])!==6||
                array_filter($row[1],static fn($v)=>!is_string($v))||!is_array($row[2])||array_filter($row[2],static fn($v)=>!is_string($v))||!($row[3] instanceof stdClass))
                throw new InvalidArgumentException('Ungültige Kostenposition im Folgejahresentwurf.');
        }
        nic_contact_migration_timing($item->rows,[(array)$draft->contacts,[]],'Folgejahresentwurf.rows');
        foreach((array)$item->references as $values)if(!is_array($values)||array_filter($values,static fn($v)=>!is_string($v)))
            throw new InvalidArgumentException('Ungültige Referenz im Folgejahresentwurf.');
        foreach((array)$item->payments as $payment=>$value){
            $parts=json_decode($payment,true);if(!is_array($parts)||count($parts)!==3||!is_string($parts[0])||!isset($leases[$parts[0]])||
                $leases[$parts[0]]->unitId!==$item->unitId||!$date($parts[1])||!$date($parts[2]))
                throw new InvalidArgumentException('Vorauszahlung ohne zugehöriges Mietverhältnis im Folgejahresentwurf.');
        }
    }
    if($active!==''&&!isset($ids[$active]))throw new InvalidArgumentException('Aktiver Folgejahresentwurf fehlt.');
}
function nic_master_record_types(): array {
    return ['objects','units','leases','meters','readings','terms','settlements','followUpDrafts'];
}
function nic_canonical_record_id(mixed $id): bool {
    return is_string($id)&&preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/D',$id)===1;
}
function nic_validate_new_record_ids(stdClass $draft,?stdClass $before,array $incoming,array $previous): void {
    $old=$before?nic_master_draft_ids($before):[];
    $current=nic_master_draft_ids($draft);
    $old['contacts']=(array)($before->contacts??new stdClass());
    $current['contacts']=(array)$draft->contacts;
    [$current['settlements']]=nic_archived_settlement_inventory($incoming);
    [$old['settlements']]=nic_archived_settlement_inventory($previous);
    foreach($current as $type=>$ids){
        foreach(array_diff_key($ids,$old[$type]??[]) as $id=>$unused)
            if(!nic_canonical_record_id($id))throw new InvalidArgumentException('Neue Datensatzkennung muss eine UUID sein ('.$type.').');
    }
    // Never introduce new unidentified readings or terms. Existing historical
    // entries without IDs may remain unchanged until explicitly edited.
    $missing=static function(?stdClass $record): array {
        $items=[];
        foreach(['objects','units'] as $scope)foreach($record->$scope??[] as $master)foreach($master->meters??[] as $meter)
            foreach($meter->readings??[] as $reading)if(!isset($reading->id))
                $items[json_encode([$scope,$master->id,$meter->id,$reading],JSON_THROW_ON_ERROR)]=true;
        foreach($record->leases??[] as $lease)foreach($lease->periods??[] as $term)
            if(!isset($term->id))$items[json_encode(['terms',$lease->id,$term],JSON_THROW_ON_ERROR)]=true;
        return $items;
    };
    if(array_diff_key($missing($draft),$missing($before)))throw new InvalidArgumentException('Neue Ablesung oder Mietkondition benötigt eine UUID.');
    $unidentified=static function(array $payload): array {
        $items=[];
        foreach(nic_contact_migration_list(nic_contact_migration_json($payload['values']['nic-settlement-archive-v1']??'[]','Archiv'),'Archiv') as $record)
            if(!isset($record->id))$items[json_encode($record,JSON_THROW_ON_ERROR)]=true;
        return $items;
    };
    if(array_diff_key($unidentified($incoming),$unidentified($previous)))throw new InvalidArgumentException('Neue Abrechnung benötigt eine UUID.');
}
function nic_master_draft_ids(stdClass $draft): array {
    $ids=array_fill_keys(nic_master_record_types(),[]);
    $add=static function(string $type,mixed $id,bool $required=false)use(&$ids):void{
        if($id===null&&!$required)return;
        if(!is_string($id)||$id===''||strlen($id)>512||isset($ids[$type][$id]))
            throw new InvalidArgumentException('Ungültige oder doppelte Stammdatenkennung.');
        $ids[$type][$id]=true;
    };
    foreach(['objects','units'] as $scope){
        foreach(nic_contact_migration_list($draft->$scope??[],'Stammdaten') as $record){
            $add($scope,$record->id??null,true);
            if($scope==='units'&&(!is_string($record->objectId??null)||!isset($ids['objects'][$record->objectId])))
                throw new InvalidArgumentException('Einheit ohne zugehöriges Objekt.');
            foreach(nic_contact_migration_list($record->meters??[],'Zähler') as $meter){
                $add('meters',$meter->id??null,true);
                foreach(nic_contact_migration_list($meter->readings??[],'Zählerstände') as $reading)$add('readings',$reading->id??null);
            }
        }
    }
    foreach(nic_contact_migration_list($draft->leases??[],'Mietverhältnisse') as $lease){
        $add('leases',$lease->id??null,true);
        if(!is_string($lease->unitId??null)||!isset($ids['units'][$lease->unitId]))
            throw new InvalidArgumentException('Mietverhältnis ohne zugehörige Einheit.');
        foreach(nic_contact_migration_list($lease->periods??[],'Mietkonditionen') as $terms)$add('terms',$terms->id??null);
        foreach(nic_contact_migration_list($lease->residents??[],'Bewohnerzuordnungen') as $resident)
            foreach(nic_contact_migration_list($resident->shortTerm->terms??[],'Untermietkonditionen') as $term)
                $add('terms',$term->id??null,true);
    }
    foreach($draft->followUpDrafts??[] as $followUp)$add('followUpDrafts',$followUp->id??null,true);
    return $ids;
}
function nic_archive_uses_removed_master(array $records,array $removed,int $depth=0): bool {
    if($depth>32)throw new InvalidArgumentException('Abrechnungshistorie ist zu tief verschachtelt.');
    foreach($records as $record){
        if(!($record instanceof stdClass))throw new InvalidArgumentException('Ungültige archivierte Abrechnung.');
        if(isset($removed['objects'][$record->objectId??''])||isset($removed['units'][$record->unitId??''])||
            isset($removed['leases'][$record->leaseId??'']))return true;
        $master=$record->editData->master??null;
        if(is_string($master))$master=nic_contact_migration_json($master,'Archiv.master');
        if($master!==null){
            if(!is_array($master)||count($master)!==3)throw new InvalidArgumentException('Ungültige Stammdatensicherung im Archiv.');
            [$object,$unit,$leases]=$master;
            if(isset($removed['objects'][$object->id??''])||isset($removed['units'][$unit->id??'']))return true;
            foreach(nic_contact_migration_list($leases??[],'Archiv.master.leases') as $lease)
                if(isset($removed['leases'][$lease->id??'']))return true;
        }
        if(!empty($record->history)&&nic_archive_uses_removed_master(
            nic_contact_migration_list($record->history,'Archiv.history'),$removed,$depth+1
        ))return true;
    }
    return false;
}
function nic_archived_settlement_inventory(array $payload): array {
    $raw=$payload['values']['nic-settlement-archive-v1']??'[]';
    $rows=nic_contact_migration_list(nic_contact_migration_json($raw,'Archiv'),'Archiv');
    $ids=[];$pdfs=[];
    $collect=static function(array $records,int $depth=0)use(&$collect,&$pdfs):void{
        if($depth>32)throw new InvalidArgumentException('Abrechnungshistorie ist zu tief verschachtelt.');
        foreach($records as $record){
            if(!($record instanceof stdClass))throw new InvalidArgumentException('Ungültige archivierte Abrechnung.');
            if(is_string($record->pdfId??null)&&$record->pdfId!=='')$pdfs[$record->pdfId]=true;
            if(isset($record->history))$collect(nic_contact_migration_list($record->history,'Archiv.history'),$depth+1);
        }
    };
    $collect($rows);
    foreach($rows as $record){
        if(!isset($record->id))continue;
        if(!is_string($record->id)||$record->id===''||strlen($record->id)>512||isset($ids[$record->id]))
            throw new InvalidArgumentException('Ungültige oder doppelte Abrechnungskennung.');
        $ids[$record->id]=true;
    }
    return [$ids,$pdfs];
}

function nic_remove_object_documents(PDO $db,string $owner,array $removed): void {
    if(!$removed)return;
    $documents=nic_query($db,"SELECT document_key,metadata FROM nic_user_documents WHERE user_id=? AND kind='objectdocs'",[$owner])->fetchAll(PDO::FETCH_ASSOC);
    $deleted=[];
    foreach($documents as $document){
        $meta=nic_contact_migration_json($document['metadata'],'Dokumentmetadaten');
        $key=$document['document_key'];
        if(isset($removed[$meta->objectId??''])&&nic_delete_owned_document($db,$owner,'objectdocs',$key))
            $deleted[]=['objectdocs',$key];
    }
    nic_document_tombstones_extend($db,$owner,$deleted);
}

// Match the UI's archived-income protection: positive explicitly included
// conditions and their effective intervals, not a blanket unit archive lock.
function nic_subtenant_archived_income(stdClass $lease,stdClass $resident,array $records): bool {
    if(($resident->role??null)!=='Untermieter'||!isset($resident->shortTerm))return false;
    $short=$resident->shortTerm;
    $terms=[$resident->start??''=>$short];
    foreach($short->terms??[] as $term)$terms[$term->validFrom]=$term;
    ksort($terms,SORT_STRING);$dates=array_keys($terms);$paid=[];
    foreach($dates as $i=>$from){
        $term=$terms[$from];$end=$resident->end??'';
        if(isset($dates[$i+1]))$end=(new DateTimeImmutable($dates[$i+1],new DateTimeZone('UTC')))->modify('-1 day')->format('Y-m-d');
        if(($term->includeSurplus??false)!==true||($term->amountCents??0)<=0||(($term->basis??null)==='total'&&$end===''))continue;
        $paid[]=[$from,$end?:(($lease->end??'')?:'9999-12-31')];
    }
    if(!$paid)return false;
    $date=static fn($v)=>is_string($v)&&preg_match('/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/D',$v,$m)&&checkdate((int)$m[2],(int)$m[3],(int)$m[1]);
    $valid=static fn($a,$b)=>$date($a)&&$date($b)&&$a<=$b;
    $matches=static function(array $rows,int $depth=0)use(&$matches,$lease,$paid,$valid):bool{
        if($depth>32)throw new InvalidArgumentException('Abrechnungshistorie ist zu tief verschachtelt.');
        foreach($rows as $record){
            if(!($record instanceof stdClass))continue;
            if(($record->unitId??null)===$lease->unitId||($record->leaseId??null)===$lease->id){
                $from=$record->periodStart??null;$to=$record->periodEnd??null;
                $wf=$record->editData->fields->wizardFrom??null;$wt=$record->editData->fields->wizardTo??null;
                if(!empty($record->leaseId)&&$valid($from,$to)&&$valid($wf,$wt)&&$wf<=$from&&$to<=$wt){$from=$wf;$to=$wt;}
                if(!$valid($from,$to)&&preg_match('/^[0-9]{4}$/D',(string)($record->year??''))){
                    $from=$record->year.'-01-01';$to=$record->year.'-12-31';
                }
                if(!$valid($from,$to))return true;
                foreach($paid as [$a,$b])if($a<=$to&&$b>=$from)return true;
            }
            if(is_array($record->history??null)&&$matches($record->history,$depth+1))return true;
        }
        return false;
    };
    return $matches($records);
}
function nic_validate_subtenant_removals(?stdClass $before,stdClass $draft,array $previous,array $incoming): void {
    if(($before->contactVersion??null)!==1||($before->modelVersion??null)!==2)return;
    $leases=[];foreach($draft->leases??[] as $lease)$leases[$lease->id]=$lease;
    $archives=null;
    foreach($before->leases??[] as $lease){
        $current=[];foreach($leases[$lease->id]->residents??[] as $resident)$current[$resident->id]=true;
        foreach($lease->residents??[] as $resident){
            if(($resident->role??null)!=='Untermieter'||isset($current[$resident->id]))continue;
            // Do not leave a dangling post-address assignment.
            foreach((array)$draft->contacts as $person)if(($person[17]??null)===$resident->id)
                throw new InvalidArgumentException('Diese Zuordnung wird noch als Postanschrift verwendet.');
            $archives??=array_map(static fn($raw)=>nic_contact_migration_list(nic_contact_migration_json($raw,'Archiv'),'Archiv'),array_unique([
                $previous['values']['nic-settlement-archive-v1']??'[]',$incoming['values']['nic-settlement-archive-v1']??'[]'
            ]));
            foreach($archives as $archive)if(nic_subtenant_archived_income($lease,$resident,$archive))
                throw new InvalidArgumentException('Diese Untervermietung ist in einem abgerechneten Zeitraum für die Statistik berücksichtigt. Die Zuordnung bleibt zum Schutz der Mieteinnahmen erhalten.');
        }
    }
}
function nic_settlement_master_deletions(PDO $db,string $owner,array $previous,array $incoming,stdClass $draft): array {
    $raw=$previous['values']['nic-settlement-draft-v1']??null;
    $before=is_string($raw)?nic_contact_migration_json($raw,'Abrechnungsentwurf'):null;
    nic_validate_subtenant_removals($before,$draft,$previous,$incoming);
    $old=($before->contactVersion??null)===1&&($before->modelVersion??null)===2?nic_master_draft_ids($before):[];
    $current=nic_master_draft_ids($draft);
    $oldPdfs=[];$currentPdfs=[];
    if(($previous['values']['nic-settlement-archive-v1']??null)!==($incoming['values']['nic-settlement-archive-v1']??null)){
        [$old['settlements'],$oldPdfs]=($before->contactVersion??null)===1?nic_archived_settlement_inventory($previous):[[],[]];
        [$current['settlements'],$currentPdfs]=nic_archived_settlement_inventory($incoming);
    }
    $prior=$previous['deletedMasterRecords']??[];
    if(!is_array($prior)||array_diff(array_keys($prior),nic_master_record_types()))
        throw new InvalidArgumentException('Ungültiges Stammdaten-Löschregister.');
    $removed=[];$result=[];
    foreach($current as $type=>$ids){
        $registered=[];
        foreach(nic_contact_migration_list($prior[$type]??[],'Stammdaten-Löschregister') as $id){
            if(!is_string($id)||$id===''||strlen($id)>512)
                throw new InvalidArgumentException('Ungültige Kennung im Stammdaten-Löschregister.');
            $registered[$id]=true;
        }
        if(array_intersect_key($ids,$registered))
            throw new InvalidArgumentException('Ein gelöschter Stammdatensatz darf nur mit neuer Kennung angelegt werden.');
        $removed[$type]=array_diff_key($old[$type]??[],$ids);
        $all=$registered+$removed[$type];
        if($all)$result[$type]=array_map('strval',array_keys($all));
    }
    if($removed['objects']||$removed['units']||$removed['leases']){
        foreach(array_unique([
            $previous['values']['nic-settlement-archive-v1']??'[]',
            $incoming['values']['nic-settlement-archive-v1']??'[]',
        ],SORT_REGULAR) as $archive){
            if(nic_archive_uses_removed_master(nic_contact_migration_list(nic_contact_migration_json($archive,'Archiv'),'Archiv'),$removed))
                throw new InvalidArgumentException('Stammdaten können wegen einer gespeicherten Abrechnung nicht gelöscht werden.');
        }
    }
    $removedDocuments=[];
    nic_remove_object_documents($db,$owner,$removed['objects']);
    if($removed['leases']){
        $documents=nic_query($db,"SELECT document_key,metadata FROM nic_user_documents WHERE user_id=? AND kind='attachments'",[$owner])->fetchAll(PDO::FETCH_ASSOC);
        foreach($documents as $document){
            $meta=nic_contact_migration_json($document['metadata'],'Dokumentmetadaten');
            $key=$document['document_key'];
            if(isset($removed['leases'][$meta->leaseId??''])&&nic_delete_owned_document($db,$owner,'attachments',$key))
                $removedDocuments[]=['attachments',$key];
        }
    }
    foreach(array_keys(array_diff_key($oldPdfs,$currentPdfs)) as $key){
        if(nic_delete_owned_document($db,$owner,'pdfs',(string)$key))$removedDocuments[]=['pdfs',(string)$key];
    }
    nic_document_tombstones_extend($db,$owner,$removedDocuments);
    return $result;
}

function nic_migrate_contact_state(PDO $db,array $config,string $owner,int $revision,bool $apply): array {
    nic_user_data_table($db);
    nic_user_documents_table($db);
    $db->beginTransaction();
    try{
        $active=nic_query($db,"SELECT id FROM nic_users WHERE id=? AND status='active' AND verified_at IS NOT NULL FOR UPDATE",[$owner])->fetchColumn();
        if(!$active)throw new RuntimeException('Konto nicht verfügbar.');
        nic_assert_locked_owner($db,$config,$owner);
        $stored=nic_query($db,"SELECT payload,revision FROM nic_user_data WHERE user_id=? AND namespace='settlement-state' FOR UPDATE",[$owner])->fetch(PDO::FETCH_ASSOC);
        $current=$stored?(int)$stored['revision']:0;
        if($current!==$revision)throw new RuntimeException('Abrechnungsdaten wurden inzwischen geändert. Bitte neu laden.');
        $documents=nic_query($db,"SELECT kind,document_key,metadata FROM nic_user_documents WHERE user_id=? AND kind IN ('contactdocs','attachments') ORDER BY kind,document_key",[$owner])->fetchAll(PDO::FETCH_ASSOC);
        if(!$stored&&$documents)throw new InvalidArgumentException('Kontaktdokumente ohne Abrechnungsdatenbereich.');
        [$payload,$updates]=$stored?nic_prepare_contact_migration($stored['payload'],$documents):['',[]];
        $changed=$stored&&($payload!==$stored['payload']||$updates);
        if($changed){
            $requestOverhead=strlen('{"payload":,"revision":}')+strlen((string)($current+1));
            if(strlen($payload)+$requestOverhead>4000000)
                throw new InvalidArgumentException('Der konvertierte Datenstand überschreitet die Größe für reguläre Speicheranfragen.');
        }
        if($changed&&$apply){
            foreach($updates as [$kind,$key,$meta]){
                nic_query($db,'UPDATE nic_user_documents SET metadata=?,updated_at=GREATEST(UTC_TIMESTAMP(),DATE_ADD(updated_at, INTERVAL 1 SECOND)) WHERE user_id=? AND kind=? AND document_key=?',
                    [$meta,$owner,$kind,$key]);
            }
            $current++;
            nic_query($db,"UPDATE nic_user_data SET payload=?,revision=?,updated_at=? WHERE user_id=? AND namespace='settlement-state'",
                [$payload,$current,nic_now(),$owner]);
        }
        $db->commit();
        return ['ok'=>true,'changeRequired'=>(bool)$changed,'applied'=>(bool)($changed&&$apply),'revision'=>$current];
    }catch(Throwable $error){
        if($db->inTransaction())$db->rollBack();
        throw $error;
    }
}

function nic_user_data_table(PDO $db): void { nic_ensure_table($db,'nic_user_data'); }
function nic_user_documents_table(PDO $db): void { nic_ensure_table($db,'nic_user_documents'); }
// Account scoping and lifecycle come from nic_user_data. No file names, contents
// or timestamps are stored per deletion. "current" is a logo pointer, not a document ID.
const NIC_DOCUMENT_DELETIONS='settlement-document-deletions';
function nic_document_object_id_valid(mixed $id): bool {
    return is_string($id)&&$id!==''&&strlen($id)<=800&&preg_match('/[\x00-\x1f\x7f]/',$id)===0;
}
function nic_document_key_valid(mixed $key): bool {
    return is_string($key)&&preg_match('/^[a-zA-Z0-9_-]{1,64}$/D',$key)===1;
}
function nic_document_tombstones_parse(string $raw): array {
    $payload=json_decode($raw,true,16,JSON_THROW_ON_ERROR);
    if(!is_array($payload)||array_diff(array_keys($payload),['logos','attachments','pdfs','contactdocs','objectdocs']))
        throw new InvalidArgumentException('Ungültiges Dokument-Löschregister.');
    $sets=[];
    foreach($payload as $kind=>$ids){
        if(!is_array($ids)||!array_is_list($ids))throw new InvalidArgumentException('Ungültiges Dokument-Löschregister.');
        foreach($ids as $key){
            if(!nic_document_key_valid($key)||($kind==='logos'&&$key==='current'))
                throw new InvalidArgumentException('Ungültige Kennung im Dokument-Löschregister.');
            $sets[$kind][$key]=true;
        }
    }
    return $sets;
}
function nic_document_tombstones(PDO $db,string $owner): array {
    $raw=nic_query($db,'SELECT payload FROM nic_user_data WHERE user_id=? AND namespace=?',[$owner,NIC_DOCUMENT_DELETIONS])->fetchColumn();
    return $raw===false?[]:nic_document_tombstones_parse($raw);
}
function nic_document_tombstones_extend(PDO $db,string $owner,array $removed): void {
    if(!$removed)return;
    if(!$db->inTransaction())throw new LogicException('Document deletions require a locked owner transaction.');
    $sets=nic_document_tombstones($db,$owner);
    foreach($removed as [$kind,$key]){
        if(!nic_document_key_valid($key))throw new InvalidArgumentException('Ungültige Dokumentkennung bei der Löschung.');
        if($kind!=='logos'||$key!=='current')$sets[$kind][$key]=true;
    }
    if(!$sets)return;
    $payload=json_encode(array_map(static fn($ids)=>array_map('strval',array_keys($ids)),$sets),JSON_THROW_ON_ERROR);
    nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,1,?)
        ON DUPLICATE KEY UPDATE payload=VALUES(payload),revision=revision+1,updated_at=VALUES(updated_at)',
        [$owner,NIC_DOCUMENT_DELETIONS,$payload,nic_now()]);
}
function nic_delete_owned_document(PDO $db,string $owner,string $kind,string $key): bool {
    return nic_query($db,'DELETE FROM nic_user_documents WHERE user_id=? AND kind=? AND document_key=?',
        [$owner,$kind,$key])->rowCount()===1;
}
function nic_document_archive_guard(array $state,array $tombstones): void {
    if(empty($tombstones['pdfs']))return;
    [, $references]=nic_archived_settlement_inventory($state);
    if(array_intersect_key($references,$tombstones['pdfs']))
        throw new InvalidArgumentException('Ein gelöschtes Original-PDF darf nicht wieder mit dieser Kennung gespeichert werden.');
}
function nic_write_private_documents(PDO $db,string $owner,array $operations,?string $fixedKind,?array $initialContactState=null): void {
    if(!$db->inTransaction())throw new LogicException('Document writes require a locked owner transaction.');
    $loadedContactState=$initialContactState!==null;$contactState=$initialContactState;
    $tombstones=nic_document_tombstones($db,$owner);
    $removed=[];$archivedPdfs=null;
    foreach($operations as $op){
                $kind=$fixedKind??($op['kind']??null);
                if(!in_array($kind,['logos','attachments','pdfs','contactdocs','objectdocs'],true))throw new InvalidArgumentException('Ungültiger Dokumentenbereich.');
                if(!is_array($op)||!nic_document_key_valid($op['key']??null)||!in_array($op['action']??null,['put','add','delete'],true))throw new InvalidArgumentException('Ungültiger Dokumentenvorgang.');
                $key=$op['key'];
                if($op['action']==='delete'){
                    if($kind==='logos'&&$key!=='current')
                        throw new InvalidArgumentException('Gespeicherte Anschreiben können dieses Logo weiterhin verwenden.');
                    if($kind==='pdfs'){
                        if($archivedPdfs===null){
                            $raw=nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$owner])->fetchColumn();
                            [, $archivedPdfs]=nic_archived_settlement_inventory($raw===false?[]:json_decode($raw,true,64,JSON_THROW_ON_ERROR));
                        }
                        if(isset($archivedPdfs[$key]))throw new InvalidArgumentException('Dieses Original-PDF gehört zu einer gespeicherten Abrechnung oder ihrer Historie.');
                    }
                    if(nic_delete_owned_document($db,$owner,$kind,$key)&&($kind!=='logos'||$key!=='current')){
                        $tombstones[$kind][$key]=true;
                        $removed[]=[$kind,$key];
                    }
                    continue;
                }
                if(isset($tombstones[$kind][$key]))
                    throw new InvalidArgumentException('Ein gelöschtes Dokument darf nur mit neuer Kennung angelegt werden.');
                // Existing historical file keys remain readable and restorable;
                // every newly created file uses a UUID. "current" is only a logo pointer.
                $existingMeta=nic_query($db,'SELECT metadata FROM nic_user_documents WHERE user_id=? AND kind=? AND document_key=?',
                    [$owner,$kind,$key])->fetchColumn();
                if($existingMeta===false&&!($kind==='logos'&&$key==='current')&&!nic_canonical_record_id($key))
                    throw new InvalidArgumentException('Neue Dokumente benötigen eine eindeutige UUID.');
                if($existingMeta!==false&&in_array($kind,['contactdocs','objectdocs','attachments'],true)){
                    $oldMeta=json_decode($existingMeta,true,64,JSON_THROW_ON_ERROR);
                    $links=$kind==='contactdocs'?['contactId']:($kind==='objectdocs'?['objectId']:['tenantId','leaseId','unitId']);
                    foreach($links as $link)if(($oldMeta[$link]??null)!==($op['value'][$link]??null))
                        throw new InvalidArgumentException('Eine bestehende Dokumentzuordnung darf nicht verändert werden.');
                }
                if(in_array($kind,['contactdocs','objectdocs','attachments'],true)&&!$loadedContactState){
                    $raw=nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$owner])->fetchColumn();
                    $payload=is_string($raw)?json_decode($raw,true):null;
                    $draft=$payload['values']['nic-settlement-draft-v1']??null;
                    $contactState=is_string($draft)?json_decode($draft,true):null;
                    $loadedContactState=true;
                }
                $value=$op['value']??null;
                if($existingMeta===false&&!($kind==='logos'&&$key==='current')&&(!is_array($value)||($value['id']??null)!==$key))
                    throw new InvalidArgumentException('Dokumentkennung stimmt nicht mit der gespeicherten Kennung überein.');
                $versionedContacts=($contactState['contactVersion']??null)===1;
                if($kind==='attachments'&&($versionedContacts||$initialContactState!==null)){
                    $tenantId=$value['tenantId']??null;
                    $valid=is_string($tenantId)&&($contactState['contacts'][$tenantId][0]??null)==='Mieter/in';
                    if($valid){
                        $valid=false;
                        foreach($contactState['leases']??[] as $lease){
                            if(($lease['id']??null)===($value['leaseId']??null)&&($lease['unitId']??null)===($value['unitId']??null)&&
                                ($lease['tenantId']??null)===$tenantId){$valid=true;break;}
                        }
                    }
                    if(!$valid)throw new InvalidArgumentException('Anlage ohne passendes Mietverhältnis.');
                }
                $field=$op['field']??null;$mime=$op['mime']??null;$binary=null;
                if($field!==null){
                    if(!in_array($field,['blob','pdf'],true)||!is_string($mime)||strlen($mime)>80||!is_string($op['binary']??null))throw new InvalidArgumentException('Ungültige Datei.');
                    $binary=base64_decode($op['binary'],true);
                    if($binary===false||strlen($binary)>12000000||strlen($binary)===0)throw new InvalidArgumentException('Ungültige Dateigröße.');
                    if(!in_array($kind,['logos','contactdocs','objectdocs'],true)&&($field!=='pdf'||$mime!=='application/pdf'||!str_starts_with($binary,'%PDF-')))throw new InvalidArgumentException('PDF erforderlich.');
                    if(in_array($kind,['contactdocs','objectdocs'],true)){
                        $contactId=$value['contactId']??null;
                        $validContact=is_string($contactId)&&($versionedContacts
                            ?isset($contactState['contacts'][$contactId])
                            :preg_match('/^[0-9]+$/D',$contactId)===1);
                        if($kind==='objectdocs'){
                            $validContact=false;
                            $objectId=$value['objectId']??null;
                            if(nic_document_object_id_valid($objectId)){
                                foreach($contactState['objects']??[] as $object){
                                    if(($object['id']??null)===$objectId){$validContact=true;break;}
                                }
                            }
                        }
                        $types=['pdf'=>'application/pdf','doc'=>'application/msword','docx'=>'application/vnd.openxmlformats-officedocument.wordprocessingml.document','xls'=>'application/vnd.ms-excel','xlsx'=>'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','txt'=>'text/plain'];
                        $name=is_array($value)?($value['name']??null):null;
                        $ext=is_string($name)?strtolower(pathinfo($name,PATHINFO_EXTENSION)):'';
                        if($field!=='blob'||!is_string($name)||strlen($name)>255||!isset($types[$ext])||$mime!==$types[$ext]||!$validContact||($value['id']??null)!==$key)throw new InvalidArgumentException('Ungültiges Kontaktdokument.');
                        if($ext==='pdf'&&!str_starts_with($binary,'%PDF-'))throw new InvalidArgumentException('Ungültige PDF-Datei.');
                        if(in_array($ext,['doc','xls'],true)&&!str_starts_with($binary,hex2bin('d0cf11e0a1b11ae1')))throw new InvalidArgumentException('Ungültige Office-Datei.');
                        if(in_array($ext,['docx','xlsx'],true)&&!str_starts_with($binary,"PK\x03\x04"))throw new InvalidArgumentException('Ungültige Office-Datei.');
                        if($ext==='txt'&&str_contains($binary,chr(0)))throw new InvalidArgumentException('Ungültige Textdatei.');
                    }
                    if($kind==='logos'&&($field!=='blob'||!in_array($mime,['image/png','image/jpeg','image/webp','image/svg+xml'],true)))throw new InvalidArgumentException('Ungültiges Logo.');
                }elseif($kind!=='logos'||$key!=='current'||!nic_document_key_valid($op['value']??null))throw new InvalidArgumentException('Datei fehlt.');
                $meta=json_encode($op['value']??null,JSON_THROW_ON_ERROR);if(strlen($meta)>100000)throw new InvalidArgumentException('Metadaten zu groß.');
                $sql='INSERT INTO nic_user_documents(user_id,kind,document_key,metadata,binary_data,binary_field,mime_type,updated_at) VALUES (?,?,?,?,?,?,?,?)';
                if($op['action']==='put')$sql.=' ON DUPLICATE KEY UPDATE metadata=VALUES(metadata),binary_data=VALUES(binary_data),binary_field=VALUES(binary_field),mime_type=VALUES(mime_type),updated_at=VALUES(updated_at)';
                nic_query($db,$sql,[$owner,$kind,$key,$meta,$binary,$field,$mime,nic_now()]);
            }
    nic_document_tombstones_extend($db,$owner,$removed);
}
function nic_totp_table(PDO $db): void { nic_ensure_table($db,'nic_totp'); }
function nic_totp_reset_table(PDO $db): void { nic_ensure_table($db,'nic_totp_reset_required'); }
function nic_totp_reset_required(PDO $db,string $owner): bool {
    return nic_query($db,'SELECT user_id FROM nic_totp_reset_required WHERE user_id=?',[$owner])->fetchColumn()!==false;
}
function nic_totp_reset_account(PDO $db,string $owner): void {
    if(!$db->inTransaction())throw new LogicException('Reset requires transaction');
    nic_query($db,'INSERT INTO nic_totp_reset_required(user_id,created_at) VALUES (?,?) ON DUPLICATE KEY UPDATE created_at=VALUES(created_at)',[$owner,nic_now()]);
    nic_query($db,'DELETE FROM nic_totp WHERE user_id=?',[$owner]);
    nic_query($db,'DELETE FROM nic_sessions WHERE user_id=?',[$owner]);
    nic_query($db,'DELETE FROM nic_challenges WHERE user_id=?',[$owner]);
    nic_query($db,'DELETE FROM nic_email_changes WHERE user_id=?',[$owner]);
}
function nic_totp_base32(string $bytes): string {
    $alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';$bits=0;$value=0;$out='';
    foreach(str_split($bytes) as $byte){$value=($value<<8)|ord($byte);$bits+=8;while($bits>=5){$bits-=5;$out.=$alphabet[($value>>$bits)&31];}$value&=(1<<$bits)-1;}
    if($bits)$out.=$alphabet[($value<<(5-$bits))&31];return $out;
}
function nic_totp_code(string $secret,int $step): string {
    $hash=hash_hmac('sha1',pack('N2',intdiv($step,4294967296),$step%4294967296),$secret,true);
    $offset=ord($hash[19])&15;$number=unpack('N',substr($hash,$offset,4))[1]&0x7fffffff;
    return str_pad((string)($number%1000000),6,'0',STR_PAD_LEFT);
}
function nic_totp_step(string $secret,string $code,int $last,int $now): ?int {
    if(!preg_match('/^[0-9]{6}$/D',$code))return null;
    $step=intdiv($now,30);foreach([$step,$step-1,$step+1] as $candidate)if($candidate>$last&&$candidate>=0&&hash_equals(nic_totp_code($secret,$candidate),$code))return $candidate;
    return null;
}
function nic_totp_encrypt(string $secret,array $c): string {
    $iv=random_bytes(12);$tag='';$cipher=openssl_encrypt($secret,'aes-256-gcm',hash_hmac('sha256','totp-encryption-v1',$c['pepper'],true),OPENSSL_RAW_DATA,$iv,$tag);
    if($cipher===false)throw new RuntimeException('TOTP encryption failed');return $iv.$tag.$cipher;
}
function nic_totp_decrypt(string $cipher,array $c): string {
    $secret=openssl_decrypt(substr($cipher,28),'aes-256-gcm',hash_hmac('sha256','totp-encryption-v1',$c['pepper'],true),OPENSSL_RAW_DATA,substr($cipher,0,12),substr($cipher,12,16));
    if($secret===false||strlen($secret)!==20)throw new RuntimeException('TOTP decryption failed');return $secret;
}
function nic_new_recovery_codes(string $owner,array $c): array {
    $codes=[];$hashes=[];
    for($i=0;$i<10;$i++){
        do{$code=strtoupper(bin2hex(random_bytes(8)));}while(in_array($code,$codes,true));
        $codes[]=$code;$hashes[]=nic_hash('totp-recovery|'.$owner.'|'.$code,$c);
    }
    return [$codes,$hashes];
}
function nic_totp_consume(PDO $db,array $c,array $row,string $code): bool {
    $step=nic_totp_step(nic_totp_decrypt($row['secret_cipher'],$c),$code,(int)$row['last_step'],time());
    if($step!==null){nic_query($db,'UPDATE nic_totp SET last_step=? WHERE user_id=?',[$step,$row['user_id']]);return true;}
    $hash=nic_hash('totp-recovery|'.$row['user_id'].'|'.strtoupper(trim($code)),$c);
    $codes=json_decode($row['recovery_hashes'],true,16,JSON_THROW_ON_ERROR);
    foreach($codes as $index=>$stored)if(hash_equals($stored,$hash)){unset($codes[$index]);nic_query($db,'UPDATE nic_totp SET recovery_hashes=? WHERE user_id=?',[json_encode(array_values($codes),JSON_THROW_ON_ERROR),$row['user_id']]);return true;}
    return false;
}
// Require a fresh, unused authenticator code for sensitive actions on 2FA accounts.
function nic_require_fresh_totp(PDO $db,array $c,array $user,mixed $code,bool $mandatory=false): void {
    nic_totp_table($db);
    nic_limit($db,$c,'totp-sensitive',$user['id'],600,10);
    $db->beginTransaction();
    nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$user['id']]);
    nic_assert_locked_owner($db,$c,$user['id']);
    $factor=nic_query($db,'SELECT * FROM nic_totp WHERE user_id=? AND enabled=1 FOR UPDATE',[$user['id']])->fetch(PDO::FETCH_ASSOC);
    if(!$factor){$db->commit();if($mandatory)nic_reply(['error'=>'Für diese Aktion muss die eigene 2FA aktiv sein.','code'=>'totp_required'],403);return;}
    $step=is_string($code)?nic_totp_step(nic_totp_decrypt($factor['secret_cipher'],$c),$code,(int)$factor['last_step'],time()):null;
    if($step===null){$db->rollBack();nic_reply(['error'=>'Bitte einen neuen Authenticator-Code eingeben.','code'=>'fresh_totp_required'],403);}
    nic_query($db,'UPDATE nic_totp SET last_step=? WHERE user_id=?',[$step,$user['id']]);$db->commit();
}

function nic_backup_identifier(string $name): string {
    if(!preg_match('/^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/D',$name))throw new RuntimeException('Invalid identifier');
    return chr(96).$name.chr(96);
}
function nic_backup_json(mixed $v): string {
    return json_encode($v,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
}
function nic_backup_schema(PDO $db): array {
    $classes=['nic_users'=>'data','nic_coupons'=>'data','nic_product_grants'=>'data','nic_product_usage'=>'data','nic_employee_defaults'=>'data','nic_employee_permissions'=>'data','nic_settings'=>'data','nic_audit'=>'data','nic_statistics_daily'=>'data','nic_budget_statistics'=>'data','nic_budget_statistics_windows'=>'temporary','nic_media'=>'data','nic_user_data'=>'data','nic_user_documents'=>'data','nic_totp'=>'security','nic_totp_reset_required'=>'security','nic_sessions'=>'temporary','nic_challenges'=>'temporary','nic_rate_limits'=>'temporary','nic_email_changes'=>'temporary'];
    $out=[];
    foreach(nic_query($db,"SELECT TABLE_NAME,ENGINE,TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME")->fetchAll(PDO::FETCH_ASSOC) as $row){
        $name=$row['TABLE_NAME'];
        if(!isset($classes[$name])||$row['ENGINE']!=='InnoDB')throw new RuntimeException('Unclassified table: '.$name);
        nic_backup_identifier($name);
        $columns=nic_query($db,'SELECT COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,EXTRA,CHARACTER_SET_NAME,COLLATION_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? ORDER BY ORDINAL_POSITION',[$name])->fetchAll(PDO::FETCH_ASSOC);
        $keys=nic_query($db,'SELECT CONSTRAINT_NAME,COLUMN_NAME,ORDINAL_POSITION,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? ORDER BY CONSTRAINT_NAME,ORDINAL_POSITION',[$name])->fetchAll(PDO::FETCH_ASSOC);
        foreach($columns as $col){nic_backup_identifier($col['COLUMN_NAME']);if(str_contains(strtolower($col['EXTRA']),'generated'))throw new RuntimeException('Generated column needs migration');}
        $refs=nic_query($db,'SELECT CONSTRAINT_NAME,UPDATE_RULE,DELETE_RULE FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME=? ORDER BY CONSTRAINT_NAME',[$name])->fetchAll(PDO::FETCH_ASSOC);
        $indexes=nic_query($db,'SELECT INDEX_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME,SUB_PART,INDEX_TYPE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? ORDER BY INDEX_NAME,SEQ_IN_INDEX',[$name])->fetchAll(PDO::FETCH_ASSOC);
        $out[$name]=['class'=>$classes[$name],'collation'=>$row['TABLE_COLLATION'],'columns'=>$columns,'keys'=>$keys,'references'=>$refs,'indexes'=>$indexes];
    }
    if(array_diff_key($classes,$out))throw new RuntimeException('Incomplete schema');
    return $out;
}
function nic_backup_init(PDO $db): void {
    nic_ensure_schema($db);
}
function nic_backup_rows(PDO $db,string $name,array $spec,int &$bytes): array {
    $cols=array_column($spec['columns'],'COLUMN_NAME');$pk=[];
    foreach($spec['keys'] as $key)if($key['CONSTRAINT_NAME']==='PRIMARY')$pk[]=nic_backup_identifier($key['COLUMN_NAME']);
    if(!$pk)throw new RuntimeException('Missing primary key');
    // Provider grants require reauthorization after restore.
    $where=$name==='nic_user_data'?" WHERE namespace<>'settlement-mail-oauth-connection'":'';
    $stmt=nic_query($db,'SELECT '.implode(',',array_map('nic_backup_identifier',$cols)).' FROM '.nic_backup_identifier($name).$where.' ORDER BY '.implode(',',$pk));
    $rows=[];
    while($row=$stmt->fetch(PDO::FETCH_NUM)){
        $row=array_map(static fn($v)=>$v===null?null:base64_encode((string)$v),$row);
        $bytes+=strlen(nic_backup_json($row));
        if($bytes>64000000)throw new RuntimeException('Backup exceeds single-file limit; no partial backup');
        $rows[]=$row;
    }
    return $rows;
}
// Each permanent table has exactly one scoped owner; the audit trail is full-only.
function nic_backup_scope_tables(array $schema,string $scope): array {
    $groups=[
        'users'=>['nic_users','nic_user_data','nic_user_documents','nic_totp','nic_totp_reset_required','nic_employee_permissions','nic_coupons','nic_product_grants','nic_product_usage'],
        'website'=>['nic_settings','nic_media','nic_employee_defaults','nic_statistics_daily','nic_budget_statistics'],
        'audit'=>['nic_audit']
    ];
    $permanent=array_filter($schema,static fn($spec)=>$spec['class']!=='temporary');
    $classified=array_merge(...array_values($groups));
    if(array_diff(array_keys($permanent),$classified)||count($classified)!==count(array_unique($classified))||($scope!=='full'&&array_diff($classified,array_keys($permanent))))
        throw new RuntimeException('Backup scope classification incomplete');
    if($scope==='full')return $permanent;
    if(!in_array($scope,['users','website'],true))throw new InvalidArgumentException('Unbekannter Sicherungsbereich.');
    return array_intersect_key($permanent,array_flip($groups[$scope]));
}
function nic_backup_scope(array $snapshot): string {
    $scope=$snapshot['scope']??'full';
    if(!is_string($scope)||!in_array($scope,['full','users','website'],true))
        throw new InvalidArgumentException('Unbekannter Sicherungsbereich.');
    return $scope;
}
function nic_backup_require_scope(array $snapshot,string $scope): void {
    if(nic_backup_scope($snapshot)!==$scope)throw new InvalidArgumentException('Die Sicherung gehört zu einem anderen Sicherungsbereich.');
}
function nic_backup_combine(array $before,array $selected): array {
    $schema=$before['schema'];
    nic_backup_require_scope($before,'full');
    nic_backup_validate($before,$schema);
    nic_backup_validate($selected,$schema);
    if(nic_backup_scope($selected)==='full')return $selected;
    $after=$before;
    $after['tables']=array_replace($before['tables'],$selected['tables']);
    nic_backup_validate($after,$schema);
    return $after;
}
function nic_backup_snapshot(PDO $db,string $scope='full'): array {
    nic_backup_init($db);$schema=nic_backup_schema($db);$tables=[];$bytes=0;
    $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();
    try{
        foreach(nic_backup_scope_tables($schema,$scope) as $name=>$spec){
            $rows=nic_backup_rows($db,$name,$spec,$bytes);
            $tables[$name]=['rows'=>$rows,'count'=>count($rows),'sha256'=>hash('sha256',nic_backup_json($rows))];
        }
        if(nic_backup_schema($db)!==$schema)throw new RuntimeException('Schema changed');
        $db->commit();
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    return ['format'=>'nic-system-snapshot-v1','createdAt'=>gmdate('c'),'schema'=>$schema,'schemaHash'=>hash('sha256',nic_backup_json($schema)),'tables'=>$tables]+($scope==='full'?[]:['scope'=>$scope]);
}
function nic_backup_key(string $password,string $salt): string {
    if(strlen($password)<16||strlen($password)>512)throw new InvalidArgumentException('Sicherungspassphrase: mindestens 16 Zeichen.');
    return hash_pbkdf2('sha256',$password,$salt,600000,32,true);
}
function nic_backup_pack(array $snapshot,string $password): array {
    $json=nic_backup_json($snapshot);$salt=random_bytes(16);$key=nic_backup_key($password,$salt);
    if(strlen($json)>72000000)throw new RuntimeException('Snapshot exceeds supported size');
    $packed=gzencode($json,6);if($packed===false)throw new RuntimeException('Compression failed');
    $size=1048576;$total=(int)ceil(strlen($packed)/$size);$parts=[];
    $header=['format'=>'nic-system-backup-v2','salt'=>base64_encode($salt),'partsCount'=>$total,'plainBytes'=>strlen($json),'plainHash'=>hash('sha256',$json)];
    $aad=nic_backup_json($header);
    for($n=0;$n<$total;$n++){
        $iv=random_bytes(12);$tag='';
        $cipher=openssl_encrypt(substr($packed,$n*$size,$size),'aes-256-gcm',$key,OPENSSL_RAW_DATA,$iv,$tag,$aad.'|'.$n,16);
        if($cipher===false)throw new RuntimeException('Encryption failed');
        $parts[]=['iv'=>base64_encode($iv),'tag'=>base64_encode($tag),'ciphertext'=>base64_encode($cipher)];
    }
    return $header+['parts'=>$parts];
}
function nic_backup_unpack(array $envelope,string $password): array {
    $header=[];foreach(['format','salt','partsCount','plainBytes','plainHash'] as $name)$header[$name]=$envelope[$name]??null;
    $salt=is_string($header['salt'])?base64_decode($header['salt'],true):false;
    $parts=$envelope['parts']??null;$total=$header['partsCount'];$length=$header['plainBytes'];
    if($salt===false||strlen($salt)!==16||!is_int($total)||$total<1||$total>80||!is_int($length)||$length<1||$length>72000000||!is_string($header['plainHash'])||!preg_match('/^[a-f0-9]{64}$/D',$header['plainHash'])||!is_array($parts)||!array_is_list($parts)||count($parts)!==$total)throw new InvalidArgumentException('Ungültige mehrteilige Sicherung.');
    $key=nic_backup_key($password,$salt);$aad=nic_backup_json($header);$packed='';
    foreach($parts as $n=>$part){
        if(!is_array($part))throw new InvalidArgumentException('Ungültiger Sicherungsteil.');
        $fields=[];
        foreach(['iv','tag','ciphertext'] as $name){
            $v=$part[$name]??null;
            if(!is_string($v)||strlen($v)>1400000||($decoded=base64_decode($v,true))===false)throw new InvalidArgumentException('Ungültiger Sicherungsteil.');
            $fields[$name]=$decoded;
        }
        if(strlen($fields['iv'])!==12||strlen($fields['tag'])!==16||strlen($fields['ciphertext'])>1048576)throw new InvalidArgumentException('Ungültiger Sicherungsteil.');
        $chunk=openssl_decrypt($fields['ciphertext'],'aes-256-gcm',$key,OPENSSL_RAW_DATA,$fields['iv'],$fields['tag'],$aad.'|'.$n);
        if($chunk===false)throw new InvalidArgumentException('Sicherungsteil beschädigt oder Passphrase falsch.');
        $packed.=$chunk;
    }
    $json=@gzdecode($packed,$length+1);
    if($json===false||strlen($json)!==$length||!hash_equals($header['plainHash'],hash('sha256',$json)))throw new InvalidArgumentException('Sicherung unvollständig oder beschädigt.');
    $snapshot=json_decode($json,true,64,JSON_THROW_ON_ERROR);
    if(!is_array($snapshot))throw new InvalidArgumentException('Ungültige Sicherung.');
    return $snapshot;
}
function nic_backup_seal(array $snapshot,string $password): array {
    $salt=random_bytes(16);$iv=random_bytes(12);$tag='';
    $cipher=openssl_encrypt(nic_backup_json($snapshot),'aes-256-gcm',nic_backup_key($password,$salt),OPENSSL_RAW_DATA,$iv,$tag,'nic-system-backup-v1',16);
    if($cipher===false)throw new RuntimeException('Encryption failed');
    return ['format'=>'nic-system-backup-v1','salt'=>base64_encode($salt),'iv'=>base64_encode($iv),'tag'=>base64_encode($tag),'ciphertext'=>base64_encode($cipher)];
}
function nic_backup_open(array $envelope,string $password): array {
    if(($envelope['format']??null)==='nic-system-backup-v2')return nic_backup_unpack($envelope,$password);
    if(($envelope['format']??null)!=='nic-system-backup-v1')throw new InvalidArgumentException('Unbekanntes Sicherungsformat.');
    $parts=[];
    foreach(['salt','iv','tag','ciphertext'] as $key){
        $v=$envelope[$key]??null;
        if(!is_string($v)||strlen($v)>36000000||($decoded=base64_decode($v,true))===false)throw new InvalidArgumentException('Ungültige Sicherung.');
        $parts[$key]=$decoded;
    }
    if(strlen($parts['salt'])!==16||strlen($parts['iv'])!==12||strlen($parts['tag'])!==16)throw new InvalidArgumentException('Ungültige Verschlüsselungsdaten.');
    $plain=openssl_decrypt($parts['ciphertext'],'aes-256-gcm',nic_backup_key($password,$parts['salt']),OPENSSL_RAW_DATA,$parts['iv'],$parts['tag'],'nic-system-backup-v1');
    if($plain===false)throw new InvalidArgumentException('Sicherung beschädigt oder Passphrase falsch.');
    $snapshot=json_decode($plain,true,64,JSON_THROW_ON_ERROR);
    if(!is_array($snapshot))throw new InvalidArgumentException('Ungültige Sicherung.');
    return $snapshot;
}
// Personal backup is deliberately separate from the administrative system backup.
// The signed snapshot is bound to the immutable account ID, not to an email.
const NIC_PERSONAL_BACKUP_LIMIT=24000000;
function nic_personal_backup_writable(string $namespace): bool {
    return in_array($namespace,['settlement-state','account-preferences',NIC_DOCUMENT_DELETIONS],true);
}
function nic_personal_backup_read(PDO $db,string $owner): array {
    $dataBytes=(int)nic_query($db,"SELECT COALESCE(SUM(OCTET_LENGTH(payload)),0) FROM nic_user_data WHERE user_id=? AND namespace<>'settlement-mail-oauth-connection'",[$owner])->fetchColumn();
    $docBytes=(int)nic_query($db,"SELECT COALESCE(SUM(OCTET_LENGTH(metadata)+COALESCE(OCTET_LENGTH(binary_data),0)),0) FROM nic_user_documents WHERE user_id=?",[$owner])->fetchColumn();
    if($dataBytes+$docBytes>16000000)throw new InvalidArgumentException('Dein Datenbestand ist für eine einzelne Sicherungsdatei zu groß. Bitte wende dich an den Support. Es wurde nichts ausgelassen.');
    $data=[];$documents=[];
    foreach(nic_query($db,"SELECT namespace,payload,revision,updated_at FROM nic_user_data WHERE user_id=? AND namespace<>'settlement-mail-oauth-connection' ORDER BY namespace",[$owner]) as $row){
        $data[]=['namespace'=>$row['namespace'],'payload'=>base64_encode($row['payload']),'revision'=>(int)$row['revision'],'updated'=>$row['updated_at']];
    }
    foreach(nic_query($db,'SELECT kind,document_key,metadata,binary_data,binary_field,mime_type,updated_at FROM nic_user_documents WHERE user_id=? ORDER BY kind,document_key',[$owner]) as $row){
        $documents[]=['kind'=>$row['kind'],'key'=>$row['document_key'],'metadata'=>base64_encode($row['metadata']),'binary'=>$row['binary_data']===null?null:base64_encode($row['binary_data']),'field'=>$row['binary_field'],'mime'=>$row['mime_type'],'updated'=>$row['updated_at']];
    }
    return ['data'=>$data,'documents'=>$documents];
}
function nic_personal_backup_snapshot(PDO $db,array $c,string $owner,array $records): array {
    $profile=nic_query($db,'SELECT first_name,last_name,email,created_at,verified_at,role,status FROM nic_users WHERE id=?',[$owner])->fetch(PDO::FETCH_ASSOC);
    $snapshot=['format'=>'nic-personal-snapshot-v1','owner'=>$owner,'createdAt'=>gmdate('c'),'profile'=>$profile]+$records;
    $raw=nic_backup_json($snapshot);
    if(strlen($raw)>NIC_PERSONAL_BACKUP_LIMIT-128)throw new InvalidArgumentException('Dein Datenbestand ist für eine einzelne Sicherungsdatei zu groß. Es wurde nichts ausgelassen.');
    return $snapshot+['signature'=>nic_hash('personal-backup-v1|'.hash('sha256',$raw),$c)];
}
function nic_personal_backup_pack(array $snapshot,string $password): array {
    return ['format'=>'nic-personal-backup-v1','encrypted'=>nic_backup_pack($snapshot,$password)];
}
function nic_personal_backup_open(array $backup,string $password,array $c,string $owner): array {
    $encrypted=$backup['encrypted']??null;
    if(($backup['format']??null)!=='nic-personal-backup-v1'||!is_array($encrypted)||($encrypted['format']??null)!=='nic-system-backup-v2'||!is_int($encrypted['plainBytes']??null)||$encrypted['plainBytes']>NIC_PERSONAL_BACKUP_LIMIT)
        throw new InvalidArgumentException('Bitte wähle eine mit der persönlichen Datensicherung erstellte Datei.');
    $snapshot=nic_backup_unpack($encrypted,$password);
    $signature=$snapshot['signature']??null;unset($snapshot['signature']);
    if(($snapshot['format']??null)!=='nic-personal-snapshot-v1'||($snapshot['owner']??null)!==$owner||!is_string($signature)||!hash_equals(nic_hash('personal-backup-v1|'.hash('sha256',nic_backup_json($snapshot)),$c),$signature))
        throw new InvalidArgumentException('Diese Sicherung gehört nicht zu diesem Kundenkonto oder wurde verändert.');
    if(!is_array($snapshot['data']??null)||!is_array($snapshot['documents']??null)||!is_string($snapshot['createdAt']??null))
        throw new InvalidArgumentException('Die Sicherung ist unvollständig.');
    return $snapshot;
}
function nic_personal_backup_maps(array $records): array {
    $data=[];$docs=[];
    foreach($records['data'] as $row){
        $namespace=$row['namespace']??null;
        $payload=is_string($row['payload']??null)?base64_decode($row['payload'],true):false;
        if(!is_string($namespace)||!preg_match('/^[a-z][a-z0-9_-]{0,63}$/D',$namespace)||isset($data[$namespace])||$payload===false)
            throw new InvalidArgumentException('Ungültiger Datenbereich in der Sicherung.');
        // Verified reply address and transmission history remain current, not replayed.
        if(!nic_personal_backup_writable($namespace)&&$namespace!=='settlement-mail-reply'&&!str_starts_with($namespace,'settlement-mail-log-'))
            throw new InvalidArgumentException('Ein Datenbereich ist für diese Wiederherstellung noch nicht unterstützt.');
        json_decode($payload,true,64,JSON_THROW_ON_ERROR);
        $data[$namespace]=$row+['raw'=>$payload];
    }
    foreach($records['documents'] as $row){
        $kind=$row['kind']??null;$key=$row['key']??null;
        if(!in_array($kind,['logos','attachments','pdfs','contactdocs','objectdocs'],true)||!nic_document_key_valid($key)||isset($docs[$kind.'|'.$key]))
            throw new InvalidArgumentException('Ungültige Dokumentkennung in der Sicherung.');
        $meta=is_string($row['metadata']??null)?base64_decode($row['metadata'],true):false;
        $binary=($row['binary']??null)===null?null:base64_decode($row['binary'],true);
        if($meta===false||$binary===false||($binary!==null&&strlen($binary)>12000000))
            throw new InvalidArgumentException('Ungültige Datei in der Sicherung.');
        json_decode($meta,true,16,JSON_THROW_ON_ERROR);
        $docs[$kind.'|'.$key]=$row+['rawMetadata'=>$meta,'rawBinary'=>$binary];
    }
    return [$data,$docs];
}
function nic_personal_backup_guard(array $current,array $snapshot): array {
    [$oldData,$oldDocs]=nic_personal_backup_maps($current);[$newData,$newDocs]=nic_personal_backup_maps($snapshot);
    // Never implicitly delete data created since the backup, or resurrect an
    // explicitly deleted record. A stale/conflicting backup is rejected entirely.
    foreach($oldData as $key=>$row)if(nic_personal_backup_writable($key)&&!isset($newData[$key]))
        throw new InvalidArgumentException('Seit dieser Sicherung sind neue Daten hinzugekommen. Es wird nichts überschrieben.');
    if(array_diff_key($oldDocs,$newDocs))throw new InvalidArgumentException('Seit dieser Sicherung sind neue Dokumente hinzugekommen. Es wird nichts überschrieben.');
    $old=json_decode($oldData['settlement-state']['raw']??'{}',true,64,JSON_THROW_ON_ERROR);
    $new=json_decode($newData['settlement-state']['raw']??'{}',true,64,JSON_THROW_ON_ERROR);
    if(array_diff($old['deletedContacts']??[],$new['deletedContacts']??[]))throw new InvalidArgumentException('Die Sicherung liegt vor einer Kontaktlöschung. Es wird nichts wiederhergestellt.');
    foreach($old['deletedMasterRecords']??[] as $type=>$ids)
        if(array_diff($ids,$new['deletedMasterRecords'][$type]??[]))throw new InvalidArgumentException('Die Sicherung liegt vor einer Stammdatenlöschung. Es wird nichts wiederhergestellt.');
    $oldTombs=isset($oldData[NIC_DOCUMENT_DELETIONS])?nic_document_tombstones_parse($oldData[NIC_DOCUMENT_DELETIONS]['raw']):[];
    $newTombs=isset($newData[NIC_DOCUMENT_DELETIONS])?nic_document_tombstones_parse($newData[NIC_DOCUMENT_DELETIONS]['raw']):[];
    foreach($oldTombs as $kind=>$ids)if(array_diff_key($ids,$newTombs[$kind]??[]))throw new InvalidArgumentException('Die Sicherung liegt vor einer Dokumentlöschung. Es wird nichts wiederhergestellt.');
    foreach($newDocs as $row)if(isset($newTombs[$row['kind']][$row['key']]))throw new InvalidArgumentException('Die Sicherung enthält ein gelöschtes Dokument.');
    nic_document_archive_guard($new,$newTombs);
    $oldDraftRaw=$old['values']['nic-settlement-draft-v1']??null;
    $newDraftRaw=$new['values']['nic-settlement-draft-v1']??null;
    $oldDraft=is_string($oldDraftRaw)?nic_contact_migration_json($oldDraftRaw,'Abrechnungsentwurf'):null;
    $newDraft=is_string($newDraftRaw)?nic_contact_migration_json($newDraftRaw,'Abrechnungsentwurf'):null;
    if($oldDraftRaw!==$newDraftRaw&&$oldDraftRaw!==null){
        if(($oldDraft->contactVersion??null)!==1||($newDraft->contactVersion??null)!==1||($oldDraft->modelVersion??null)!==2||($newDraft->modelVersion??null)!==2)
            throw new InvalidArgumentException('Die Sicherung verwendet einen abweichenden älteren Datenstand. Bitte wende dich an den Support.');
        if(array_diff_key((array)$oldDraft->contacts,(array)$newDraft->contacts))throw new InvalidArgumentException('Seit dieser Sicherung sind neue Kontakte hinzugekommen.');
        if(!empty($oldDraft->followUpDrafts)&&nic_backup_json($oldDraft->followUpDrafts)!==nic_backup_json($newDraft->followUpDrafts??[]))throw new InvalidArgumentException('Folgejahresentwürfe wurden seit der Sicherung verändert. Es wird nichts überschrieben.');
        $oldIds=nic_master_draft_ids($oldDraft);$newIds=nic_master_draft_ids($newDraft);
        foreach($oldIds as $type=>$ids)if(array_diff_key($ids,$newIds[$type]??[]))throw new InvalidArgumentException('Seit dieser Sicherung sind neue Stammdaten hinzugekommen.');
        // Financing and resident associations are nested, not in every master inventory.
        foreach(['objects','units'] as $scope){
            $byId=[];foreach($newDraft->$scope??[] as $item)$byId[$item->id]=$item;
            foreach($oldDraft->$scope??[] as $item){
                $incoming=$byId[$item->id]??null;
                $beforeLoans=array_column(array_map(static fn($loan)=>(array)$loan,$item->financingProfile->loans??[]),'id');
                $afterLoans=array_column(array_map(static fn($loan)=>(array)$loan,$incoming->financingProfile->loans??[]),'id');
                if(array_diff($beforeLoans,$afterLoans))throw new InvalidArgumentException('Seit dieser Sicherung sind neue Finanzierungen hinzugekommen.');
            }
        }
        $leases=[];foreach($newDraft->leases??[] as $lease)$leases[$lease->id]=$lease;
        foreach($oldDraft->leases??[] as $lease){
            $before=array_column(array_map(static fn($record)=>(array)$record,$lease->residents??[]),'id');
            $after=array_column(array_map(static fn($record)=>(array)$record,$leases[$lease->id]->residents??[]),'id');
            if(array_diff($before,$after))throw new InvalidArgumentException('Seit dieser Sicherung sind neue Bewohnerzuordnungen hinzugekommen.');
        }
        nic_validate_subtenant_removals($oldDraft,$newDraft,$old,$new);
    }
    [$oldArchive,$oldPdfs]=nic_archived_settlement_inventory($old);[$newArchive,$newPdfs]=nic_archived_settlement_inventory($new);
    if(array_diff_key($oldArchive,$newArchive)||array_diff_key($oldPdfs,$newPdfs))throw new InvalidArgumentException('Seit dieser Sicherung sind neue Abrechnungen hinzugekommen.');
    // Preserve actual archived records (including paid/issued versions), not
    // just their IDs, if a backup predates an update.
    if(($old['values']['nic-settlement-archive-v1']??'[]')!==($new['values']['nic-settlement-archive-v1']??'[]')&&$oldArchive)
        throw new InvalidArgumentException('Gespeicherte Abrechnungen wurden seit der Sicherung verändert. Es wird nichts überschrieben.');
    return [$newData,$newDocs];
}
function nic_personal_backup_summary(array $data,array $documents): array {
    $payload=json_decode($data['settlement-state']['raw']??'{}',true,64,JSON_THROW_ON_ERROR);
    $raw=$payload['values']['nic-settlement-draft-v1']??null;
    $draft=is_string($raw)?json_decode($raw,true,64,JSON_THROW_ON_ERROR):[];
    [$archive]=nic_archived_settlement_inventory($payload);
    return ['contacts'=>count($draft['contacts']??[]),'objects'=>count($draft['objects']??[]),'units'=>count($draft['units']??[]),
        'leases'=>count($draft['leases']??[]),'settlements'=>count($archive),'documents'=>count($documents)]+(!empty($draft['followUpDrafts'])?['followUpDrafts'=>count($draft['followUpDrafts'])]:[]);
}
function nic_personal_backup_fingerprint(array $records): string {
    return hash('sha256',nic_backup_json($records));
}
function nic_personal_backup_proof(array $c,string $owner,array $backup,string $fingerprint,int $expires): string {
    return nic_hash('personal-restore|'.$owner.'|'.$_COOKIE['__Host-nic_session'].'|'.$expires.'|'.$fingerprint.'|'.hash('sha256',nic_backup_json($backup)),$c);
}
function nic_personal_backup_restore(PDO $db,string $owner,array $data,array $documents): void {
    if(!$db->inTransaction())throw new LogicException('Personal restore requires locked account.');
    foreach($data as $namespace=>$row){
        if(!nic_personal_backup_writable($namespace))continue;
        // Never reset revision counters: stale open editors must get a conflict.
        nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),revision=revision+1,updated_at=VALUES(updated_at)',[$owner,$namespace,$row['raw'],1,nic_now()]);
        $actual=nic_query($db,'SELECT payload FROM nic_user_data WHERE user_id=? AND namespace=?',[$owner,$namespace])->fetchColumn();
        if($actual!==$row['raw'])throw new RuntimeException('Personal data verification failed');
    }
    foreach($documents as $row){
        nic_query($db,'INSERT INTO nic_user_documents(user_id,kind,document_key,metadata,binary_data,binary_field,mime_type,updated_at) VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE metadata=VALUES(metadata),binary_data=VALUES(binary_data),binary_field=VALUES(binary_field),mime_type=VALUES(mime_type),updated_at=VALUES(updated_at)',[$owner,$row['kind'],$row['key'],$row['rawMetadata'],$row['rawBinary'],$row['field'],$row['mime'],nic_now()]);
        $actual=nic_query($db,'SELECT metadata,binary_data,binary_field,mime_type FROM nic_user_documents WHERE user_id=? AND kind=? AND document_key=?',[$owner,$row['kind'],$row['key']])->fetch(PDO::FETCH_ASSOC);
        if(!$actual||$actual['metadata']!==$row['rawMetadata']||$actual['binary_data']!==$row['rawBinary']||$actual['binary_field']!==$row['field']||$actual['mime_type']!==$row['mime'])throw new RuntimeException('Personal document verification failed');
    }
}

function nic_backup_document_tombstones(array $snapshot): array {
    $rows=$snapshot['tables']['nic_user_data']['rows']??[];
    if(!$rows)return [];
    $cols=array_flip(array_column($snapshot['schema']['nic_user_data']['columns'],'COLUMN_NAME'));
    $result=[];$archiveRows=[];
    foreach($rows as $row){
        $namespace=$row[$cols['namespace']];
        if($namespace===base64_encode(NIC_DOCUMENT_DELETIONS)){
            $owner=$row[$cols['user_id']];
            if(isset($result[$owner]))throw new InvalidArgumentException('Doppeltes Dokument-Löschregister in der Sicherung.');
            $result[$owner]=nic_document_tombstones_parse(base64_decode($row[$cols['payload']],true));
        }elseif($namespace===base64_encode('settlement-state')){
            $archiveRows[$row[$cols['user_id']]]=$row[$cols['payload']];
        }
    }
    if(!$result)return [];
    foreach(array_intersect_key($archiveRows,$result) as $owner=>$raw)
        nic_document_archive_guard(json_decode(base64_decode($raw,true),true,64,JSON_THROW_ON_ERROR),$result[$owner]);
    $cols=array_flip(array_column($snapshot['schema']['nic_user_documents']['columns'],'COLUMN_NAME'));
    foreach($snapshot['tables']['nic_user_documents']['rows']??[] as $row){
        $owner=$row[$cols['user_id']];
        if(!isset($result[$owner]))continue;
        $kind=base64_decode($row[$cols['kind']],true);$key=base64_decode($row[$cols['document_key']],true);
        if(isset($result[$owner][$kind][$key]))
            throw new InvalidArgumentException('Die Sicherung enthält ein bereits gelöschtes Dokument.');
    }
    return $result;
}
function nic_backup_validate(array $snapshot,array $schema): array {
    if(($snapshot['format']??null)!=='nic-system-snapshot-v1'||($snapshot['schema']??null)!==$schema||($snapshot['schemaHash']??null)!==hash('sha256',nic_backup_json($schema)))throw new InvalidArgumentException('Datenbankschema inkompatibel. Migration erforderlich.');
    $required=nic_backup_scope_tables($schema,nic_backup_scope($snapshot));
    $tables=$snapshot['tables']??null;
    if(!is_array($tables)||array_diff_key($required,$tables)||array_diff_key($tables,$required))throw new InvalidArgumentException('Unvollständige Sicherung.');
    $counts=[];
    foreach($required as $name=>$spec){
        $table=$tables[$name];$rows=$table['rows']??null;
        if(!is_array($rows)||!array_is_list($rows)||($table['count']??null)!==count($rows)||($table['sha256']??null)!==hash('sha256',nic_backup_json($rows)))throw new InvalidArgumentException('Integritätsprüfung fehlgeschlagen: '.$name);
        $namespaceIndex=$name==='nic_user_data'?array_search('namespace',array_column($spec['columns'],'COLUMN_NAME'),true):false;
        foreach($rows as $row){
            if(!is_array($row)||!array_is_list($row)||count($row)!==count($spec['columns']))throw new InvalidArgumentException('Unvollständige Datenzeile.');
            foreach($row as $value)if($value!==null&&(!is_string($value)||base64_decode($value,true)===false))throw new InvalidArgumentException('Ungültige Datenzeile.');
            if($namespaceIndex!==false&&$row[$namespaceIndex]===base64_encode('settlement-mail-oauth-connection'))throw new InvalidArgumentException('OAuth-Verbindungen müssen nach der Wiederherstellung neu autorisiert werden.');
        }
        $counts[$name]=count($rows);
    }
    nic_backup_document_tombstones($snapshot);
    return $counts;
}
function nic_backup_migrate(array $snapshot,array $target): array {
    $source=$snapshot['schema']??null;
    if(!is_array($source))throw new InvalidArgumentException('Quellschema fehlt.');
    nic_backup_validate($snapshot,$source);
    if($source===$target)return $snapshot;
    if(nic_backup_scope($snapshot)!=='full')throw new InvalidArgumentException('Teil-Sicherung benötigt das gleiche Datenbankschema. Bitte kompatiblen Programmstand verwenden.');
    if(array_diff_key($source,$target))throw new InvalidArgumentException('Tabellenänderung benötigt eine explizite Migration.');
    $newTables=array_diff_key($target,$source);
    foreach($newTables as $name=>$spec){
        if(!in_array($name,['nic_employee_defaults','nic_employee_permissions','nic_coupons','nic_product_grants','nic_product_usage','nic_budget_statistics','nic_budget_statistics_windows'],true))
            throw new InvalidArgumentException('Tabellenänderung benötigt eine explizite Migration.');
        if($spec['class']!=='temporary')$snapshot['tables'][$name]=['rows'=>[],'count'=>0,'sha256'=>hash('sha256','[]')];
    }
    $changed=array_keys($newTables);
    $roleExpanded=false;
    foreach($target as $name=>$spec){
        if(!isset($source[$name]))continue;
        $old=$source[$name];$oldColumns=$old['columns'];$newColumns=$spec['columns'];
        unset($old['columns']);$without=$spec;unset($without['columns']);
        if($old!==$without)throw new InvalidArgumentException('Schlüssel- oder Strukturänderung benötigt eine explizite Migration.');
        $oldMap=array_column($oldColumns,null,'COLUMN_NAME');$newMap=array_column($newColumns,null,'COLUMN_NAME');
        foreach($oldMap as $column=>$definition){
            if(($newMap[$column]??null)===$definition)continue;
            if($name==='nic_users' && $column==='role' && $definition['COLUMN_TYPE']==="enum('user','admin')"){
                $definition['COLUMN_TYPE']="enum('user','admin','employee')";
                if(($newMap[$column]??null)===$definition){
                    $changed[]='nic_users.role';
                    $roleExpanded=true;
                    continue;
                }
            }
            throw new InvalidArgumentException('Spaltenänderung benötigt eine explizite Migration.');
        }
        foreach(array_diff_key($newMap,$oldMap) as $column=>$definition){
            if($definition['IS_NULLABLE']!=='YES'||!in_array($definition['COLUMN_DEFAULT'],[null,'NULL'],true)||$definition['EXTRA']!=='')throw new InvalidArgumentException('Neue Pflichtspalte benötigt eine explizite Migration.');
            $changed[]=$name.'.'.$column;
        }
        if($spec['class']==='temporary')continue;
        $indices=array_flip(array_keys($oldMap));$rows=[];
        foreach($snapshot['tables'][$name]['rows'] as $row){
            $next=[];foreach(array_keys($newMap) as $column)$next[]=array_key_exists($column,$indices)?$row[$indices[$column]]:null;
            $rows[]=$next;
        }
        $snapshot['tables'][$name]=['rows'=>$rows,'count'=>count($rows),'sha256'=>hash('sha256',nic_backup_json($rows))];
    }
    $snapshot['tables']=array_replace(array_intersect_key($target,$snapshot['tables']),$snapshot['tables']);
    $snapshot['schema']=$target;$snapshot['schemaHash']=hash('sha256',nic_backup_json($target));
    $snapshot['migration']=['version'=>isset($newTables['nic_budget_statistics_windows'])?'20261230-budget-statistics-windows':(isset($newTables['nic_budget_statistics'])?'20261230-budget-statistics':(isset($newTables['nic_product_usage'])?'20261216-product-usage':($newTables?'20261216-product-access':($roleExpanded?'20261215-user-roles':'nullable-additions-v1')))),'columns'=>$changed];
    nic_backup_validate($snapshot,$target);
    return $snapshot;
}
function nic_backup_restore_empty(PDO $db,array $snapshot): array {
    nic_backup_require_scope($snapshot,'full');
    nic_backup_init($db);$schema=nic_backup_schema($db);$counts=nic_backup_validate($snapshot,$schema);
    foreach($schema as $name=>$spec)if((int)nic_query($db,'SELECT COUNT(*) FROM '.nic_backup_identifier($name))->fetchColumn()!==0)throw new RuntimeException('Restore target is not empty');
    $remaining=array_keys($counts);$ordered=[];
    while($remaining){
        $progress=false;
        foreach($remaining as $name){
            $parents=array_filter(array_column($schema[$name]['keys'],'REFERENCED_TABLE_NAME'));
            if(array_diff($parents,$ordered))continue;
            $ordered[]=$name;$remaining=array_values(array_diff($remaining,[$name]));$progress=true;
        }
        if(!$progress)throw new RuntimeException('Unsupported foreign key dependency');
    }
    $db->beginTransaction();
    try{
        foreach($ordered as $name){
            $cols=array_column($schema[$name]['columns'],'COLUMN_NAME');
            $sql='INSERT INTO '.nic_backup_identifier($name).' ('.implode(',',array_map('nic_backup_identifier',$cols)).') VALUES ('.implode(',',array_fill(0,count($cols),'?')).')';
            foreach($snapshot['tables'][$name]['rows'] as $row)nic_query($db,$sql,array_map(static fn($v)=>$v===null?null:base64_decode($v,true),$row));
        }
        $bytes=0;
        foreach($ordered as $name){
            $rows=nic_backup_rows($db,$name,$schema[$name],$bytes);
            if(count($rows)!==$counts[$name]||hash('sha256',nic_backup_json($rows))!==$snapshot['tables'][$name]['sha256'])throw new RuntimeException('Restore byte verification failed');
        }
        $db->commit();
    }catch(Throwable $e){$db->rollBack();throw $e;}
    return $counts;
}

// Restore destination is supplied exclusively by protected server configuration.
function nic_backup_target_config(array $c): array {
    $target=$c['backup_restore_db']??null;
    if(!is_array($target))throw new InvalidArgumentException('Separate Wiederherstellungsdatenbank ist noch nicht eingerichtet.');
    foreach(['host','name','user','password'] as $key)if(!is_string($target[$key]??null)||$target[$key]==='')throw new InvalidArgumentException('Wiederherstellungsdatenbank unvollständig konfiguriert.');
    // Different names and credentials are required even across different hosts.
    if(strcasecmp($target['name'],$c['db']['name'])===0||strcasecmp($target['user'],$c['db']['user'])===0)throw new InvalidArgumentException('Produktivdatenbank und Wiederherstellungsziel müssen getrennt sein.');
    return array_replace($c,['db'=>$target]);
}
function nic_backup_target(PDO $live,array $c): PDO {
    $targetConfig=nic_backup_target_config($c);
    $target=nic_db($targetConfig);
    $GLOBALS['nic_db']=$live;
    if(nic_query($target,'SELECT DATABASE()')->fetchColumn()!==$targetConfig['db']['name'])throw new RuntimeException('Unexpected restore database');
    return $target;
}
function nic_backup_restore_isolated(PDO $live,array $c,array $snapshot): array {
    $target=nic_backup_target($live,$c);
    $lock='nic_restore_'.substr(hash('sha256',$c['backup_restore_db']['name']),0,40);
    if((int)nic_query($target,'SELECT GET_LOCK(?,0)',[$lock])->fetchColumn()!==1)throw new RuntimeException('Restore already running');
    try{return nic_backup_restore_empty($target,$snapshot);}
    finally{nic_query($target,'SELECT RELEASE_LOCK(?)',[$lock]);}
}
function nic_backup_restore_proof(array $c,array $admin,array $backup,int $expires): string {
    return nic_hash('restore|'.$admin['id'].'|'.$_COOKIE['__Host-nic_session'].'|'.$expires.'|'.hash('sha256',nic_backup_json($backup)).'|'.hash('sha256',nic_backup_json($c['backup_restore_db']??null)),$c);
}


function nic_maintenance_path(): string {return __DIR__.'/maintenance.active';}
function nic_maintenance_active(): bool {clearstatcache(true,nic_maintenance_path());return is_file(nic_maintenance_path());}
function nic_maintenance_set(bool $active): void {
    if($active){
        if(file_put_contents(nic_maintenance_path(),gmdate('c'),LOCK_EX)===false)throw new RuntimeException('Cannot enable maintenance');
        chmod(nic_maintenance_path(),0600);
    }elseif(nic_maintenance_active()&&!unlink(nic_maintenance_path()))throw new RuntimeException('Cannot end maintenance');
}
function nic_maintenance_lock(bool $exclusive=false) {
    $lock=fopen(__DIR__.'/maintenance.lock','c');
    if($lock===false)throw new RuntimeException('Maintenance lock unavailable');
    if(!flock($lock,($exclusive?LOCK_EX:LOCK_SH)|LOCK_NB)){fclose($lock);return false;}
    return $lock;
}
function nic_maintenance_reply(): never {
    header('Retry-After: 30');
    nic_reply(['error'=>'Wartungsarbeiten. Bitte versuche es später erneut.','maintenance'=>true],503);
}
function nic_backup_save_recovery(array $snapshot,string $pass): string {
    $dir=__DIR__.'/recovery-backups';
    if(!is_dir($dir)&&!mkdir($dir,0700))throw new RuntimeException('Recovery directory unavailable');
    $path=$dir.'/before-restore-'.gmdate('Ymd-His').'-'.bin2hex(random_bytes(8)).'.json';
    $json=nic_backup_json(nic_backup_pack($snapshot,$pass));
    $file=fopen($path,'xb');
    if(!$file)throw new RuntimeException('Recovery file unavailable');
    try{
        if(!chmod($path,0600)||fwrite($file,$json)!==strlen($json)||!fflush($file))throw new RuntimeException('Recovery write failed');
        if(function_exists('fsync')&&!fsync($file))throw new RuntimeException('Recovery sync failed');
    }catch(Throwable $e){fclose($file);unlink($path);throw $e;}
    fclose($file);
    $read=file_get_contents($path);
    if($read===false||!hash_equals(hash('sha256',$json),hash('sha256',$read)))throw new RuntimeException('Recovery verification failed');
    return basename($path);
}
function nic_restore_journal_path(): string {return __DIR__.'/restore-pending.json';}
function nic_restore_fingerprint(array $snapshot): string {
    $tables=$snapshot['tables'];
    unset($tables['nic_audit']);
    return hash('sha256',nic_backup_json([$snapshot['schemaHash'],array_map(static fn($v)=>[$v['count'],$v['sha256']],$tables)]));
}
function nic_restore_journal(array $before,array $after,string $recovery): void {
    $path=nic_restore_journal_path();$tmp=$path.'.'.bin2hex(random_bytes(6));
    $json=nic_backup_json(['before'=>nic_restore_fingerprint($before),'after'=>nic_restore_fingerprint($after),'recovery'=>$recovery,'createdAt'=>gmdate('c')]);
    if(file_put_contents($tmp,$json,LOCK_EX)!==strlen($json)||!chmod($tmp,0600)||!rename($tmp,$path))throw new RuntimeException('Restore journal unavailable');
}
function nic_restore_resume_check(PDO $db): string {
    $path=nic_restore_journal_path();
    if(!is_file($path))throw new RuntimeException('No interrupted restore journal');
    $journal=json_decode(file_get_contents($path),true,16,JSON_THROW_ON_ERROR);
    $fingerprint=nic_restore_fingerprint(nic_backup_snapshot($db));
    if(hash_equals($journal['after'],$fingerprint))return 'committed';
    if(hash_equals($journal['before'],$fingerprint))return 'rolled-back';
    throw new RuntimeException('Database differs from both verified states; keep maintenance active');
}
function nic_backup_assert_admin(array $snapshot,string $owner): void {
    $cols=array_column($snapshot['schema']['nic_users']['columns'],'COLUMN_NAME');
    $found=false;
    foreach($snapshot['tables']['nic_users']['rows'] as $row){
        $v=array_combine($cols,array_map(static fn($v)=>$v===null?null:base64_decode($v,true),$row));
        if($v['id']===$owner&&$v['role']==='admin'&&$v['status']==='active'&&$v['verified_at']!==null)$found=true;
    }
    if(!$found)throw new InvalidArgumentException('Das aktive Administratorkonto fehlt in der Sicherung.');
}
function nic_backup_assert_current_users(PDO $db,array $snapshot,string $adminId): void {
    if(nic_backup_scope($snapshot)==='website')return;
    nic_backup_assert_admin($snapshot,$adminId);
    $ids=array_column($snapshot['schema']['nic_users']['columns'],'COLUMN_NAME');
    $index=array_search('id',$ids,true);
    $incoming=array_map(static fn($r)=>base64_decode($r[$index],true),$snapshot['tables']['nic_users']['rows']);
    $current=nic_query($db,'SELECT id FROM nic_users')->fetchAll(PDO::FETCH_COLUMN);
    sort($incoming);sort($current);
    if($incoming!==$current)throw new InvalidArgumentException('Nutzerbestand abweichend. Vor Wiederherstellung ist ein dokumentierter Abgleich erforderlich.');
}
function nic_backup_assert_deletions(PDO $db,array $snapshot): void {
    $table=$snapshot['tables']['nic_user_data']??null;
    if($table===null)return;
    $documents=nic_backup_document_tombstones($snapshot);
    $latest=nic_query($db,'SELECT user_id,payload FROM nic_user_data WHERE namespace=?',[NIC_DOCUMENT_DELETIONS]);
    foreach($latest as $row){
        $restored=$documents[base64_encode($row['user_id'])]??[];
        foreach(nic_document_tombstones_parse($row['payload']) as $kind=>$ids){
            if(array_diff_key($ids,$restored[$kind]??[]))
                throw new InvalidArgumentException('Die Sicherung liegt vor einer Dokumentlöschung. Dokument-Löschregister vor Wiederherstellung abgleichen.');
        }
    }
    $registered=nic_query($db,"SELECT user_id,JSON_EXTRACT(payload,'$.deletedContacts') AS contacts,
        JSON_EXTRACT(payload,'$.deletedMasterRecords') AS master
        FROM nic_user_data WHERE namespace='settlement-state' AND
        JSON_CONTAINS_PATH(payload,'one','$.deletedContacts','$.deletedMasterRecords')=1")->fetchAll(PDO::FETCH_UNIQUE|PDO::FETCH_ASSOC);
    if(!$registered)return;
    $columns=array_flip(array_column($snapshot['schema']['nic_user_data']['columns'],'COLUMN_NAME'));
    $incoming=[];
    foreach($table['rows'] as $row){
        if($row[$columns['namespace']]!==base64_encode('settlement-state'))continue;
        $owner=base64_decode($row[$columns['user_id']],true);
        if(!isset($registered[$owner]))continue;
        $payload=json_decode(base64_decode($row[$columns['payload']],true),true,64,JSON_THROW_ON_ERROR);
        $incoming[$owner]=['contacts'=>$payload['deletedContacts']??[],'master'=>$payload['deletedMasterRecords']??[]];
    }
    foreach($registered as $owner=>$registry){
        $contacts=nic_contact_migration_list(nic_contact_migration_json($registry['contacts']??'[]','Kontakt-Löschregister'),'Kontakt-Löschregister');
        $restored=nic_contact_migration_list($incoming[$owner]['contacts']??[],'Kontakt-Löschregister der Sicherung');
        if(array_diff($contacts,$restored))throw new InvalidArgumentException('Die Sicherung liegt vor einer Kontaktlöschung. Kontakt-Löschregister vor Wiederherstellung abgleichen.');
        $master=json_decode($registry['master']??'{}',true,64,JSON_THROW_ON_ERROR);
        foreach($master as $type=>$ids){
            $restored=nic_contact_migration_list($incoming[$owner]['master'][$type]??[],'Stammdaten-Löschregister der Sicherung');
            if(array_diff(nic_contact_migration_list($ids,'Stammdaten-Löschregister'),$restored))
                throw new InvalidArgumentException('Die Sicherung liegt vor einer Stammdatenlöschung. Löschregister vor Wiederherstellung abgleichen.');
        }
    }
}
function nic_backup_replace(PDO $db,array $snapshot,string $scope='full'): array {
    nic_backup_require_scope($snapshot,'full');
    $schema=nic_backup_schema($db);$counts=nic_backup_validate($snapshot,$schema);
    $selected=nic_backup_scope_tables($schema,$scope);
    $ordered=[];$remaining=array_keys($selected);
    while($remaining){
        $progress=false;
        foreach($remaining as $name){
            $parents=array_filter(array_column($schema[$name]['keys'],'REFERENCED_TABLE_NAME'));
            if(array_diff(array_intersect($parents,array_keys($selected)),$ordered))continue;
            $ordered[]=$name;$remaining=array_values(array_diff($remaining,[$name]));$progress=true;
        }
        if(!$progress)throw new RuntimeException('Unsupported foreign key dependency');
    }
    $db->beginTransaction();
    try{
        nic_backup_assert_deletions($db,$snapshot);
        foreach($schema as $name=>$spec)if($spec['class']==='temporary'&&($name==='nic_budget_statistics_windows'?$scope!=='users':$scope!=='website'))$db->exec('DELETE FROM '.nic_backup_identifier($name));
        foreach(array_reverse($ordered) as $name)$db->exec('DELETE FROM '.nic_backup_identifier($name));
        foreach($ordered as $name){
            $cols=array_column($schema[$name]['columns'],'COLUMN_NAME');
            $sql='INSERT INTO '.nic_backup_identifier($name).' ('.implode(',',array_map('nic_backup_identifier',$cols)).') VALUES ('.implode(',',array_fill(0,count($cols),'?')).')';
            foreach($snapshot['tables'][$name]['rows'] as $row)nic_query($db,$sql,array_map(static fn($v)=>$v===null?null:base64_decode($v,true),$row));
        }
        $bytes=0;
        foreach(array_keys($counts) as $name){
            $rows=nic_backup_rows($db,$name,$schema[$name],$bytes);
            if(count($rows)!==$counts[$name]||hash('sha256',nic_backup_json($rows))!==$snapshot['tables'][$name]['sha256'])throw new RuntimeException('Restore byte verification failed');
        }
        $db->commit();
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    return $counts;
}

// Voluntary, anonymous support queue, separate from account data and database
// backups. The attachment is never executed or displayed inline.
const NIC_FEEDBACK_TTL = 604800;
const NIC_FEEDBACK_MAX_BYTES = 5242880;
function nic_feedback_dir(): string {return __DIR__.'/import-feedback';}
function nic_feedback_crypt(string $bytes,array $c,string $id,string $kind,bool $decrypt=false): string {
    $key=hash_hmac('sha256','import-feedback-v1',$c['pepper'],true);
    $aad=$id.'|'.$kind;
    if($decrypt){
        if(strlen($bytes)<28)throw new RuntimeException('Invalid feedback envelope');
        $plain=openssl_decrypt(substr($bytes,28),'aes-256-gcm',$key,OPENSSL_RAW_DATA,substr($bytes,0,12),substr($bytes,12,16),$aad);
        if($plain===false)throw new RuntimeException('Feedback could not be decrypted');
        return $plain;
    }
    $iv=random_bytes(12);$tag='';
    $cipher=openssl_encrypt($bytes,'aes-256-gcm',$key,OPENSSL_RAW_DATA,$iv,$tag,$aad,16);
    if($cipher===false)throw new RuntimeException('Feedback could not be encrypted');
    return $iv.$tag.$cipher;
}
function nic_feedback_locked(string $dir,Closure $operation): mixed {
    if(is_link($dir)||(!is_dir($dir)&&!mkdir($dir,0700)&&!is_dir($dir)))throw new RuntimeException('Feedback queue unavailable');
    if(!chmod($dir,0700)||is_link($dir.'/.lock'))throw new RuntimeException('Feedback queue permission failed');
    $lock=fopen($dir.'/.lock','c');
    if(!$lock)throw new RuntimeException('Feedback lock unavailable');
    try{if(!chmod($dir.'/.lock',0600)||!flock($lock,LOCK_EX))throw new RuntimeException('Feedback lock failed');return $operation();}
    finally{flock($lock,LOCK_UN);fclose($lock);}
}
function nic_feedback_path(string $dir,string $id,string $kind): string {
    if(!preg_match('/^[a-f0-9]{32}$/D',$id)||!in_array($kind,['meta','file'],true))throw new InvalidArgumentException('Ungültige Meldung.');
    $path=$dir.'/'.$id.'.'.$kind;
    if(is_link($path))throw new RuntimeException('Feedback path unsafe');
    return $path;
}
function nic_feedback_write(string $path,string $bytes): void {
    $tmp=tempnam(dirname($path),'.pending-');
    if($tmp===false)throw new RuntimeException('Feedback queue unavailable');
    try{
        if(!chmod($tmp,0600)||file_put_contents($tmp,$bytes)!==strlen($bytes)||!rename($tmp,$path))throw new RuntimeException('Feedback could not be stored');
    }finally{if(is_file($tmp))unlink($tmp);}
}
function nic_feedback_read(string $dir,array $c,string $id): ?array {
    $path=nic_feedback_path($dir,$id,'meta');
    if(!is_file($path)||filemtime($path)<time()-NIC_FEEDBACK_TTL)return null;
    $raw=file_get_contents($path);
    if($raw===false)throw new RuntimeException('Feedback unavailable');
    return json_decode(nic_feedback_crypt($raw,$c,$id,'meta',true),true,8,JSON_THROW_ON_ERROR);
}
function nic_feedback_delete(string $path): void {
    if(is_file($path)&&!unlink($path))throw new RuntimeException('Feedback could not be removed');
}
function nic_feedback_purge_locked(string $dir): void {
    foreach(glob($dir.'/*')?:[] as $path){
        $name=basename($path);
        if(!preg_match('/^[a-f0-9]{32}\.(?:meta|file)$/D',$name)||is_link($path))continue;
        if(filemtime($path)<time()-NIC_FEEDBACK_TTL)nic_feedback_delete($path);
    }
    foreach(glob($dir.'/.pending-*')?:[] as $path)if(!is_link($path)&&is_file($path)&&filemtime($path)<time()-3600)nic_feedback_delete($path);
}
function nic_feedback_cleanup(string $dir): void {
    if(is_dir($dir)&&!is_link($dir))nic_feedback_locked($dir,fn()=>nic_feedback_purge_locked($dir));
}
// Expiry is enforced on access even without cron. During normal site
// operation, opportunistically purge no more than once an hour without
// delaying unrelated requests; the existing CLI cleanup handles idle sites.
function nic_feedback_maybe_cleanup(): void {
    $dir=nic_feedback_dir();$stamp=$dir.'/.last-cleanup';
    if(!is_dir($dir)||is_link($dir)||is_link($stamp)||is_link($dir.'/.lock'))return;
    if(is_file($stamp)&&filemtime($stamp)>time()-3600)return;
    $lock=@fopen($dir.'/.lock','c');if(!$lock)return;
    try{
        if(!flock($lock,LOCK_EX|LOCK_NB))return;
        if(!is_file($stamp)||filemtime($stamp)<=time()-3600){
            nic_feedback_purge_locked($dir);
            if(!touch($stamp)||!chmod($stamp,0600))throw new RuntimeException('Cleanup stamp failed');
        }
    }catch(Throwable $e){error_log('Importfeedback cleanup failed: '.get_class($e));}
    finally{flock($lock,LOCK_UN);fclose($lock);}
}
function nic_feedback_attachment(mixed $value): ?array {
    if($value===null||$value==='')return null;
    if(!is_string($value)||strlen($value)>6990510)throw new InvalidArgumentException('Der Beleg darf höchstens 5 MB groß sein.');
    $bytes=base64_decode($value,true);
    if($bytes===false||strlen($bytes)<1||strlen($bytes)>NIC_FEEDBACK_MAX_BYTES)throw new InvalidArgumentException('Ungültige oder zu große Datei.');
    $mime=(new finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
    $extensions=['application/pdf'=>'pdf','image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp','image/heic'=>'heic','image/heif'=>'heif','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'=>'xlsx'];
    if(!isset($extensions[$mime]))throw new InvalidArgumentException('Erlaubt sind PDF, JPG, PNG, WebP, HEIC/HEIF und XLSX.');
    if($mime==='application/pdf'&&!str_starts_with($bytes,'%PDF-'))throw new InvalidArgumentException('Ungültige PDF-Datei.');
    if(in_array($mime,['image/png','image/jpeg','image/webp'],true)){
        $image=@getimagesizefromstring($bytes);
        if(!$image||($image['mime']??'')!==$mime||$image[0]*$image[1]>50000000)throw new InvalidArgumentException('Ungültige Bilddatei.');
    }
    return ['bytes'=>$bytes,'ext'=>$extensions[$mime]];
}
function nic_feedback_submit(string $dir,array $c,array $input): array {
    if(($input['consent']??null)!==true)throw new InvalidArgumentException('Bitte bestätige die Übermittlung zur Fehleranalyse.');
    $message=$input['description']??null;
    if(!is_string($message)||!preg_match('//u',$message)||trim($message)===''||strlen($message)>4000||preg_match_all('/./us',$message)>1000||preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/',$message))
        throw new InvalidArgumentException('Bitte beschreibe den Importfehler (höchstens 1.000 Zeichen).');
    $version=$input['version']??'';
    if(!is_string($version)||!preg_match('/^(?:[1-9][0-9]*\.[0-9]{3})?$/D',$version))$version='';
    $count=$input['recognized']??null;if(!is_int($count)||$count<0||$count>100000)$count=null;
    $attachment=nic_feedback_attachment($input['attachment']??null);
    return nic_feedback_locked($dir,function()use($dir,$c,$message,$version,$count,$attachment){
        nic_feedback_purge_locked($dir);
        if(count(glob($dir.'/*.meta')?:[])>=100||count(glob($dir.'/*.file')?:[])>=40)throw new InvalidArgumentException('Die Meldestelle ist ausgelastet. Bitte versuche es später erneut.');
        $id=bin2hex(random_bytes(16));
        $meta=['id'=>$id,'created'=>nic_now(),'status'=>'open','description'=>trim($message),'version'=>$version,'recognized'=>$count,'attachment'=>$attachment?['extension'=>$attachment['ext'],'size'=>strlen($attachment['bytes'])]:null];
        $metaPath=nic_feedback_path($dir,$id,'meta');$filePath=nic_feedback_path($dir,$id,'file');
        try{
            if($attachment)nic_feedback_write($filePath,nic_feedback_crypt($attachment['bytes'],$c,$id,'file'));
            nic_feedback_write($metaPath,nic_feedback_crypt(json_encode($meta,JSON_THROW_ON_ERROR),$c,$id,'meta'));
        }catch(Throwable $e){nic_feedback_delete($filePath);nic_feedback_delete($metaPath);throw $e;}
        return ['ok'=>true,'id'=>$id];
    });
}
function nic_feedback_admin(string $dir,array $c,string $action,string $id=''): array {
    return nic_feedback_locked($dir,function()use($dir,$c,$action,$id){
        nic_feedback_purge_locked($dir);
        if($action==='list'){
            $results=[];
            foreach(glob($dir.'/*.meta')?:[] as $path){
                $key=basename($path,'.meta');if(!preg_match('/^[a-f0-9]{32}$/D',$key))continue;
                $record=nic_feedback_read($dir,$c,$key);if($record)$results[]=$record;
            }
            usort($results,static fn($a,$b)=>strcmp($b['created'],$a['created']));
            return ['reports'=>$results];
        }
        $record=nic_feedback_read($dir,$c,$id);
        if(!$record)throw new InvalidArgumentException('Meldung nicht gefunden oder bereits abgelaufen.');
        $file=nic_feedback_path($dir,$id,'file');
        if($action==='attachment'){
            if($record['status']!=='open'||!$record['attachment']||!is_file($file))throw new InvalidArgumentException('Beleg nicht mehr verfügbar.');
            $raw=file_get_contents($file);if($raw===false)throw new RuntimeException('Feedback unavailable');
            return ['attachment'=>base64_encode(nic_feedback_crypt($raw,$c,$id,'file',true)),'extension'=>$record['attachment']['extension']];
        }
        if($action==='resolve'){
            // No description, attachment, or identity survives closing.
            nic_feedback_delete($file);
            $record=['id'=>$id,'created'=>$record['created'],'status'=>'closed','closed'=>nic_now(),'version'=>$record['version']];
            nic_feedback_write(nic_feedback_path($dir,$id,'meta'),nic_feedback_crypt(json_encode($record,JSON_THROW_ON_ERROR),$c,$id,'meta'));
            return ['ok'=>true];
        }
        throw new InvalidArgumentException('Ungültige Meldungsaktion.');
    });
}

function nic_run(): void {
    $c = nic_config();
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $origins = $c['allowed_origins'] ?? [];
    if ($origin !== '') {
        if (!in_array($origin, $origins, true)) nic_fail('Dieser Ursprung ist nicht freigegeben.', 403);
        header('Access-Control-Allow-Origin: ' . $origin); header('Vary: Origin');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Content-Type, X-NIC-Request, X-NIC-CSRF');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    }
    if ($method === 'OPTIONS') { http_response_code(204); return; }
    if (!in_array($method, ['GET','POST'], true)) nic_fail('Methode nicht erlaubt.', 405);
    if ($method === 'POST' && ($origin === '' || ($_SERVER['HTTP_X_NIC_REQUEST'] ?? '') !== '1')) nic_fail('Unbestätigte Anfrage.', 403);
    if (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off') nic_fail('HTTPS ist erforderlich.', 400);
    $route = ($_SERVER['PATH_INFO']??'')==='/mail-oauth-return'?'settlement-mail-oauth-return':($_GET['r'] ?? 'health');
    if (!is_string($route)) nic_fail('Ungültige Route.');
    $input = [];
    if ($method === 'POST' && $route !== 'media-upload') {
        if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) nic_fail('JSON erforderlich.', 415);
        $maxBody = $route === 'import-feedback' ? 7000000 : (in_array($route,['system-backup','account-backup'],true) ? 38000000 : ($route === 'user-documents' ? 24000000 : ($route === 'settlement-send' ? 15000000 : 4000000)));
        $body = file_get_contents('php://input', false, null, 0, $maxBody + 1);
        if ($body === false || strlen($body)>$maxBody) nic_fail('Anfrage zu groß.', 413);
        try { $input = json_decode($body, true, $route==='user-data'?64:16, JSON_THROW_ON_ERROR); } catch (JsonException) { nic_fail('Ungültige JSON-Anfrage.'); }
        if (!is_array($input)) nic_fail('Ungültige Anfrage.');
    }
    if($route==='maintenance-status'&&$method==='GET')nic_reply(['maintenance'=>nic_maintenance_active()]);
    $maintenanceControl=$route==='maintenance-control'&&$method==='POST';
    $restoring=$route==='system-backup'&&$method==='POST'&&in_array($input['action']??null,['restore','restore-confirmed'],true);
    $maintenanceAuth=$method==='POST'&&in_array($route,['request-code','verify-code'],true)&&($input['adminMaintenance']??false)===true;
    $maintenanceMe=$route==='me'&&$method==='GET';
    $maintenanceLock=nic_maintenance_lock($maintenanceControl||$restoring);
    if($maintenanceLock===false&&$maintenanceControl)nic_fail('Wartungssteuerung derzeit beschäftigt. Bitte erneut versuchen.',503);
    if($maintenanceLock===false)nic_maintenance_reply();
    register_shutdown_function(static function()use($maintenanceLock){flock($maintenanceLock,LOCK_UN);fclose($maintenanceLock);});
    $maintenance=nic_maintenance_active();
    if(is_file(nic_restore_journal_path())&&!$maintenanceControl&&!$restoring)nic_maintenance_reply();
    $db = nic_db($c);
    if(!$maintenance)nic_feedback_maybe_cleanup();
    if($maintenance&&!$maintenanceControl&&!$restoring&&!$maintenanceAuth&&!$maintenanceMe){
        $maintenanceUser=nic_session($db,$c,false);
        if(($maintenanceUser['role']??null)!=='admin')nic_maintenance_reply();
    }
    if($route==='import-feedback'){
        $action=$method==='GET'?'list':($input['action']??'');
        try{
            if($method==='POST'&&$action==='submit'){
                $u=nic_session($db,$c,false);
                if(!nic_settlement_access(nic_auth_settings($db),'import',$u!==null))nic_fail('Diese Funktion ist deaktiviert.',403);
                nic_limit($db,$c,'import-feedback-ip',$_SERVER['REMOTE_ADDR']??'',3600,5);
                nic_limit($db,$c,'import-feedback-global','all',86400,60);
                nic_reply(nic_feedback_submit(nic_feedback_dir(),$c,$input),201);
            }
            nic_admin($db,$c);
            if(!is_string($action)||!in_array($action,['list','attachment','resolve'],true))nic_fail('Ungültige Meldungsaktion.');
            $id=$input['id']??'';if(!is_string($id))nic_fail('Ungültige Meldung.');
            nic_reply(nic_feedback_admin(nic_feedback_dir(),$c,$action,$id));
        }catch(InvalidArgumentException $e){nic_fail($e->getMessage());}
        catch(Throwable $e){error_log('Importfeedback failed: '.get_class($e));nic_fail('Die Meldestelle ist derzeit nicht verfügbar.',503);}
    }
    if($maintenanceControl){
        $admin=nic_admin($db,$c);
        $active=$input['active']??null;
        if(!is_bool($active))nic_fail('Ungültiger Wartungsstatus.');
        if(is_file(nic_restore_journal_path()))nic_fail('Unterbrochene Wiederherstellung: geschützte Serverprüfung erforderlich.',409);
        if($active===$maintenance)nic_reply(['error'=>'Der Wartungsstatus wurde bereits erreicht.','code'=>'maintenance_unchanged'],409);
        $code=$input['secondFactor']??null;
        nic_require_fresh_totp($db,$c,$admin,is_string($code)?trim($code):null,true);
        // Keep the committed TOTP consumption even if the filesystem or audit write fails.
        try{
            nic_html_admin_cookie($c,$admin);
            nic_maintenance_set($active);
            nic_audit($db,$admin['id'],$active?'maintenance-start':'maintenance-end');
        }catch(Throwable $e){
            error_log('ImmoCheck maintenance control failed: '.get_class($e));
            nic_reply(['error'=>'Die Wartungsaktion konnte nicht vollständig abgeschlossen werden.','code'=>'maintenance_action_failed'],500);
        }
        nic_reply(['ok'=>true,'maintenance'=>nic_maintenance_active()]);
    }
    if($route==='system-backup'&&$method==='POST'){
        if(is_file(nic_restore_journal_path()))nic_fail('Unterbrochene Wiederherstellung: geschützte Serverprüfung erforderlich.',409);
        $admin=nic_admin($db,$c);
        nic_limit($db,$c,'system-backup',$admin['id'],3600,12);
        nic_require_fresh_totp($db,$c,$admin,$input['secondFactor']??null,true);
        $pass=$input['passphrase']??null;
        if(!is_string($pass)||strlen($pass)<16||strlen($pass)>512)nic_fail('Sicherungspassphrase: mindestens 16 Zeichen.');
        try{
            $scope=$input['scope']??'full';
            if(!is_string($scope)||!in_array($scope,['users','website','full'],true))throw new InvalidArgumentException('Unbekannter Sicherungsbereich.');
            if(($input['action']??null)==='export'){
                $envelope=nic_backup_pack(nic_backup_snapshot($db,$scope),$pass);
                nic_audit($db,$admin['id'],'system-backup-export');
                nic_reply(['backup'=>$envelope,'scope'=>$scope]);
            }
            if(in_array($input['action']??null,['validate','check'],true)){
                if(!is_array($input['backup']??null))nic_fail('Sicherungsdatei fehlt.');
                nic_backup_init($db);
                $snapshot=nic_backup_migrate(nic_backup_open($input['backup'],$pass),nic_backup_schema($db));
                $counts=nic_backup_validate($snapshot,nic_backup_schema($db));
                nic_backup_require_scope($snapshot,$scope);
                nic_audit($db,$admin['id'],'system-backup-validate');
                nic_backup_assert_current_users($db,$snapshot,$admin['id']);
                nic_backup_assert_deletions($db,$snapshot);
                // The standalone check cannot authorize any later data replacement.
                if($input['action']==='check')nic_reply(['ok'=>true,'counts'=>$counts,'scope'=>$scope,'migration'=>$snapshot['migration']??null]);
                // Older clients still support the two-request proof flow.
                $available=true;$expires=time()+600;$proof=nic_backup_restore_proof($c,$admin,$input['backup'],$expires);
                nic_reply(['ok'=>true,'counts'=>$counts,'scope'=>$scope,'restoreRequiresEmptyTarget'=>false,'restoreAvailable'=>$available,'expires'=>$expires,'proof'=>$proof,'migration'=>$snapshot['migration']??null]);
            }
            if(in_array($input['action']??null,['restore','restore-confirmed'],true)){
                $backup=$input['backup']??null;$expires=$input['expires']??null;$proof=$input['proof']??null;
                if(($input['confirm']??null)!=='RESTORE CURRENT DATABASE'||!is_array($backup))nic_fail('Bitte die Wiederherstellung des gewählten Datenbereichs ausdrücklich bestätigen.',403);
                if($input['action']==='restore'&&(!is_int($expires)||$expires<time()||$expires>time()+600||!is_string($proof)||!hash_equals(nic_backup_restore_proof($c,$admin,$backup,$expires),$proof)))nic_fail('Bitte Sicherungsdatei erneut prüfen und Wiederherstellung bestätigen.',403);
                // The new single-request flow requires the same fresh, unused
                // authenticator code above, explicit confirmation and all of the
                // original integrity checks, under the exclusive restore lock.
                $snapshot=nic_backup_open($backup,$pass);
                nic_backup_init($db);
                $schema=nic_backup_schema($db);
                $snapshot=nic_backup_migrate($snapshot,$schema);
                nic_backup_validate($snapshot,$schema);
                nic_backup_require_scope($snapshot,$scope);
                nic_backup_assert_current_users($db,$snapshot,$admin['id']);
                nic_backup_assert_deletions($db,$snapshot);
                nic_maintenance_set(true);
                $before=nic_backup_snapshot($db);
                $after=nic_backup_combine($before,$snapshot);
                $recovery=nic_backup_save_recovery($before,$pass);
                nic_restore_journal($before,$after,$recovery);
                nic_backup_replace($db,$after,$scope);
                nic_audit($db,$admin['id'],'system-restore-complete');
                if(!unlink(nic_restore_journal_path()))throw new RuntimeException('Cannot close restore journal');
                nic_maintenance_set(false);
                nic_reply(['ok'=>true,'counts'=>$snapshot['tables']?array_map(static fn($v)=>$v['count'],$snapshot['tables']):[],'scope'=>$scope,'restoredCurrent'=>true,'recovery'=>$recovery]);
            }
            nic_fail('Unbekannter Sicherungsvorgang.');
        }catch(InvalidArgumentException $e){nic_fail($e->getMessage(),400);}
        catch(Throwable $e){error_log('ImmoCheck system backup failed: '.get_class($e));nic_fail('Sicherung oder Prüfung fehlgeschlagen. Keine unvollständige Sicherung verwenden.',409);}
    }
    // A personal backup is account-bound even across renewed sessions; the
    // confirmation proof is short-lived and tied to the checked file and current data.
    if($route==='account-backup'&&$method==='POST'){
        $u=nic_session($db,$c);nic_require_personal_settlement_actor($u);
        $owner=$input['owner']??null;$action=$input['action']??null;$pass=$input['passphrase']??null;
        if(!is_string($owner)||!hash_equals($u['id'],$owner))nic_fail('Benutzerkonto gewechselt.',409);
        if(!in_array($action,['export','validate','restore'],true)||!is_string($pass)||strlen($pass)<16||strlen($pass)>512)nic_fail('Bitte ein Sicherungspasswort mit mindestens 16 Zeichen angeben.');
        nic_limit($db,$c,'personal-backup',$owner,3600,15);
        nic_require_fresh_totp($db,$c,$u,$input['secondFactor']??null);
        nic_user_data_table($db);nic_user_documents_table($db);
        try{
            $backup=$input['backup']??null;
            $snapshot=$action==='export'?null:(is_array($backup)?nic_personal_backup_open($backup,$pass,$c,$owner):throw new InvalidArgumentException('Sicherungsdatei fehlt.'));
            $db->beginTransaction();
            if(!nic_query($db,"SELECT id FROM nic_users WHERE id=? AND status='active' AND verified_at IS NOT NULL FOR UPDATE",[$owner])->fetchColumn())throw new RuntimeException('Konto nicht verfügbar.');
            nic_assert_locked_owner($db,$c,$owner);
            $current=nic_personal_backup_read($db,$owner);
            if($action==='export'){
                nic_personal_backup_maps($current);
                $result=nic_personal_backup_snapshot($db,$c,$owner,$current);
                $db->commit();
                nic_reply(['backup'=>nic_personal_backup_pack($result,$pass)]);
            }
            [$data,$docs]=nic_personal_backup_guard($current,$snapshot);
            $fingerprint=nic_personal_backup_fingerprint($current);
            if($action==='validate'){
                $expires=time()+600;
                $proof=nic_personal_backup_proof($c,$owner,$backup,$fingerprint,$expires);
                $recovery=nic_personal_backup_snapshot($db,$c,$owner,$current);
                $db->commit();
                nic_reply(['ok'=>true,'createdAt'=>$snapshot['createdAt'],'dataCount'=>count(array_filter(array_keys($data),'nic_personal_backup_writable')),'documentCount'=>count($docs),'summary'=>nic_personal_backup_summary($data,$docs),'expires'=>$expires,'proof'=>$proof,'recovery'=>nic_personal_backup_pack($recovery,$pass)]);
            }
            $expires=$input['expires']??null;$proof=$input['proof']??null;
            if(($input['confirm']??null)!=='RESTORE OWN DATA'||!is_int($expires)||$expires<time()||$expires>time()+600||!is_string($proof)||!hash_equals(nic_personal_backup_proof($c,$owner,$backup,$fingerprint,$expires),$proof)){
                $db->rollBack();nic_fail('Deine Daten oder die Datei wurden seit der Prüfung verändert. Bitte erneut prüfen.',409);
            }
            nic_personal_backup_restore($db,$owner,$data,$docs);
            $db->commit();
            nic_reply(['ok'=>true]);
        }catch(InvalidArgumentException|JsonException $error){if($db->inTransaction())$db->rollBack();nic_fail($error instanceof InvalidArgumentException?$error->getMessage():'Ungültige Sicherungsdatei.');}
        catch(Throwable $error){if($db->inTransaction())$db->rollBack();error_log('ImmoCheck personal backup failed: '.get_class($error));nic_fail('Datensicherung oder Wiederherstellung fehlgeschlagen. Es wurden keine unvollständigen Daten übernommen.',409);}
    }
    // An account export is independent of calculator visibility restrictions.
    if($route==='account-export'&&$method==='POST'){
        $u=nic_session($db,$c);$owner=$input['owner']??null;$action=$input['action']??null;
        if(!is_string($owner)||!hash_equals($u['id'],$owner))nic_fail('Benutzerkonto gewechselt.',409);
        if($action==='manifest'){
            nic_limit($db,$c,'account-export',$owner,3600,10);
            nic_require_fresh_totp($db,$c,$u,$input['secondFactor']??null);
            nic_user_data_table($db);
            nic_user_documents_table($db);
            $profile=nic_query($db,'SELECT first_name,last_name,email,created_at,verified_at,role,status FROM nic_users WHERE id=?',[$owner])->fetch(PDO::FETCH_ASSOC);
            $data=nic_query($db,"SELECT namespace,revision,updated_at FROM nic_user_data WHERE user_id=? AND namespace<>'settlement-mail-oauth-connection' ORDER BY namespace",[$owner])->fetchAll(PDO::FETCH_ASSOC);
            $documents=nic_query($db,'SELECT kind,document_key,updated_at,OCTET_LENGTH(binary_data) AS bytes FROM nic_user_documents WHERE user_id=? ORDER BY kind,document_key',[$owner])->fetchAll(PDO::FETCH_ASSOC);
            // Short-lived authorization tied to the current session, not a bearer login.
            $expires=time()+600;$proof=nic_hash('export|'.$owner.'|'.$_COOKIE['__Host-nic_session'].'|'.$expires,$c);
            nic_reply(['profile'=>$profile,'data'=>$data,'documents'=>$documents,'expires'=>$expires,'proof'=>$proof]);
        }
        $expires=$input['expires']??null;$proof=$input['proof']??null;
        if(!is_int($expires)||$expires<time()||$expires>time()+600||!is_string($proof)||!hash_equals(nic_hash('export|'.$owner.'|'.$_COOKIE['__Host-nic_session'].'|'.$expires,$c),$proof))nic_fail('Exportfreigabe abgelaufen. Bitte neu starten.',403);
        if($action==='data'){
            $namespace=$input['namespace']??null;$revision=$input['revision']??null;
            if($namespace==='settlement-mail-oauth-connection')nic_fail('Dieser Datenbereich ist geschützt.',403);
            if(!is_string($namespace)||!preg_match('/^[a-z][a-z0-9_-]{0,63}$/D',$namespace)||!is_int($revision))nic_fail('Ungültiger Datenbereich.');
            $row=nic_query($db,'SELECT payload,revision,updated_at FROM nic_user_data WHERE user_id=? AND namespace=?',[$owner,$namespace])->fetch(PDO::FETCH_ASSOC);
            if(!$row||(int)$row['revision']!==$revision)nic_fail('Daten wurden geändert. Bitte Export neu starten.',409);
            nic_reply(['record'=>['namespace'=>$namespace,'revision'=>$revision,'updated_at'=>$row['updated_at'],'payload'=>json_decode($row['payload'],false,64,JSON_THROW_ON_ERROR)]]);
        }
        if($action==='document'){
            $kind=$input['kind']??null;$key=$input['key']??null;$updated=$input['updated_at']??null;
            if(!in_array($kind,['logos','attachments','pdfs','contactdocs','objectdocs'],true)||!is_string($key)||!preg_match('/^[a-zA-Z0-9_-]{1,64}$/D',$key)||!is_string($updated))nic_fail('Ungültiges Dokument.');
            $row=nic_query($db,'SELECT metadata,binary_data,binary_field,mime_type,updated_at FROM nic_user_documents WHERE user_id=? AND kind=? AND document_key=?',[$owner,$kind,$key])->fetch(PDO::FETCH_ASSOC);
            if(!$row||$row['updated_at']!==$updated)nic_fail('Dokument wurde geändert. Bitte Export neu starten.',409);
            nic_reply(['record'=>['kind'=>$kind,'key'=>$key,'updated_at'=>$row['updated_at'],'value'=>json_decode($row['metadata'],true,16,JSON_THROW_ON_ERROR),'binary'=>$row['binary_data']===null?null:base64_encode($row['binary_data']),'field'=>$row['binary_field'],'mime'=>$row['mime_type']]]);
        }
        nic_fail('Unbekannter Exportvorgang.');
    }
    // Private application data: the owner is always derived from the verified session.
    if ($route==='settlement-pdf-download' && $method==='POST') {
        $u=nic_session($db,$c);nic_require_personal_settlement_actor($u);
        nic_require_settlement_access($db,'app');
        nic_require_settlement_access($db,'download');
        if(($c['pdf_quota_enabled']??false)!==true)nic_fail('Die Kontingentprüfung beim PDF-Download ist noch deaktiviert.',409);
        $pdfId=$input['pdfId']??null;
        if(!is_string($pdfId)||!preg_match('/^[a-zA-Z0-9_-]{1,64}$/D',$pdfId))nic_fail('Ungültige PDF-ID.');
        $db->beginTransaction();
        try{
            nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$u['id']]);
            nic_assert_locked_owner($db,$c,$u['id']);
            $state=nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$u['id']])->fetchColumn();
            $archive= $state===false?[]:json_decode($state,true,64,JSON_THROW_ON_ERROR);
            $records=json_decode($archive['values']['nic-settlement-archive-v1']??'[]',true,64,JSON_THROW_ON_ERROR);
            $record=null;
            foreach($records as $candidate){
                if(($candidate['pdfId']??null)===$pdfId){$record=$candidate;break;}
            }
            if($record===null||nic_query($db,"SELECT 1 FROM nic_user_documents WHERE user_id=? AND kind='pdfs' AND document_key=? AND mime_type='application/pdf' AND binary_data IS NOT NULL",[$u['id'],$pdfId])->fetchColumn()===false)
                nic_fail('Gespeicherte Abrechnung nicht gefunden.',404);
            $billingPeriod=[];
            foreach(['unitId','year','periodStart','periodEnd'] as $field){
                if(!is_string($record[$field]??null)&&!is_int($record[$field]??null))nic_fail('Abrechnungszeitraum unvollständig.',409);
                $billingPeriod[]=(string)$record[$field];
            }
            if(!nic_fulfill_product_grant($db,$u['id'],'settlement',json_encode($billingPeriod,JSON_THROW_ON_ERROR)))
                nic_fail('Für diese Abrechnung ist kein Kontingent verfügbar.',409);
            $db->commit();
        }catch(Throwable $error){if($db->inTransaction())$db->rollBack();throw $error;}
        nic_reply(['ok'=>true]);
    }
    if ($route==='settlement-contact-migration' && $method==='POST') {
        $u=nic_session($db,$c);
        nic_require_settlement_access($db,'app');
        $owner=$input['owner']??null;$revision=$input['revision']??null;$action=$input['action']??null;
        if(!is_string($owner)||!hash_equals($u['id'],$owner))nic_fail('Benutzerkonto gewechselt.',409);
        if(!is_int($revision)||$revision<0||!in_array($action,['check','apply'],true))nic_fail('Ungültiger Migrationsvorgang.');
        if($action==='apply')nic_require_personal_settlement_actor($u);
        try{$result=nic_migrate_contact_state($db,$c,$owner,$revision,$action==='apply');}
        catch(InvalidArgumentException $error){nic_fail($error->getMessage());}
        catch(RuntimeException $error){nic_fail('Kontaktmigration nicht gespeichert. Bitte Datenstand und Anmeldung prüfen.',409);}
        nic_reply($result);
    }
    if ($route === 'user-documents' && $method === 'POST') {
        $u=nic_session($db,$c);nic_require_settlement_access($db,'app');
        $owner=$input['owner']??null;$kind=$input['kind']??null;$action=$input['action']??null;
        if(!is_string($owner)||!hash_equals($u['id'],$owner))nic_fail('Benutzerkonto gewechselt.',409);
        if(!in_array($kind,['logos','attachments','pdfs','contactdocs','objectdocs','migration'],true)||($kind==='migration')!==($action==='migrate'))nic_fail('Ungültiger Dokumentenbereich.');
        if(in_array($action,['write','migrate'],true))nic_require_personal_settlement_actor($u);
        $keyValid=static fn($key)=>is_string($key)&&preg_match('/^[a-zA-Z0-9_-]{1,64}$/D',$key);
        nic_user_documents_table($db);
        nic_user_data_table($db);
        if($action==='migrate'){
            nic_require_settlement_access($db,'import');
            $values=$input['values']??null;$operations=$input['documents']??null;
            if(!is_array($values)||!is_array($operations)||(!$values&&!$operations)||count($operations)>100)nic_fail('Ungültige Gastdaten.');
            $allowed=['nic-settlement-draft-v1','nic-settlement-draft-v1-backup-v1','nic-settlement-archive-v1','nic-settlement-letter-template-v1','nic-settlement-letter-format-v1','nic-settlement-custom-positions-v1','nic-settlement-import-logs-v1','nic-settlement-heating-catalog-v1','nic-settlement-statistics-v1'];
            foreach($values as $key=>$value)if(!is_string($key)||!is_string($value)||(!in_array($key,$allowed,true)&&!str_starts_with($key,'nic-import-map-v2:')))nic_fail('Ungültiger Gastdatenschlüssel.');
            foreach($operations as $op)
                if(!is_array($op)||($op['action']??null)!=='add'||!in_array($op['kind']??null,['logos','attachments','pdfs'],true))
                    nic_fail('Nur neue Gastdokumente können übernommen werden.');
            nic_validate_heating_values(['values'=>$values]);
            nic_validate_statistic_values(['values'=>$values]);
            nic_validate_settlement_term_ids(['values'=>$values]);
            $raw=$values['nic-settlement-draft-v1']??null;
            $contactState=is_string($raw)?json_decode($raw,true):null;
            if($raw!==null&&($contactState['contactVersion']??null)!==1)
                nic_fail('Gastentwurf enthält ein älteres Kontaktformat. Die Originaldaten bleiben erhalten.',409);
            if(($contactState['contactVersion']??null)===1){
                try{$guestDraft=nic_validate_versioned_contact_draft($raw);nic_validate_new_record_ids($guestDraft,null,['values'=>$values],[]);}
                catch(InvalidArgumentException $error){nic_fail($error->getMessage());}
            }
            foreach(nic_settlement_changed_rules(['values'=>$values],[]) as $rule)nic_require_settlement_access($db,$rule);
            nic_validate_settlement_meter_update($db,['values'=>$values],[]);
            nic_validate_settlement_financing_update($db,['values'=>$values],[],true);
            $payload=json_encode(['values'=>(object)$values],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
            if(strlen($payload)>3900000)nic_fail('Gastdaten zu groß.',413);
            $db->beginTransaction();
            try{
                if(!nic_query($db,"SELECT id FROM nic_users WHERE id=? AND status='active' FOR UPDATE",[$owner])->fetchColumn())throw new RuntimeException('Konto nicht verfügbar.');
                nic_assert_locked_owner($db,$c,$owner);
                if(nic_query($db,"SELECT revision FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$owner])->fetchColumn()!==false||nic_query($db,'SELECT 1 FROM nic_user_documents WHERE user_id=? LIMIT 1',[$owner])->fetchColumn()!==false)throw new RuntimeException('Persönliche Daten vorhanden.');
                nic_write_private_documents($db,$owner,$operations,null,is_array($contactState)?$contactState:[]);
                nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,?,?)',[$owner,'settlement-state',$payload,1,nic_now()]);
                $db->commit();
            }catch(InvalidArgumentException $e){$db->rollBack();nic_fail($e->getMessage());}
            catch(Throwable $e){$db->rollBack();nic_fail('Übernahme abgebrochen. Persönliche Daten vorhanden oder Speicherung fehlgeschlagen.',409);}
            nic_reply(['ok'=>true,'revision'=>1]);
        }
        if($kind==='pdfs'){
            if($action==='write'){nic_require_settlement_access($db,'reports');nic_require_settlement_access($db,'step5');}
            else {
                $settings=nic_auth_settings($db);
                if(!array_filter(['view','print','download','share'],static fn($rule)=>nic_settlement_access($settings,$rule,true)))
                    nic_fail('Diese Funktion ist deaktiviert.',403);
            }
        }
        if($kind==='logos'&&$action==='write')nic_require_settlement_access($db,'settings');
        if($kind==='attachments')nic_require_settlement_access($db,'billing');
        if($kind==='contactdocs')nic_require_settlement_access($db,'contacts');
        if($kind==='objectdocs')nic_require_settlement_access($db,'objects');
        if($action==='check-deleted'){
            $keys=$input['keys']??null;
            if(!is_array($keys)||!array_is_list($keys)||count($keys)>100||array_filter($keys,static fn($key)=>!nic_document_key_valid($key)))
                nic_fail('Ungültige Dokumentenschlüssel.');
            $deleted=nic_document_tombstones($db,$owner)[$kind]??[];
            nic_reply(['keys'=>array_values(array_filter($keys,static fn($key)=>isset($deleted[$key])))]);
        }
        if($action==='list'){
            if($kind==='contactdocs'&&array_key_exists('contactId',$input)){
                $contact=$input['contactId'];
                if(!$keyValid($contact))nic_fail('Ungültige Kontaktkennung.');
                $rows=nic_query($db,"SELECT metadata FROM nic_user_documents
                    WHERE user_id=? AND kind='contactdocs'
                    AND BINARY JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.contactId'))=BINARY ? ORDER BY document_key",[$owner,$contact])->fetchAll(PDO::FETCH_COLUMN);
                nic_reply(['records'=>array_map(static fn($meta)=>json_decode($meta,true,16,JSON_THROW_ON_ERROR),$rows)]);
            }
            if($kind==='objectdocs'&&array_key_exists('objectId',$input)){
                $object=$input['objectId'];
                if(!nic_document_object_id_valid($object))nic_fail('Ungültige Objektkennung.');
                $rows=nic_query($db,"SELECT metadata FROM nic_user_documents
                    WHERE user_id=? AND kind='objectdocs'
                    AND BINARY JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.objectId'))=BINARY ? ORDER BY document_key",[$owner,$object])->fetchAll(PDO::FETCH_COLUMN);
                nic_reply(['records'=>array_map(static fn($meta)=>json_decode($meta,true,16,JSON_THROW_ON_ERROR),$rows)]);
            }
            $keys=nic_query($db,'SELECT document_key FROM nic_user_documents WHERE user_id=? AND kind=? ORDER BY document_key',[$owner,$kind])->fetchAll(PDO::FETCH_COLUMN);
            nic_reply(['keys'=>$keys]);
        }
        if($action==='get'){
            if($kind==='objectdocs')nic_require_settlement_access($db,'download');
            $key=$input['key']??null;if(!$keyValid($key))nic_fail('Ungültiger Dokumentenschlüssel.');
            $row=nic_query($db,'SELECT metadata,binary_data,binary_field,mime_type FROM nic_user_documents WHERE user_id=? AND kind=? AND document_key=?',[$owner,$kind,$key])->fetch(PDO::FETCH_ASSOC);
            nic_reply(['record'=>$row?['value'=>json_decode($row['metadata'],true,16,JSON_THROW_ON_ERROR),'binary'=>$row['binary_data']===null?null:base64_encode($row['binary_data']),'field'=>$row['binary_field'],'mime'=>$row['mime_type']]:null]);
        }
        if($action!=='write'||!is_array($input['operations']??null)||count($input['operations'])>100)nic_fail('Ungültiger Dokumentenvorgang.');
        $db->beginTransaction();
        try{
            if(!nic_query($db,"SELECT id FROM nic_users WHERE id=? AND status='active' FOR UPDATE",[$owner])->fetchColumn())throw new RuntimeException('Konto nicht verfügbar.');
                nic_assert_locked_owner($db,$c,$owner);
            nic_write_private_documents($db,$owner,$input['operations'],$kind);
            $db->commit();
        }catch(InvalidArgumentException $e){$db->rollBack();nic_fail($e->getMessage());}
        catch(Throwable $e){$db->rollBack();error_log('ImmoCheck private document transaction failed');nic_fail('Dokumente konnten nicht gespeichert werden.',409);}
        nic_reply(['ok'=>true]);
    }
    if ($route === 'user-data') {
        $u = nic_session($db, $c);
        // Expected owner is only a precondition, never the source of authorization.
        // Prevent a shared cookie changing between the client's /me check and this request.
        $expectedOwner = $_GET['owner'] ?? '';
        if (!is_string($expectedOwner) || !hash_equals($u['id'], $expectedOwner)) nic_fail('Benutzerkonto hat sich geändert. Bitte neu laden.',409);
        $namespace = $_GET['namespace'] ?? '';
        if (!is_string($namespace) || !preg_match('/^[a-z][a-z0-9_-]{0,63}$/D', $namespace)) nic_fail('Ungültiger Datenbereich.');
        if(str_starts_with($namespace,'settlement-')){
            if($method!=='GET')nic_require_personal_settlement_actor($u);
            nic_require_settlement_access($db,'app');
        }
        if(in_array($namespace,['settlement-mail-oauth-connection',NIC_DOCUMENT_DELETIONS],true))nic_fail('Dieser Datenbereich ist geschützt.',403);
        if($method!=='GET'&&(str_starts_with($namespace,'settlement-mail-log-')||$namespace==='settlement-mail-reply'))nic_fail('Geschützte E-Mail-Daten können hier nicht geändert werden.',403);
        // Idempotent migration for already installed instances.
        nic_user_data_table($db);
        if ($method === 'GET') {
            $row = nic_query($db, 'SELECT payload,revision FROM nic_user_data WHERE user_id=? AND namespace=?', [$u['id'],$namespace])->fetch(PDO::FETCH_ASSOC);
            nic_reply(['payload'=>$row ? json_decode($row['payload'],false,64,JSON_THROW_ON_ERROR) : null,'revision'=>$row ? (int)$row['revision'] : 0]);
        }
        $revision = $input['revision'] ?? null;
        if (!is_int($revision) || $revision < 0 || !array_key_exists('payload',$input) || !is_array($input['payload'])) nic_fail('Ungültige Speicherdaten.');
        if($namespace==='settlement-state'){
            nic_validate_heating_values($input['payload']);
            nic_validate_statistic_values($input['payload']);
            nic_validate_settlement_term_ids($input['payload']);
            unset($input['payload']['deletedContacts'],$input['payload']['deletedMasterRecords']);
            $draftRaw=$input['payload']['values']['nic-settlement-draft-v1']??null;
            $draftVersion=is_string($draftRaw)?(json_decode($draftRaw,true)['contactVersion']??null):null;
            $versionedDraft=null;
            nic_user_documents_table($db);
            if($draftVersion===1){
                try{$versionedDraft=nic_validate_versioned_contact_draft($draftRaw);}
                catch(InvalidArgumentException $error){nic_fail($error->getMessage());}
            }
        }
        if($namespace==='account-preferences'){
            $prefs=$input['payload'];
            if(array_diff(array_keys($prefs),['confirmDownloads','showFullName'])||!is_bool($prefs['confirmDownloads']??null)||!is_bool($prefs['showFullName']??null))nic_fail('Ungültige persönliche Einstellungen.');
        }
        $payload = json_encode($input['payload'],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
        $deletedContacts=[];$deletedMasterRecords=[];
        $db->beginTransaction();
        // Serialize saves and account deletion for this owner, including initial inserts.
        $owner = nic_query($db,'SELECT id FROM nic_users WHERE id=? AND status=\'active\' AND verified_at IS NOT NULL FOR UPDATE',[$u['id']])->fetchColumn();
        if (!$owner) { $db->rollBack(); nic_fail('Konto nicht verfügbar.',401); }
        nic_assert_locked_owner($db,$c,$u['id']);
        $stored = nic_query($db,'SELECT revision,payload FROM nic_user_data WHERE user_id=? AND namespace=? FOR UPDATE',[$u['id'],$namespace])->fetch(PDO::FETCH_ASSOC);
        $current=$stored===false?false:$stored['revision'];
        if ((int)$current !== $revision) { $db->rollBack(); nic_fail('Daten wurden zwischenzeitlich geändert. Bitte neu laden.',409); }
        if($namespace==='settlement-state'){
            $previous=$stored===false?[]:json_decode($stored['payload'],true,64,JSON_THROW_ON_ERROR);
            $previousDraft=$previous['values']['nic-settlement-draft-v1']??null;
            $oldDraftState=is_string($previousDraft)?json_decode($previousDraft,true):[];
            $oldVersion=$oldDraftState['contactVersion']??null;
            if(!empty($oldDraftState['followUpDrafts'])&&!property_exists($versionedDraft??new stdClass(),'followUpDrafts')){
                $db->rollBack();nic_fail('Folgejahresentwürfe dürfen nicht durch eine ältere Anwendung überschrieben werden. Bitte neu laden.',409);
            }
            $newVersion=$draftVersion;
            if($previousDraft===null&&$draftRaw!==null&&$newVersion!==1){$db->rollBack();nic_fail('Neue Kontakte benötigen eindeutige Kennungen. Bitte aktualisierte Anwendung öffnen.',409);}
            $allowInitial=$previousDraft===null&&$newVersion===1;
            if($oldVersion!==$newVersion&&!$allowInitial){
                $db->rollBack();
                nic_fail('Das Kontaktformat hat sich geändert. Bitte aktualisierte Anwendung öffnen.',409);
            }
            if($versionedDraft!==null){
                try{nic_validate_new_record_ids($versionedDraft,is_string($previousDraft)?nic_contact_migration_json($previousDraft,'Abrechnungsentwurf'):null,$input['payload'],$previous);}
                catch(InvalidArgumentException $error){$db->rollBack();nic_fail($error->getMessage());}
            }
            foreach(nic_settlement_changed_rules($input['payload'],$previous) as $rule)nic_require_settlement_access($db,$rule);
            nic_validate_settlement_meter_update($db,$input['payload'],$previous);
            nic_validate_settlement_financing_update($db,$input['payload'],$previous);
            if(($previous['values']['nic-settlement-archive-v1']??null)!==($input['payload']['values']['nic-settlement-archive-v1']??null)){
                try{nic_document_archive_guard($input['payload'],nic_document_tombstones($db,$u['id']));}
                catch(InvalidArgumentException $error){$db->rollBack();nic_fail($error->getMessage());}
            }
            if($versionedDraft===null&&is_string($previousDraft)&&is_string($draftRaw)){
                try{
                    $oldDraft=json_decode($previousDraft,true,64,JSON_THROW_ON_ERROR);
                    $newDraft=json_decode($draftRaw,true,64,JSON_THROW_ON_ERROR);
                    if(($oldDraft['modelVersion']??null)===2&&($newDraft['modelVersion']??null)===2){
                        $objectIds=static function(array $draft): array {
                            $ids=[];
                            foreach($draft['objects']??[] as $record)
                                if(is_string($record['id']??null))$ids[$record['id']]=true;
                            return $ids;
                        };
                        nic_remove_object_documents($db,$u['id'],array_diff_key($objectIds($oldDraft),$objectIds($newDraft)));
                    }
                }catch(Throwable $error){$db->rollBack();nic_fail('Objektdokumente konnten nicht gelöscht werden.');}
            }
            if($versionedDraft!==null){
                try{
                    $deletedContacts=nic_settlement_contact_deletions($db,$u['id'],$previous,$input['payload'],$versionedDraft);
                    if(($versionedDraft->modelVersion??null)===2)
                        $deletedMasterRecords=nic_settlement_master_deletions($db,$u['id'],$previous,$input['payload'],$versionedDraft);
                }catch(InvalidArgumentException $error){$db->rollBack();nic_fail($error->getMessage());}
                if($deletedContacts)$input['payload']['deletedContacts']=$deletedContacts;
                if($deletedMasterRecords)$input['payload']['deletedMasterRecords']=$deletedMasterRecords;
                if($deletedContacts||$deletedMasterRecords)$payload=json_encode($input['payload'],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
            }
        }
        $next = $revision + 1;
        if ($current === false) nic_query($db,'INSERT INTO nic_user_data(user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,?,?)',[$u['id'],$namespace,$payload,$next,nic_now()]);
        else nic_query($db,'UPDATE nic_user_data SET payload=?,revision=?,updated_at=? WHERE user_id=? AND namespace=?',[$payload,$next,nic_now(),$u['id'],$namespace]);
        $db->commit();
        nic_reply(['ok'=>true,'revision'=>$next,...($deletedContacts?['deletedContacts'=>$deletedContacts]:[]),
            ...($deletedMasterRecords?['deletedMasterRecords'=>$deletedMasterRecords]:[])]);
    }
    if ($route === 'media-upload' && $method === 'POST') {
        if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'multipart/form-data')) nic_fail('Multipart-Upload erforderlich.',415);
        $length=(int)($_SERVER['CONTENT_LENGTH']??0); if($length>5*1024*1024+65536)nic_fail('Datei darf höchstens 5 MB groß sein.',413);
        $admin=nic_admin($db,$c);
        $upload=$_FILES['file']??null;$id=$_POST['id']??'';
        if(!is_array($upload)||!is_string($id)||!preg_match('/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iD',$id))nic_fail('Datei oder Datei-ID fehlt.');if(($upload['error']??UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK){$uploadError=(int)($upload['error']??0);nic_fail(in_array($uploadError,[UPLOAD_ERR_INI_SIZE,UPLOAD_ERR_FORM_SIZE],true)?'Datei darf höchstens 5 MB groß sein.':'Datei konnte nicht hochgeladen werden.',413);}
        $size=(int)($upload['size']??0);$tmp=$upload['tmp_name']??'';
        if($size<1||$size>5*1024*1024||!is_string($tmp)||!is_uploaded_file($tmp))nic_fail('Datei darf höchstens 5 MB groß sein.',413);
        $name=basename(str_replace('\\','/',(string)($upload['name']??'Datei')));$name=trim(preg_replace('/[\\x00-\\x1f\\x7f]/u','',$name)??'Datei');
        if($name===''||strlen($name)>255||!preg_match('//u',$name))nic_fail('Ungültiger Dateiname.');
        $finfo=new finfo(FILEINFO_MIME_TYPE);$mime=$finfo->file($tmp);$type='';
        if(in_array($mime,['image/jpeg','image/png','image/webp'],true)){
            $image=@getimagesize($tmp);if($image===false||$image[0]>10000||$image[1]>10000||$image[0]*$image[1]>50000000)nic_fail('Ungültige oder zu große Bildabmessungen.');
            if(($image['mime']??'')!==$mime)nic_fail('Bildformat konnte nicht bestätigt werden.');$type='image';
        }elseif($mime==='application/pdf'){
            $handle=fopen($tmp,'rb');$signature=$handle?fread($handle,5):'';if($handle)fclose($handle);if($signature!=='%PDF-')nic_fail('Ungültige PDF-Datei.');$type='pdf';
        }else nic_fail('Erlaubt sind PNG, JPG, WebP und PDF.',415);
        $bytes=file_get_contents($tmp);if($bytes===false||strlen($bytes)!==$size)nic_fail('Datei konnte nicht gelesen werden.');
        nic_media_table($db);
        // Audit targets are 32-character IDs. A media UUID uses the same
        // 128 bits with separators, so store its reversible compact form.
        // A failed audit must roll back the file, not leave orphan media.
        $db->beginTransaction();
        try{
            nic_query($db,'INSERT INTO nic_media(id,name,mime_type,file_data,size_bytes,uploaded_by,created_at) VALUES (?,?,?,?,?,?,?)',[$id,$name,$mime,$bytes,$size,$admin['id'],nic_now()]);
            nic_audit($db,$admin['id'],'media_upload',strtolower(str_replace('-','',$id)));
            $db->commit();
        }catch(Throwable $error){if($db->inTransaction())$db->rollBack();throw $error;}
        nic_reply(['media'=>['id'=>$id,'name'=>$name,'type'=>$type,'size'=>$size]]);
    }
    if ($route === 'media' && $method === 'GET') {
        $id=$_GET['id']??'';if(!is_string($id)||!preg_match('/^[a-f0-9-]{36}$/iD',$id))nic_fail('Datei nicht gefunden.',404);
        $settingsRow=nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn();
        $settings=$settingsRow?json_decode($settingsRow,true,16,JSON_THROW_ON_ERROR):[];
        $published=isset($settings['mediaLibrary'][$id]);
        if(!$published && (nic_session($db,$c,false)['role']??null)!=='admin')nic_fail('Datei nicht gefunden.',404);
        nic_media_table($db);$media=nic_query($db,'SELECT name,mime_type,file_data,size_bytes FROM nic_media WHERE id=?',[$id])->fetch(PDO::FETCH_ASSOC);
        if(!$media)nic_fail('Datei nicht gefunden.',404);
        $extensions=['application/pdf'=>'pdf','image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp'];
        $extension=$extensions[$media['mime_type']]??null;if(!$extension)nic_fail('Dateiformat nicht unterstützt.',415);
        header('Content-Type: '.$media['mime_type']);header('Content-Length: '.(int)$media['size_bytes']);header('Cache-Control: '.($published?'public, max-age=3600':'private, no-store'));header('Vary: Cookie');header('Content-Disposition: inline; filename="media-'.$id.'.'.$extension.'"');header('X-Content-Type-Options: nosniff');
        echo $media['file_data'];exit;
    }
    if ($route === 'health' && $method === 'GET') {
        $ready = false;
        try { $ready = (bool)nic_query($db, 'SELECT id FROM nic_settings WHERE id=1')->fetchColumn(); } catch (PDOException) {}
        nic_reply(['ok'=>true,'ready'=>$ready,'version'=>'8.360','usersImportVersion'=>1,'settingsVisibilityVersion'=>1,'privateStorageVersion'=>1,'totpRecoveryVersion'=>1,'settlementMailVersion'=>function_exists('nic_send_message') ? 1 : 0]);
    }
    if ($route === 'setup' && $method === 'POST') {
        if (!is_string($input['key'] ?? null) || !hash_equals($c['setup_key'], $input['key'])) nic_fail('Einrichtungsschlüssel ungültig.', 403);
        // Database advisory lock prevents simultaneous first-admin bootstraps.
        if ((int)nic_query($db,"SELECT GET_LOCK('nic_initial_setup',5)")->fetchColumn()!==1) nic_fail('Einrichtung läuft bereits.',409);
        try {
            nic_ensure_schema($db);
            if (nic_query($db, 'SELECT id FROM nic_settings WHERE id=1')->fetchColumn()) nic_fail('Die Einrichtung wurde bereits abgeschlossen.', 409);
            $admin = $c['admin']; $email=nic_email($admin['email']);$first=nic_name($admin['first_name']);$last=nic_name($admin['last_name']);
            $initial=nic_clean_settings(json_decode(file_get_contents(__DIR__.'/initial-settings.json'),true,16,JSON_THROW_ON_ERROR));
            $initial['access']=['calculators'=>true,'pdfDownload'=>true,'pdfShare'=>true];
            $db->beginTransaction();$id=bin2hex(random_bytes(16));
            nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,created_at) VALUES (?,?,?,?,\'admin\',?)',[$id,$email,$first,$last,nic_now()]);
            nic_query($db,'INSERT INTO nic_settings(id,payload,revision,updated_by,updated_at) VALUES (1,?,1,?,?)',[json_encode($initial,JSON_THROW_ON_ERROR),$id,nic_now()]);
            nic_audit($db,$id,'setup');$db->commit();
        } finally { nic_query($db,"SELECT RELEASE_LOCK('nic_initial_setup')"); }
        nic_reply(['ok'=>true]);
    }
    if ($route==='demo-template' && $method==='GET') {
        $row=nic_query($db,'SELECT payload,revision,updated_at FROM nic_settings WHERE id=2')->fetch(PDO::FETCH_ASSOC);
        nic_reply(['revision'=>$row?(int)$row['revision']:0,'values'=>$row?json_decode($row['payload'],true,16,JSON_THROW_ON_ERROR):null,
            'updatedAt'=>$row?str_replace(' ','T',$row['updated_at']).'Z':null]);
    }
    if ($route==='demo-template' && $method==='POST') {
        $admin=nic_admin($db,$c);
        if(!is_string($input['owner']??null)||!hash_equals($admin['id'],$input['owner']))nic_fail('Benutzerkonto gewechselt.',409);
        if(($input['confirmPublic']??null)!==true||!is_int($input['revision']??null)||$input['revision']<0)nic_fail('Bitte die öffentliche Veröffentlichung bestätigen.');
        $values=nic_demo_template_values($input['values']??null);
        $db->beginTransaction();
        // Lock the canonical settings row to serialize first publication too.
        nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
        $current=nic_query($db,'SELECT revision FROM nic_settings WHERE id=2 FOR UPDATE')->fetchColumn();
        $revision=$current===false?0:(int)$current;
        if($input['revision']!==$revision){$db->rollBack();nic_fail('Die Demodaten wurden inzwischen geändert. Bitte erneut prüfen.',409);}
        $payload=json_encode($values,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
        $now=nic_now();
        nic_query($db,'INSERT INTO nic_settings(id,payload,revision,updated_by,updated_at) VALUES (2,?,?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),revision=VALUES(revision),updated_by=VALUES(updated_by),updated_at=VALUES(updated_at)',[$payload,$revision+1,$admin['id'],$now]);
        nic_audit($db,$admin['id'],'demo-template-publish');$db->commit();
        nic_reply(['ok'=>true,'revision'=>$revision+1,'updatedAt'=>str_replace(' ','T',$now).'Z']);
    }
    if ($route==='settings' && $method==='GET') {
        $row=nic_query($db,'SELECT payload,revision FROM nic_settings WHERE id=1')->fetch(PDO::FETCH_ASSOC);
        if (!$row) nic_fail('Die Einrichtung ist noch nicht abgeschlossen.',503);
        nic_reply(['settings'=>json_decode($row['payload'],true,16,JSON_THROW_ON_ERROR),'revision'=>(int)$row['revision'],'authControlsVersion'=>1,'contentSectionsVersion'=>1,'totpRequiredReady'=>($c['totp_required_ready']??false)===true]);
    }
    if ($route==='me' && $method==='GET') {
        $u=nic_session($db,$c,false);
        if($maintenance&&($u['role']??null)!=='admin')$u=null;
        nic_html_admin_cookie($c,$u);
        if($u&&!$maintenance)$u['mailReplyTo']=nic_mail_reply_address($db,$u);
        $response=['user'=>$u,'csrf'=>$u?nic_hash('csrf|'.$_COOKIE['__Host-nic_session'],$c):null,'maintenance'=>$maintenance];
        if(!$maintenance)$response['demoTemplateVersion']=1;
        if(!$maintenance)
            $response['settlementContactMigrationReady']=true;
        if($u&&!$maintenance){
            $response['settlementMailPersonalReplyReady']=true;
            $settings=json_decode(nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn(),true,16,JSON_THROW_ON_ERROR);
            if(nic_mail_access($settings,'account',true)&&nic_settlement_access($settings,'share',true)){
                $providers=[];
                foreach(['google','microsoft'] as $name){
                    $provider=nic_mail_oauth_provider($c,$name);
                    if($provider&&nic_mail_account_policy($c,$u['id'],$name,$u['mailReplyTo'])['deliveryReady'])$providers[$name]=$provider['label'];
                }
                $response['settlementMailOAuthProviders']=$providers;
                $connection=nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-mail-oauth-connection'",[$u['id']])->fetchColumn();
                $grant=is_string($connection)?json_decode($connection,true,8,JSON_THROW_ON_ERROR):[];
                if(($grant['transport']??null)!=='smtp'&&isset($providers[$grant['provider']??''])&&($grant['email']??null)===$u['mailReplyTo']){
                    $response['settlementMailOAuthConnection']=[
                        'provider'=>$grant['provider'],'email'=>$grant['email'],
                        ...nic_mail_account_policy($c,$u['id'],$grant['provider'],$grant['email']),
                    ];
                }
            }
        }
        nic_reply($response);
    }
    if(in_array($route,['settlement-mail-oauth','settlement-mail-oauth-return'],true)){
        $callback=$route==='settlement-mail-oauth-return';
        if($method!==($callback?'GET':'POST'))nic_fail('Methode nicht erlaubt.',405);
        $u=nic_session($db,$c);
        // Narrow exception: the explicitly authenticated administrator can
        // configure only their own mail connection. POST requests require
        // the matching owner precondition; callback state is already signed
        // to the session and owner and consumed once below.
        if($u['role']==='admin'){
            $admin=nic_admin($db,$c);
            if(!hash_equals($admin['id'],$u['id'])||(!$callback&&(!is_string($input['adminSettingsOwner']??null)||!hash_equals($admin['id'],$input['adminSettingsOwner']))))nic_fail('Administratorkonto gewechselt.',409);
        }else nic_require_personal_settlement_actor($u);
        nic_require_settlement_access($db,'share');
        $settings=json_decode(nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn(),true,16,JSON_THROW_ON_ERROR);
        if(!nic_mail_access($settings,'account',true))nic_fail('Eigenes E-Mail-Konto verbinden ist deaktiviert.',403);
        if($callback||($input['action']??null)!=='disconnect')nic_require_settlement_access($db,'settings');
        if(($input['action']??null)==='disconnect'&&!$callback){
            nic_query($db,"DELETE FROM nic_user_data WHERE user_id=? AND namespace='settlement-mail-oauth-connection'",[$u['id']]);
            nic_reply(['ok'=>true]);
        }
        if(!$callback&&array_key_exists('action',$input))nic_fail('Diese Aktion wird für eigene E-Mail-Konten nicht unterstützt.',400);
        $session=$_COOKIE['__Host-nic_session'];
        if(!$callback){
            $providerName=$input['provider']??null;
            $provider=is_string($providerName)?nic_mail_oauth_provider($c,$providerName):null;
            if(!$provider||!nic_mail_account_policy($c,$u['id'],$providerName,nic_mail_reply_address($db,$u))['deliveryReady'])nic_fail('Dieser E-Mail-Anbieter ist noch nicht für dieses Konto freigegeben.',503);
            nic_limit($db,$c,'settlement-oauth-start',$u['id'],600,5);
            $id=bin2hex(random_bytes(32));
            $state=$providerName.'.'.$id;
            $hash=nic_mail_oauth_state($c,$u['id'],$session,$state);
            nic_query($db,'INSERT INTO nic_challenges (id,user_id,code_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[$id,$u['id'],$hash,nic_now(600),nic_now()]);
            $verifier=nic_mail_oauth_verifier($c,$u['id'],$session,$state);
            $challenge=rtrim(strtr(base64_encode(hash('sha256',$verifier,true)),'+/','-_'),'=');
            $query=['client_id'=>$provider['client_id'],'redirect_uri'=>$provider['redirect_uri'],'response_type'=>'code',
                'scope'=>$provider['scope'],'state'=>$state,'code_challenge'=>$challenge,'code_challenge_method'=>'S256','prompt'=>'select_account'];
            if($providerName==='google'){$query['access_type']='offline';$query['prompt']='consent select_account';}
            nic_reply(['ok'=>true,'authorizationUrl'=>$provider['authorize'].'?'.http_build_query($query,'','&',PHP_QUERY_RFC3986)]);
        }
        header('Referrer-Policy: no-referrer');
        $state=$_GET['state']??null;
        $code=$_GET['code']??null;
        if(!is_string($state)||!preg_match('/\A(google|microsoft)\.([a-f0-9]{64})\z/',$state,$matches))nic_fail('OAuth-Anfrage ungültig oder abgelaufen.',400);
        [$unused,$providerName,$id]=$matches;
        $provider=nic_mail_oauth_provider($c,$providerName);
        if(!$provider||!nic_mail_account_policy($c,$u['id'],$providerName,nic_mail_reply_address($db,$u))['deliveryReady'])nic_fail('Dieser E-Mail-Anbieter ist noch nicht für dieses Konto freigegeben.',503);
        $hash=nic_mail_oauth_state($c,$u['id'],$session,$state);
        $used=nic_query($db,'DELETE FROM nic_challenges WHERE id=? AND user_id=? AND code_hash=? AND expires_at>?',[$id,$u['id'],$hash,nic_now()]);
        if($used->rowCount()!==1)nic_fail('OAuth-Anfrage ungültig oder abgelaufen.',400);
        if(!is_string($code)||strlen($code)<1||strlen($code)>4096)nic_fail('Die Anmeldung beim E-Mail-Anbieter wurde nicht abgeschlossen.',400);
        $origin=substr($provider['redirect_uri'],0,-strlen('/api/index.php/mail-oauth-return'));
        try{
            $tokens=nic_mail_oauth_json($provider['token'],['grant_type'=>'authorization_code','code'=>$code,
                'client_id'=>$provider['client_id'],'client_secret'=>$provider['client_secret'],'redirect_uri'=>$provider['redirect_uri'],
                'code_verifier'=>nic_mail_oauth_verifier($c,$u['id'],$session,$state)]);
            if(!is_string($tokens['access_token']??null)||!is_string($tokens['refresh_token']??null))throw new RuntimeException('OAuth tokens incomplete.');
            $scopes=explode(' ',is_string($tokens['scope']??null)?$tokens['scope']:'');
            $sendScopes=$providerName==='google'?['https://www.googleapis.com/auth/gmail.send']:['Mail.Send','https://graph.microsoft.com/Mail.Send'];
            if(!array_intersect($sendScopes,$scopes))nic_fail('Die Versandberechtigung wurde beim Anbieter nicht erteilt.',403);

            $profile=nic_mail_oauth_json($provider['profile'],null,$tokens['access_token']);
            $address=$providerName==='google'?(($profile['email_verified']??false)===true?($profile['email']??null):null):($profile['mail']??$profile['userPrincipalName']??null);
            $email=nic_mail_reply_address($db,$u);
            if(!is_string($address)||strcasecmp($address,$email)!==0)nic_fail('Das Mailkonto muss der bestätigten Antwortadresse entsprechen.',403);
            $encrypted=nic_mail_oauth_encrypt($c,$u['id'],$providerName,$email,['refresh_token'=>$tokens['refresh_token']]);
            nic_query($db,"INSERT INTO nic_user_data (user_id,namespace,payload,revision,updated_at) VALUES (?,'settlement-mail-oauth-connection',?,1,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),revision=revision+1,updated_at=VALUES(updated_at)",
                [$u['id'],json_encode($encrypted,JSON_THROW_ON_ERROR),nic_now()]);
        }catch(Throwable $e){nic_fail('Die Verbindung mit dem E-Mail-Anbieter konnte nicht bestätigt werden.',502);}
        header('Location: '.$origin.'/nebenkostenabrechnung/?mailOAuth=connected',true,303);
        exit;
    }
    if ($route==='settlement-mail-address' && $method==='POST') {
        $u=nic_session($db,$c);
        if($u['role']==='admin'&&in_array($input['action']??null,['request','verify'],true)){
            $admin=nic_admin($db,$c);
            if(!hash_equals($admin['id'],$u['id'])||!is_string($input['adminSettingsOwner']??null)||!hash_equals($admin['id'],$input['adminSettingsOwner']))nic_fail('Administratorkonto gewechselt.',409);
        }else nic_require_personal_settlement_actor($u);
        nic_require_settlement_access($db,'share');
        $settings=nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn();
        nic_require_settlement_access($db,'settings');
        if(!nic_mail_access(json_decode($settings,true,16,JSON_THROW_ON_ERROR),'central',true))nic_fail('Der zentrale E-Mail-Versand ist deaktiviert.',403);
        $action=$input['action']??null;
        if($action==='test'){
            $replyTo=nic_mail_reply_address($db,$u);
            if(($input['expectedReplyTo']??null)!==$replyTo)nic_fail('Die Antwortadresse wurde geändert. Bitte öffne den Versanddialog erneut.',409);
            nic_limit($db,$c,'settlement-mail-test-account',$u['id'],3600,3);
            nic_limit($db,$c,'settlement-mail-test-recipient',$replyTo,3600,5);
            nic_limit($db,$c,'settlement-mail-test-ip',$_SERVER['REMOTE_ADDR']??'',3600,15);
            try {
                nic_send_message($c['smtp'],$replyTo,'Neustart ImmoCheck – Test-E-Mail',
                    "Dies ist eine Test-E-Mail von Neustart ImmoCheck. Sie enthält keine Mieterabrechnung und keine Anhänge.",null,[
                        'fromName'=>trim($u['first_name'].' '.$u['last_name']) ?: $c['smtp']['from_name'],
                        'replyTo'=>$replyTo,
                    ]);
            } catch(Throwable $e){
                nic_fail('Der Mailserver hat den Testversand nicht bestätigt. Bitte prüfe zunächst dein Postfach.',502);
            }
            nic_reply(['ok'=>true,'smtpAccepted'=>true]);
        }
        $email=nic_email($input['email']??null);
        $session=$_COOKIE['__Host-nic_session'];
        $id=nic_mail_challenge_id($c,$u['id'],$session,$email);
        if($action==='request'){
            if($email===$u['email'])nic_reply(['ok'=>true,'alreadyVerified'=>true]);
            nic_limit($db,$c,'settlement-reply-request',$u['id'],3600,4);
            nic_limit($db,$c,'settlement-reply-address',$email,3600,4);
            nic_limit($db,$c,'settlement-reply-ip',$_SERVER['REMOTE_ADDR']??'',3600,20);
            $code=(string)random_int(100000,999999);
            $hash=nic_hash('settlement-reply-code|'.$id.'|'.$code,$c);
            nic_query($db,'INSERT INTO nic_challenges (id,user_id,code_hash,attempts,expires_at,created_at) VALUES (?,?,?,0,?,?) ON DUPLICATE KEY UPDATE code_hash=VALUES(code_hash),attempts=0,expires_at=VALUES(expires_at),created_at=VALUES(created_at)',
                [$id,$u['id'],$hash,nic_now(600),nic_now()]);
            try { nic_send_message($c['smtp'],$email,'ImmoCheck-Bestätigungscode für deine Antwortadresse',"Dein Bestätigungscode lautet: $code\n\nEr gilt zehn Minuten."); }
            catch(Throwable $e){
                nic_query($db,'DELETE FROM nic_challenges WHERE id=? AND code_hash=?',[$id,$hash]);
                nic_fail('Der Versand des Bestätigungscodes konnte nicht bestätigt werden.',502);
            }
            nic_reply(['ok'=>true]);
        }
        if($action!=='verify')nic_fail('Unbekannte Aktion.');
        $code=$input['code']??null;
        if($email!==$u['email']&&(!is_string($code)||!preg_match('/\A[0-9]{6}\z/',$code)))nic_fail('Bitte einen sechsstelligen Bestätigungscode eingeben.');
        nic_limit($db,$c,'settlement-reply-verify',$u['id'],600,15);
        $db->beginTransaction();
        nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$u['id']]);
        nic_assert_locked_owner($db,$c,$u['id']);
        if($email!==$u['email']){
            $challenge=nic_query($db,'SELECT code_hash,attempts,expires_at FROM nic_challenges WHERE id=? AND user_id=? FOR UPDATE',[$id,$u['id']])->fetch(PDO::FETCH_ASSOC);
            if(!$challenge||$challenge['expires_at']<=nic_now()||(int)$challenge['attempts']>=5){
                $db->rollBack();
                nic_fail('Der Bestätigungscode ist ungültig oder abgelaufen.',400);
            }
            if(!hash_equals($challenge['code_hash'],nic_hash('settlement-reply-code|'.$id.'|'.$code,$c))){
                nic_query($db,'UPDATE nic_challenges SET attempts=attempts+1 WHERE id=?',[$id]);
                $db->commit();
                nic_fail('Der Bestätigungscode ist ungültig oder abgelaufen.',400);
            }
            nic_query($db,'DELETE FROM nic_challenges WHERE id=?',[$id]);
        }
        $payload=json_encode(['email'=>$email,'accountEmail'=>$u['email'],'verifiedAt'=>gmdate('c')],JSON_THROW_ON_ERROR);
        nic_query($db,"INSERT INTO nic_user_data (user_id,namespace,payload,revision,updated_at) VALUES (?,'settlement-mail-reply',?,1,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),revision=revision+1,updated_at=VALUES(updated_at)",
            [$u['id'],$payload,nic_now()]);
        $db->commit();
        nic_reply(['ok'=>true,'replyTo'=>$email]);
    }
    if ($route==='settlement-send' && $method==='POST') {
        $u=nic_session($db,$c);nic_require_personal_settlement_actor($u);
        nic_require_settlement_access($db,'billing');nic_require_settlement_access($db,'share');
        $settings=json_decode(nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn(),true,16,JSON_THROW_ON_ERROR);
        $transport=$input['method']??'central';
        if(!is_string($transport)||!nic_mail_access($settings,$transport,true))nic_fail('Diese E-Mail-Versandart ist deaktiviert.',403);
        $oauth=$transport==='account';
        $limits=nic_mail_limits($settings);
        nic_limit($db,$c,'settlement-send',$u['id'],3600,20);
        $replyTo=nic_mail_reply_address($db,$u);
        $grant=null;$connectionRaw=null;
        $oauthPolicy=[];
        if($oauth){
            $connectionRaw=nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-mail-oauth-connection'",[$u['id']])->fetchColumn();
            $grant=is_string($connectionRaw)?json_decode($connectionRaw,true,8,JSON_THROW_ON_ERROR):[];
            $providerName=$grant['provider']??'';
            if(($grant['transport']??null)==='smtp'||!is_string($providerName)||!nic_mail_oauth_provider($c,$providerName)||($grant['email']??null)!==$replyTo){
                nic_fail('Das bestätigte E-Mail-Konto ist nicht für den Versand verfügbar.',403);
            }
            $oauthPolicy=nic_mail_account_policy($c,$u['id'],$providerName,$replyTo);
            if(!$oauthPolicy['deliveryReady'])nic_fail('Das bestätigte E-Mail-Konto ist nicht für den Versand verfügbar.',403);
        }
        if(array_key_exists('expectedReplyTo',$input)&&$input['expectedReplyTo']!==$replyTo)nic_fail('Die Antwortadresse wurde geändert. Bitte öffne den Versanddialog erneut.',409);
        $recipient=nic_email($input['recipient']??null);
        $testRecipient=$oauthPolicy['testRecipient']??null;
        if($testRecipient!==null&&$recipient!==$testRecipient)nic_fail('Im OAuth-Testbetrieb ist nur der hinterlegte Testempfänger zulässig.',403);
        $subject=$input['subject']??null;
        if(!is_string($subject)||strlen($subject)>240||trim($subject)===''||preg_match('/[\r\n\x00]/',$subject))nic_fail('Ungültiger Betreff.');
        $owner=$input['owner']??null;
        $pdfId=$input['pdfId']??null;
        $savedAt=$input['savedAt']??null;
        if(!is_string($owner)||!hash_equals($u['id'],$owner))nic_fail('Benutzerkonto hat sich geändert. Bitte neu laden.',409);
        if(!is_string($pdfId)||!preg_match('/\A[a-zA-Z0-9._:-]{1,64}\z/',$pdfId)||!is_string($savedAt)||strlen($savedAt)>64)nic_fail('Ungültige Abrechnungsversion.');
        $payload=nic_query($db,"SELECT payload FROM nic_user_data WHERE user_id=? AND namespace='settlement-state'",[$u['id']])->fetchColumn();
        $state=is_string($payload)?json_decode($payload,true,64,JSON_THROW_ON_ERROR):[];
        $archiveRaw=$state['values']['nic-settlement-archive-v1']??'[]';
        $archive=is_string($archiveRaw)?json_decode($archiveRaw,true,64,JSON_THROW_ON_ERROR):[];
        $found=false;
        foreach(is_array($archive)?$archive:[] as $record){
            if(is_array($record)&&($record['pdfId']??null)===$pdfId&&($record['savedAt']??null)===$savedAt&&empty($record['editing'])){
                $found=true;
                break;
            }
        }
        if(!$found)nic_fail('Diese gespeicherte Abrechnungsversion ist nicht verfügbar.',404);
        $pdf=nic_query($db,"SELECT binary_data FROM nic_user_documents WHERE user_id=? AND kind='pdfs' AND document_key=? AND mime_type='application/pdf'",[$u['id'],$pdfId])->fetchColumn();
        if(!is_string($pdf)||!str_starts_with($pdf,'%PDF-'))nic_fail('Das gespeicherte PDF ist nicht verfügbar.',404);
        $fromName=$input['fromName']??trim($u['first_name'].' '.$u['last_name']);
        $smtpOptions=['fromName'=>trim(is_string($fromName)?$fromName:''),'replyTo'=>$replyTo,'settlementFooter'=>true];
        $body=$input['message']??"Guten Tag,\n\nim Anhang finden Sie Ihre Betriebskostenabrechnung.\n\nFreundliche Grüße";
        if(!is_string($fromName)||trim($fromName)===''||strlen($fromName)>240||preg_match('/[\x00-\x1f\x7f]/',$fromName))nic_fail('Ungültiger Absendername.');
        if(!is_string($body)||trim($body)===''||strlen($body)>16000||str_contains($body,"\0"))nic_fail('Ungültige Nachricht.');
        $copies=[];
        foreach(['cc','bcc'] as $type){
            $raw=$input[$type]??'';
            if(!is_string($raw)||strlen($raw)>2048||preg_match('/[\x00-\x1f\x7f]/',$raw))nic_fail('Ungültige Kopie-Empfänger.');
            $copies[$type]=trim($raw)===''?[]:array_map('nic_email',explode(',',$raw));
        }
        if(($input['copyToSelf']??false)===true)$copies['bcc'][]=$replyTo;
        if($testRecipient!==null&&($copies['cc']||$copies['bcc']))nic_fail('Im OAuth-Testbetrieb sind keine Kopien zulässig.',403);
        if(!$limits['allowCopies']&&($copies['cc']||$copies['bcc']))nic_fail('CC und BCC sind für den zentralen Versand deaktiviert.',403);
        $copies['bcc']=array_values(array_unique($copies['bcc']));
        if(count(array_unique([$recipient,...$copies['cc'],...$copies['bcc']]))>$limits['recipientLimit'])nic_fail('Zu viele Empfänger. Erlaubt sind '.$limits['recipientLimit'].' pro E-Mail.');
        $encodedSize=4*(int)ceil(strlen($pdf)/3);
        $mailSize=$encodedSize+2*(int)ceil($encodedSize/76)+250000; // Conservative allowance for both text/HTML parts, inline icon and MIME headers.
        if($mailSize>$limits['sizeLimit']*1000000)nic_fail('Die E-Mail überschreitet das Versandlimit von '.$limits['sizeLimit'].' MB. Bitte verkleinere die PDF-Anlagen.',413);
        if($mailSize>10000000&&($input['largeMailConfirmed']??false)!==true)nic_fail('Die E-Mail überschreitet 10 MB. Bitte verkleinere die Anlagen oder bestätige den Versand.',409);
        $attempt=$input['attempt']??null;
        if(!is_string($attempt)||!preg_match('/\A[a-f0-9-]{36}\z/',$attempt))nic_fail('Ungültiger Versandvorgang.');
        nic_limit($db,$c,'settlement-send-day',$u['id'],86400,$limits['dailyLimit']);
        $namespace='settlement-mail-log-'.substr(hash('sha256',$pdfId),0,40);
        $lock='nic-mail:'.$u['id'];
        if((int)nic_query($db,'SELECT GET_LOCK(?,0)',[$lock])->fetchColumn()!==1)nic_fail('Es läuft bereits ein Versandvorgang.',409);
        $sentAt=null;
        $blocked=false;
        try {
            $previous=nic_query($db,'SELECT payload FROM nic_user_data WHERE user_id=? AND namespace=?',[$u['id'],$namespace])->fetchColumn();
            $events=is_string($previous)?json_decode($previous,true,64,JSON_THROW_ON_ERROR):[];
            foreach($events as $event){
                if($event['id']===$attempt||$event['status']==='pending'||$event['status']==='unknown'){
                    $blocked=true;
                    break;
                }
            }
            if(!$blocked){
                $index=count($events);
                $events[]=[
                    'id'=>$attempt,'method'=>$transport,'at'=>gmdate('c'),'status'=>'pending',
                    'sender'=>$oauth?$replyTo:$c['smtp']['from'],'fromName'=>trim($fromName),'replyTo'=>$replyTo,
                    'recipient'=>$recipient,'cc'=>$copies['cc'],'bcc'=>$copies['bcc'],'subject'=>$subject,
                    'pdfId'=>$pdfId,'pdfSha256'=>hash('sha256',$pdf),'savedAt'=>$savedAt,
                ];
                $writeLog=static function()use($db,$u,$namespace,&$events):void{
                    nic_query($db,'INSERT INTO nic_user_data (user_id,namespace,payload,revision,updated_at) VALUES (?,?,?,1,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),revision=revision+1,updated_at=VALUES(updated_at)',
                        [$u['id'],$namespace,json_encode($events,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE),nic_now()]);
                };
                $writeLog();
                try {
                    $rotated=null;
                    if($oauth){
                        $rotated=nic_mail_oauth_deliver($c,$u['id'],$grant,$recipient,$subject,$body,$pdf,$copies,trim($fromName));
                    }else{
                        nic_send_message($c['smtp'],$recipient,$subject,$body,$pdf,[...$smtpOptions,...$copies]);
                    }
                    $sentAt=gmdate('c');
                    $events[$index]['status']=$oauth?'providerAccepted':'smtpAccepted';
                    if($oauth&&$rotated!==null){
                        $encrypted=nic_mail_oauth_encrypt($c,$u['id'],$grant['provider'],$replyTo,['refresh_token'=>$rotated]);
                        nic_query($db,"UPDATE nic_user_data SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND namespace='settlement-mail-oauth-connection' AND payload=?",
                            [json_encode($encrypted,JSON_THROW_ON_ERROR),nic_now(),$u['id'],$connectionRaw]);
                    }
                    $events[$index]['confirmedAt']=$sentAt;
                } catch(Throwable $e){
                    $unknown=$sentAt!==null||$e instanceof NicSmtpOutcomeUnknown;
                    $sentAt=null;
                    $events[$index]['status']=$unknown?'unknown':'failed';
                    $events[$index]['error']=$unknown?'Antwort des Mailservers fehlt.':'SMTP-Verbindung oder Versand fehlgeschlagen.';
                }
                $writeLog();
            }
        } finally {
            nic_query($db,'SELECT RELEASE_LOCK(?)',[$lock]);
        }
        if($blocked)nic_fail('Für diese Abrechnung liegt bereits ein Versandvorgang mit dieser Kennung oder unbekanntem Ergebnis vor.',409);
        if($sentAt===null)nic_fail('Der Versand konnte nicht bestätigt werden.',502);
        nic_reply(['ok'=>true,$oauth?'providerAccepted':'smtpAccepted'=>true,'sentAt'=>$sentAt]);
    }
    if ($route==='request-code' && $method==='POST') {
        $stage='account-check';
        try {
            $email=nic_email($input['email']??null);
            nic_limit($db,$c,'email', $email,600,4);
            nic_limit($db,$c,'ip',$_SERVER['REMOTE_ADDR']??'',900,20);
            $first=$last='';
            if (($input['register']??false)===true) {$first=nic_name($input['first_name']??null);$last=nic_name($input['last_name']??null);}
            $u=nic_query($db,'SELECT id,status,role,verified_at FROM nic_users WHERE email=?',[$email])->fetch(PDO::FETCH_ASSOC);
            if(($maintenance||$maintenanceAuth)&&(($input['register']??false)===true||!$u||$u['role']!=='admin'||$u['status']!=='active'||empty($u['verified_at'])||!nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=?',[$u['id']])->fetchColumn())){
                nic_reply(['ok'=>true,'challenge'=>bin2hex(random_bytes(32)),'message'=>'Wenn das Konto nutzbar ist, erhältst du einen Code per E-Mail.']);
            }
            if (!nic_auth_allowed(nic_auth_settings($db),$u?:null,!$u || empty($u['verified_at']))) nic_fail('Registrierung oder Anmeldung ist derzeit gesperrt.',403);
            if (!$u && ($input['register']??false)===true) {
                $id=bin2hex(random_bytes(16));
                nic_query($db,'INSERT IGNORE INTO nic_users(id,email,first_name,last_name,created_at) VALUES (?,?,?,?,?)',[$id,$email,$first,$last,nic_now()]);
                $u=nic_query($db,'SELECT id,status,role,verified_at FROM nic_users WHERE email=?',[$email])->fetch(PDO::FETCH_ASSOC);
            }
            $challenge=bin2hex(random_bytes(32));
            if ($u && $u['status']==='active') {
                $code=(string)random_int(10000000,99999999);
                $stage='challenge-write';
                $db->beginTransaction();
                nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$u['id']]);
                nic_query($db,'DELETE FROM nic_challenges WHERE user_id=?',[$u['id']]);
                nic_query($db,'INSERT INTO nic_challenges(id,user_id,code_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[$challenge,$u['id'],nic_hash($challenge.'|'.$code,$c),nic_now(600),nic_now()]);
                $db->commit();
                $stage='smtp-send';
                try {nic_send_code($c['smtp'],$email,$code);} catch (Throwable $e) {nic_query($db,'DELETE FROM nic_challenges WHERE id=?',[$challenge]);throw $e;}
            }
            // Unknown and blocked accounts deliberately get the same response.
            nic_reply(['ok'=>true,'challenge'=>$challenge,'message'=>'Wenn das Konto nutzbar ist, erhältst du einen Code per E-Mail.']);
        } catch (Throwable $e) {
            error_log('ImmoCheck request-code failed at '.$stage.': '.get_class($e));
            throw $e;
        }
    }
    if (in_array($route,['totp-status','totp-start','totp-confirm'],true)) {
        $u=nic_session($db,$c);nic_totp_table($db);$owner=$u['id'];if($route==='totp-confirm')nic_email_change_table($db);
        if($route==='totp-status'&&$method==='GET'){
            $row=nic_query($db,'SELECT enabled,recovery_hashes FROM nic_totp WHERE user_id=?',[$owner])->fetch(PDO::FETCH_ASSOC);
            nic_reply(['policy'=>nic_auth_settings($db)['access']['totp'][$u['role']]??'optional','enabled'=>(bool)($row['enabled']??false),'remaining'=>$row&&$row['enabled']?count(json_decode($row['recovery_hashes'],true)):0]);
        }
        if($method!=='POST')nic_fail('Methode nicht erlaubt.',405);
        nic_limit($db,$c,'totp-setup',$owner,600,10);
        $db->beginTransaction();nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$owner]);nic_assert_locked_owner($db,$c,$owner);
        $row=nic_query($db,'SELECT * FROM nic_totp WHERE user_id=? FOR UPDATE',[$owner])->fetch(PDO::FETCH_ASSOC);
        if($row&&$row['enabled']){$db->rollBack();nic_fail('Zwei-Faktor-Authentifizierung ist bereits aktiv.',409);}
        if((nic_auth_settings($db)['access']['totp'][$u['role']]??'optional')==='disabled'){$db->rollBack();nic_fail('Neue 2FA-Einrichtung ist deaktiviert.',403);}
        if($route==='totp-start'){
            $secret=random_bytes(20);$cipher=nic_totp_encrypt($secret,$c);
            nic_query($db,"INSERT INTO nic_totp(user_id,secret_cipher,enabled,last_step,recovery_hashes,expires_at) VALUES (?,?,0,-1,'[]',?) ON DUPLICATE KEY UPDATE secret_cipher=VALUES(secret_cipher),last_step=-1,recovery_hashes='[]',expires_at=VALUES(expires_at)",[$owner,$cipher,nic_now(600)]);
            $db->commit();nic_reply(['secret'=>nic_totp_base32($secret)]);
        }
        if($route!=='totp-confirm'||!$row||$row['expires_at']<nic_now()||!is_string($input['code']??null)){$db->rollBack();nic_fail('Bitte Einrichtung neu starten.');}
        $step=nic_totp_step(nic_totp_decrypt($row['secret_cipher'],$c),$input['code'],-1,time());
        if($step===null){$db->rollBack();nic_fail('Authenticator-Code ungültig.');}
        [$codes,$hashes]=nic_new_recovery_codes($owner,$c);
        nic_query($db,'UPDATE nic_totp SET enabled=1,last_step=?,recovery_hashes=?,expires_at=NULL WHERE user_id=?',[$step,json_encode($hashes,JSON_THROW_ON_ERROR),$owner]);
        nic_query($db,'DELETE FROM nic_sessions WHERE user_id=? AND token_hash<>?',[$owner,nic_hash('session|'.$_COOKIE['__Host-nic_session'],$c)]);
        nic_query($db,'DELETE FROM nic_challenges WHERE user_id=?',[$owner]);
        nic_query($db,'DELETE FROM nic_email_changes WHERE user_id=?',[$owner]);
        $db->commit();nic_reply(['enabled'=>true,'codes'=>$codes]);
    }
    if ($route==='verify-code' && $method==='POST') {
        nic_totp_table($db);nic_totp_reset_table($db);
        nic_limit($db,$c,'verify-ip',$_SERVER['REMOTE_ADDR']??'',900,40);
        $id=$input['challenge']??'';$code=$input['code']??'';
        if(!is_string($id)||!is_string($code)||!preg_match('/^[a-f0-9]{64}$/D',$id)||!preg_match('/^[0-9]{8}$/D',$code))nic_fail('Code ungültig oder abgelaufen.',401);
        $candidate=nic_query($db,'SELECT user_id FROM nic_challenges WHERE id=?',[$id])->fetchColumn();
        if(!$candidate)nic_fail('Code ungültig oder abgelaufen.',401);
        $db->beginTransaction();
        nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
        $u=nic_query($db,'SELECT * FROM nic_users WHERE id=? FOR UPDATE',[$candidate])->fetch(PDO::FETCH_ASSOC);
        $ch=nic_query($db,'SELECT * FROM nic_challenges WHERE id=? AND user_id=? FOR UPDATE',[$id,$candidate])->fetch(PDO::FETCH_ASSOC);
        if(($maintenance||$maintenanceAuth)&&(!$u||$u['role']!=='admin'||empty($u['verified_at'])||$u['status']!=='active'||!nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=? FOR UPDATE',[$u['id']])->fetchColumn()||nic_totp_reset_required($db,$u['id']))){$db->rollBack();nic_fail('Code ungültig oder abgelaufen.',401);}
        if (!$ch || $ch['expires_at']<nic_now() || (int)$ch['attempts']>=5) {$db->commit();nic_fail('Code ungültig oder abgelaufen.',401);}
        if (!hash_equals($ch['code_hash'],nic_hash($id.'|'.$code,$c))) {
            nic_query($db,'UPDATE nic_challenges SET attempts=attempts+1 WHERE id=?',[$id]);$db->commit();nic_fail('Code ungültig oder abgelaufen.',401);
        }
        if (!$u||$u['status']!=='active'){$db->commit();nic_fail('Konto nicht verfügbar.',401);}
        if (!nic_auth_allowed(nic_auth_settings($db),$u,empty($u['verified_at']))) {$db->commit();nic_fail('Registrierung oder Anmeldung ist derzeit gesperrt.',403);}
        // Reset enrollment is authorized by the still-valid email challenge, not a session.
        $activeFactor=nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=? FOR UPDATE',[$u['id']])->fetchColumn();
        if(nic_totp_reset_required($db,$u['id'])||(nic_totp_required(nic_auth_settings($db),$u['role'])&&!$activeFactor)){
            $enroll=$input['enroll']??null;
            if($enroll==='start'){
                $secret=random_bytes(20);$cipher=nic_totp_encrypt($secret,$c);
                nic_query($db,"INSERT INTO nic_totp(user_id,secret_cipher,enabled,last_step,recovery_hashes,expires_at) VALUES (?,?,0,-1,'[]',?) ON DUPLICATE KEY UPDATE secret_cipher=VALUES(secret_cipher),enabled=0,last_step=-1,recovery_hashes='[]',expires_at=VALUES(expires_at)",[$u['id'],$cipher,$ch['expires_at']]);
                $db->commit();nic_reply(['enrollmentRequired'=>true,'secret'=>nic_totp_base32($secret)]);
            }
            if($enroll!=='confirm'){$db->commit();nic_reply(['enrollmentRequired'=>true]);}
            $pending=nic_query($db,'SELECT * FROM nic_totp WHERE user_id=? AND enabled=0 FOR UPDATE',[$u['id']])->fetch(PDO::FETCH_ASSOC);
            $second=$input['secondFactor']??null;
            $step=$pending&&$pending['expires_at']>=nic_now()&&is_string($second)?nic_totp_step(nic_totp_decrypt($pending['secret_cipher'],$c),$second,-1,time()):null;
            if($step===null){nic_query($db,'UPDATE nic_challenges SET attempts=attempts+1 WHERE id=?',[$id]);$db->commit();nic_fail('Neuer Authenticator-Code ungültig. Bitte Einrichtung prüfen.',400);}
            [$newCodes,$hashes]=nic_new_recovery_codes($u['id'],$c);
            nic_query($db,'UPDATE nic_totp SET enabled=1,last_step=?,recovery_hashes=?,expires_at=NULL WHERE user_id=?',[$step,json_encode($hashes,JSON_THROW_ON_ERROR),$u['id']]);
            nic_query($db,'DELETE FROM nic_totp_reset_required WHERE user_id=?',[$u['id']]);
        }else{
        $factor=nic_query($db,'SELECT * FROM nic_totp WHERE user_id=? AND enabled=1 FOR UPDATE',[$u['id']])->fetch(PDO::FETCH_ASSOC);
        if($factor){
            $second=$input['secondFactor']??null;
            if($second===null||$second===''){$db->commit();nic_reply(['secondFactorRequired'=>true]);}
            if(!is_string($second)||strlen($second)>32||!nic_totp_consume($db,$c,$factor,$second)){
                nic_query($db,'UPDATE nic_challenges SET attempts=attempts+1 WHERE id=?',[$id]);$db->commit();nic_fail('Zweiter Faktor ungültig oder bereits verwendet.',400);
            }
        }
        }
        nic_query($db,'DELETE FROM nic_challenges WHERE id=?',[$id]);
        nic_query($db,'UPDATE nic_users SET verified_at=COALESCE(verified_at,?) WHERE id=?',[nic_now(),$u['id']]);
        $token=bin2hex(random_bytes(32));$csrf=nic_hash('csrf|'.$token,$c);
        nic_query($db,'INSERT INTO nic_sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)',[nic_hash('session|'.$token,$c),$u['id'],hash('sha256',$csrf),nic_now(86400*14),nic_now()]);
        $db->commit();setcookie('__Host-nic_session',$token,['expires'=>time()+86400*14,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
        $_COOKIE['__Host-nic_session']=$token;
        nic_html_admin_cookie($c,$u);
        unset($u['verified_at'],$u['created_at']);nic_reply(['user'=>$u,'csrf'=>$csrf]+(isset($newCodes)?['recoveryCodes'=>$newCodes]:[]));
    }
    if ($route==='totp-admin-reset' && $method==='POST') {
        $admin=nic_admin($db,$c);$target=$input['id']??null;
        if(!is_string($target)||!preg_match('/^[a-f0-9]{32}$/D',$target)||$target===$admin['id']||($input['identityVerified']??false)!==true)nic_fail('Identitätsprüfung und fremdes Konto erforderlich.');
        nic_require_fresh_totp($db,$c,$admin,$input['secondFactor']??null,true);
        nic_email_change_table($db);nic_totp_reset_table($db);
        $db->beginTransaction();
        $account=nic_query($db,'SELECT id,email,role,status FROM nic_users WHERE id=? FOR UPDATE',[$target])->fetch(PDO::FETCH_ASSOC);
        if(!$account||$account['role']==='admin'){$db->rollBack();nic_fail('Admin-Konten benötigen ein gesondertes Wiederherstellungsverfahren.',403);}
        $factor=nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=? FOR UPDATE',[$target])->fetchColumn();
        if(!$factor){$db->rollBack();nic_fail('Keine aktive 2FA vorhanden.',409);}
        // Notify before committing, so a failed notification does not silently reset protection.
        try{nic_send_message($c['smtp'],$account['email'],'Sicherheitsinformation: 2FA zurückgesetzt',"Nach einer Identitätsprüfung wurde die Zwei-Faktor-Authentifizierung deines Kontos administrativ zurückgesetzt. Alle Sitzungen und bisherigen Wiederherstellungscodes werden ungültig. Falls du dies nicht veranlasst hast, kontaktiere sofort den Support.");}
        catch(Throwable $e){$db->rollBack();nic_fail('Sicherheitsbenachrichtigung fehlgeschlagen. Kein Reset durchgeführt.',503);}
        nic_totp_reset_account($db,$target);
        nic_audit($db,$admin['id'],'totp-reset',$target);$db->commit();nic_reply(['ok'=>true]);
    }
    if ($route==='totp-recovery-renew' && $method==='POST') {
        $u=nic_session($db,$c);$owner=$u['id'];nic_totp_table($db);
        nic_limit($db,$c,'totp-recovery-renew',$owner,600,5);
        $db->beginTransaction();
        nic_query($db,'SELECT id FROM nic_users WHERE id=? FOR UPDATE',[$owner]);
        // Recheck the session after taking the account lock.
        nic_session($db,$c);
        $factor=nic_query($db,'SELECT * FROM nic_totp WHERE user_id=? AND enabled=1 FOR UPDATE',[$owner])->fetch(PDO::FETCH_ASSOC);
        $code=$input['secondFactor']??null;
        $step=$factor&&is_string($code)?nic_totp_step(nic_totp_decrypt($factor['secret_cipher'],$c),$code,(int)$factor['last_step'],time()):null;
        if($step===null){$db->rollBack();nic_fail('Bitte einen neuen sechsstelligen Authenticator-Code eingeben.',403);}
        [$codes,$hashes]=nic_new_recovery_codes($owner,$c);
        nic_query($db,'UPDATE nic_totp SET last_step=?,recovery_hashes=? WHERE user_id=?',[$step,json_encode($hashes,JSON_THROW_ON_ERROR),$owner]);
        nic_audit($db,$owner,'totp-recovery-renew',$owner);
        $db->commit();nic_reply(['codes'=>$codes,'remaining'=>10]);
    }
    if ($route==='sessions' && $method==='GET') {
        $u=nic_session($db,$c);$current=nic_hash('session|'.$_COOKIE['__Host-nic_session'],$c);
        $rows=nic_query($db,'SELECT token_hash,created_at,expires_at FROM nic_sessions WHERE user_id=? AND expires_at>? ORDER BY created_at DESC',[$u['id'],nic_now()])->fetchAll(PDO::FETCH_ASSOC);
        $sessions=[];foreach($rows as $row)$sessions[]=['created_at'=>$row['created_at'],'expires_at'=>$row['expires_at'],'current'=>hash_equals($current,$row['token_hash']),'id'=>nic_hash('session-control|'.$row['token_hash'],$c)];
        nic_reply(['sessions'=>$sessions]);
    }
    if ($route==='sessions-end-one' && $method==='POST') {
        $u=nic_session($db,$c);$id=$input['id']??null;
        if(!is_string($id)||!preg_match('/^[a-f0-9]{64}$/D',$id))nic_fail('Ungültige Sitzung.');
        $current=nic_hash('session|'.$_COOKIE['__Host-nic_session'],$c);
        $rows=nic_query($db,'SELECT token_hash FROM nic_sessions WHERE user_id=? AND expires_at>?',[$u['id'],nic_now()])->fetchAll(PDO::FETCH_COLUMN);
        foreach($rows as $tokenHash){if(hash_equals(nic_hash('session-control|'.$tokenHash,$c),$id)&&!hash_equals($current,$tokenHash)){nic_query($db,'DELETE FROM nic_sessions WHERE user_id=? AND token_hash=?',[$u['id'],$tokenHash]);nic_reply(['ok'=>true]);}}
        nic_fail('Sitzung nicht verfügbar.',404);
    }
    if ($route==='sessions-end-others' && $method==='POST') {
        $u=nic_session($db,$c);
        nic_query($db,'DELETE FROM nic_sessions WHERE user_id=? AND token_hash<>?',[$u['id'],nic_hash('session|'.$_COOKIE['__Host-nic_session'],$c)]);
        nic_reply(['ok'=>true]);
    }
    if ($route==='logout' && $method==='POST') {
        nic_session($db,$c);
        nic_query($db,'DELETE FROM nic_sessions WHERE token_hash=?',[nic_hash('session|'.$_COOKIE['__Host-nic_session'],$c)]);
        nic_html_admin_cookie($c,null);
        setcookie('__Host-nic_session','',['expires'=>1,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);nic_reply(['ok'=>true]);
    }
    if ($route==='authorize' && $method==='POST') {
        $row=nic_query($db,'SELECT payload FROM nic_settings WHERE id=1')->fetchColumn();
        if(!$row)nic_fail('Einrichtung fehlt.',503);
        $s=json_decode($row,true,16,JSON_THROW_ON_ERROR);$action=$input['action']??'';
        if(!in_array($action,['calculators','pdfDownload','pdfShare'],true))nic_fail('Unbekannte Funktion.');
        if($action==='calculators'){
            if(($s['access']['calculators']??true)!==true)nic_session($db,$c);
        }else{
            $calculator=$input['calculator']??null;
            if($calculator!==null&&(!is_string($calculator)||!in_array($calculator,['budget','own','rent','flip','finance'],true)))nic_fail('Unbekannter Kalkulator.');
            $mode=nic_calculator_report_mode($s,$action,$calculator);
            if($mode==='hidden')nic_fail('Diese Funktion ist deaktiviert.',403);
            if($mode==='users')nic_session($db,$c);
        }
        nic_reply(['ok'=>true]);
    }
    if ($route==='email-change-status' && $method==='GET') {
        $u=nic_session($db,$c);nic_email_change_table($db);
        $change=nic_query($db,'SELECT * FROM nic_email_changes WHERE user_id=?',[$u['id']])->fetch(PDO::FETCH_ASSOC);
        $valid=$change && nic_email_change_valid($change,$u['email'],$change['stage']);
        nic_reply(['change'=>$valid?['email'=>$change['new_email'],'stage'=>$change['stage']]:null]);
    }
    if ($route==='email-change-start' && $method==='POST') {
        $u=nic_session($db,$c);nic_require_fresh_totp($db,$c,$u,$input['secondFactor']??null);$email=nic_email($input['email']??null);
        if ($email===$u['email']) nic_fail('Bitte eine andere E-Mail-Adresse eingeben.');
        nic_limit($db,$c,'email-change',$u['id'],3600,3);
        if (nic_query($db,'SELECT id FROM nic_users WHERE email=?',[$email])->fetchColumn()) nic_fail('Diese E-Mail-Adresse kann nicht verwendet werden.',409);
        nic_email_change_table($db);
        $token=bin2hex(random_bytes(32));$hash=nic_hash('email-change|'.$token,$c);
        nic_query($db,"INSERT INTO nic_email_changes(user_id,old_email,new_email,token_hash,code_hash,stage,attempts,expires_at) VALUES (?,?,?,?,'','pending',0,?) ON DUPLICATE KEY UPDATE old_email=VALUES(old_email),new_email=VALUES(new_email),token_hash=VALUES(token_hash),code_hash='',stage='pending',attempts=0,expires_at=VALUES(expires_at)",[$u['id'],$u['email'],$email,$hash,nic_now(1800)]);
        $link='https://www.neustart-immocheck.de/email-change.html#token='.$token;
        try {nic_send_message($c['smtp'],$u['email'],'E-Mail-Änderung bestätigen',"Möchtest du deine E-Mail-Adresse zu ".$email." ändern?\n\nÖffne diesen Link und bestätige die Änderung innerhalb von 30 Minuten:\n".$link."\n\nWenn du die Änderung nicht angefordert hast, bestätige sie nicht. Deine bisherige Adresse bleibt gültig.");}
        catch(Throwable $e){nic_query($db,'DELETE FROM nic_email_changes WHERE user_id=? AND token_hash=?',[$u['id'],$hash]);throw $e;}
        nic_reply(['ok'=>true]);
    }
    if ($route==='email-change-approve' && $method==='POST') {
        nic_limit($db,$c,'email-change-approve-ip',$_SERVER['REMOTE_ADDR']??'',900,20);
        $token=$input['token']??'';if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token))nic_fail('Bestätigung ungültig oder abgelaufen.',400);
        $db->beginTransaction();
        $change=nic_query($db,'SELECT * FROM nic_email_changes WHERE token_hash=? FOR UPDATE',[nic_hash('email-change|'.$token,$c)])->fetch(PDO::FETCH_ASSOC);
        if(!$change){$db->rollBack();nic_fail('Bestätigung ungültig oder abgelaufen.',400);}
        $u=nic_query($db,'SELECT email,status FROM nic_users WHERE id=? FOR UPDATE',[$change['user_id']])->fetch(PDO::FETCH_ASSOC);
        if(!$u||$u['status']!=='active'||!nic_email_change_valid($change,$u['email'],'pending')){$db->rollBack();nic_fail('Bestätigung ungültig oder abgelaufen.',400);}
        nic_query($db,"UPDATE nic_email_changes SET stage='approved',token_hash=NULL,expires_at=? WHERE user_id=?",[nic_now(600),$change['user_id']]);
        $db->commit();
        nic_reply(nic_email_change_dispatch($db,$c,$change['user_id']));
    }
    if ($route==='email-change-resend' && $method==='POST') {
        $u=nic_session($db,$c);nic_reply(nic_email_change_dispatch($db,$c,$u['id']));
    }
    if ($route==='email-change-finish' && $method==='POST') {
        $u=nic_session($db,$c);$code=$input['code']??'';
        nic_limit($db,$c,'email-change-finish',$u['id'],900,20);
        if(!is_string($code)||!preg_match('/^[0-9]{8}$/D',$code))nic_fail('Bitte den achtstelligen Code eingeben.');
        $db->beginTransaction();
        $change=nic_query($db,'SELECT * FROM nic_email_changes WHERE user_id=? FOR UPDATE',[$u['id']])->fetch(PDO::FETCH_ASSOC);
        $current=nic_query($db,'SELECT email,status FROM nic_users WHERE id=? FOR UPDATE',[$u['id']])->fetch(PDO::FETCH_ASSOC);
        if(!$change||!$current||$current['status']!=='active'||!nic_email_change_valid($change,$current['email'],'approved')){$db->rollBack();nic_fail('Bitte zuerst über deine bisherige Adresse bestätigen. Der Vorgang darf nicht abgelaufen sein.',400);}
        if(!hash_equals($change['code_hash'],nic_hash('email-change-code|'.$u['id'].'|'.$code,$c))){nic_query($db,'UPDATE nic_email_changes SET attempts=attempts+1 WHERE user_id=?',[$u['id']]);$db->commit();nic_fail('Code ungültig oder abgelaufen.',400);}
        if(nic_query($db,'SELECT id FROM nic_users WHERE email=?',[$change['new_email']])->fetchColumn()){$db->rollBack();nic_fail('Diese E-Mail-Adresse kann nicht verwendet werden.',409);}
        $newEmail=nic_complete_email_change($db,$u['id'],$change['old_email'],$change['new_email']);
        $db->commit();
        setcookie('__Host-nic_session','',['expires'=>1,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
        // Respond immediately after commit. SMTP must not time out an already completed change.
        nic_reply(['ok'=>true,'email'=>$newEmail,'loggedOut'=>true]);
    }
    if ($route==='profile' && $method==='POST') {
        $u=nic_session($db,$c);
        $first=nic_name($input['first_name']??null);$last=nic_name($input['last_name']??null);
        nic_query($db,'UPDATE nic_users SET first_name=?,last_name=? WHERE id=?',[$first,$last,$u['id']]);
        $u['first_name']=$first;$u['last_name']=$last;nic_reply(['user'=>$u]);
    }
    if ($route==='delete-own-account' && $method==='POST') {
        $u=nic_session($db,$c);
        if (($input['confirm']??false)!==true) nic_fail('Bitte Löschung bestätigen.');
        nic_require_fresh_totp($db,$c,$u,$input['secondFactor']??null);
        if ($u['role']==='admin') nic_fail('Admin-Konten werden über die Benutzerverwaltung verwaltet.',403);
        $db->beginTransaction();
        nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
        $current=nic_query($db,'SELECT role,status FROM nic_users WHERE id=? FOR UPDATE',[$u['id']])->fetch(PDO::FETCH_ASSOC);
        if (!$current || $current['role']==='admin' || $current['status']!=='active') {$db->rollBack();nic_fail('Konto nicht verfügbar.',403);}
        nic_assert_locked_owner($db,$c,$u['id']);
        nic_remove_account($db,$u['id']);
        $db->commit();
        setcookie('__Host-nic_session','',['expires'=>1,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);nic_reply(['ok'=>true]);
    }
    if ($route==='statistics-event' && $method==='POST') {
        $event=$input['event']??'';$section=$input['section']??'';$calculator=$input['calculator']??'';
        $events=['page_view','calculator_use','calculate','pdf_download','pdf_share'];$sections=['website','company','budget','own','rent','flip','settlement'];$calculators=['budget','own','rent','flip','finance','settlement'];
        if(!is_string($event)||!in_array($event,$events,true)||!is_string($section)||!in_array($section,$sections,true))nic_fail('Ungültiges Statistikereignis.');
        if($calculator!==null&&$calculator!==''&&(!is_string($calculator)||!in_array($calculator,$calculators,true)))nic_fail('Ungültiger Kalkulator.');
        $calculator=is_string($calculator)?$calculator:'';
        $dimension=static function(mixed $value,int $max,string $fallback):string{if(!is_string($value)||!preg_match('//u',$value))return $fallback;$value=trim($value);if($value===''||strlen($value)>$max||preg_match('/[\\x00-\\x1f\\x7f]/u',$value))return $fallback;return $value;};
        $device=$event==='page_view'?$dimension($input['device']??null,32,'Unbekannt'):'';$system=$event==='page_view'?$dimension($input['system']??null,40,'Unbekannt'):'';$source=$event==='page_view'?$dimension($input['source']??null,120,'Direkt / unbekannt'):'';
        $budget=null;$budgetWindow=null;$budgetSequence=null;
        if(array_key_exists('budget',$input)){
            if($event!=='calculate'||$section!=='budget'||$calculator!=='budget'||($input['budgetConsent']??null)!==true||($budget=nic_budget_statistics_values($input['budget']))===null)nic_fail('Ungültige Budgetstatistik.');
            // Cached pre-upgrade clients may count the activity, but cannot
            // bypass deduplication by omitting the new anonymous window.
            if(!array_key_exists('budgetWindow',$input)&&!array_key_exists('budgetSequence',$input))$budget=null;
            else{
                $budgetWindow=$input['budgetWindow']??null;$budgetSequence=$input['budgetSequence']??null;
                if(!is_string($budgetWindow)||!preg_match('/^[a-f0-9]{32}$/D',$budgetWindow)||!is_int($budgetSequence)||$budgetSequence<1||$budgetSequence>9007199254740991)nic_fail('Ungültiges Budgetstatistik-Zeitfenster.');
                nic_budget_statistics_windows_table($db);
                nic_query($db,'DELETE FROM nic_budget_statistics_windows WHERE expires_at<=?',[nic_now()]);
            }
        }
        nic_limit($db,$c,'statistics-event',$_SERVER['REMOTE_ADDR']??'',60,120);nic_statistics_table($db);$today=(new DateTimeImmutable('now',new DateTimeZone('Europe/Berlin')))->format('Y-m-d');
        $db->beginTransaction();
        $dimensionHash=hash('sha256',json_encode([$section,$calculator,$device,$system,$source],JSON_THROW_ON_ERROR));nic_query($db,'INSERT INTO nic_statistics_daily(stat_date,event_name,dimension_hash,section_name,calculator,device,operating_system,source,hits) VALUES (?,?,?,?,?,?,?,?,1) ON DUPLICATE KEY UPDATE hits=hits+1',[$today,$event,$dimensionHash,$section,$calculator,$device,$system,$source]);
        if($budget!==null){
            nic_budget_statistics_record($db,$c,$budgetWindow,$budgetSequence,$today,$budget);
            nic_query($db,'DELETE FROM nic_budget_statistics WHERE stat_date<?',[(new DateTimeImmutable($today))->modify('-89 days')->format('Y-m-d')]);
        }
        $db->commit();nic_reply(['ok'=>true]);
    }
    nic_product_routes($db,$c,$route,$method,$input);
    if($route==='product-catalog'&&$method==='GET'){
        nic_session($db,$c);
        nic_reply(['products'=>nic_products()]);
    }
    if($route==='employee-workspace'&&$method==='GET'){
        $employee=nic_session($db,$c);
        if($employee['role']!=='employee')nic_fail('Zugriff verweigert.',403);
        $defaults=nic_employee_policy($db,null)['rights'];
        $overrides=nic_employee_policy($db,$employee['id'])['rights'];
        $rights=[];
        foreach(nic_employee_rights() as $key=>$label){
            $mode=$overrides[$key]??'inherit';
            $rights[$key]=$mode==='allow'||($mode==='inherit'&&($defaults[$key]??null)==='allow');
        }
        nic_reply(['rights'=>$rights]);
    }
    $right = match ([$route,$method]) {
        ['users','GET'] => 'users.read',
        ['user-edit','POST'] => 'users.edit',
        ['user-action','POST'] => match($input['action']??null) {
            'block' => 'users.block',
            'unblock' => 'users.unblock',
            default => null,
        },
        default => null,
    };
    $admin = $right===null ? nic_admin($db,$c) : nic_require_employee_right($db,$c,$right);
    if ($route==='employee-policy' && in_array($method,['GET','POST'],true)) {
        $owner = $method==='GET' ? ($_GET['id']??null) : ($input['id']??null);
        if ($owner!==null && (!is_string($owner) || !preg_match('/^[a-f0-9]{32}$/D',$owner))) nic_fail('Ungültiger Mitarbeiter.');
        if ($method==='GET') {
            if ($owner!==null && nic_query($db,'SELECT role FROM nic_users WHERE id=?',[$owner])->fetchColumn()!=='employee') nic_fail('Mitarbeiter nicht gefunden.',404);
            nic_reply(['policy'=>nic_employee_policy($db,$owner),'rights'=>nic_employee_rights(),'limits'=>nic_employee_limits()]);
        }
        $policy = nic_clean_employee_policy($input,$owner===null);
        nic_require_fresh_totp($db,$c,$admin,$input['secondFactor']??null,true);
        $db->beginTransaction();
        try {
            nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
            $admin = nic_admin($db,$c);
            if ($owner!==null && nic_query($db,'SELECT role FROM nic_users WHERE id=? FOR UPDATE',[$owner])->fetchColumn()!=='employee') nic_fail('Mitarbeiter nicht gefunden.',404);
            $payload = json_encode($policy,JSON_THROW_ON_ERROR);
            if ($owner===null) nic_query($db,'INSERT INTO nic_employee_defaults(id,policy) VALUES (1,?) ON DUPLICATE KEY UPDATE policy=VALUES(policy)',[$payload]);
            else nic_query($db,'INSERT INTO nic_employee_permissions(user_id,policy) VALUES (?,?) ON DUPLICATE KEY UPDATE policy=VALUES(policy)',[$owner,$payload]);
            nic_audit($db,$admin['id'],$owner===null?'employee-defaults':'employee-policy',$owner);
            $db->commit();
        } catch (Throwable $error) {
            if ($db->inTransaction()) $db->rollBack();
            throw $error;
        }
        nic_reply(['ok'=>true]);
    }
    if ($route==='statistics' && $method==='GET') {
        nic_statistics_table($db);$days=(int)($_GET['days']??30);if(!in_array($days,[7,30,90],true))nic_fail('Ungültiger Statistikzeitraum.');
        $today=new DateTimeImmutable('today',new DateTimeZone('Europe/Berlin'));$from=$today->modify('-'.($days-1).' days')->format('Y-m-d');
        nic_budget_statistics_table($db);$through=$today->format('Y-m-d');
        if(isset($_GET['budgetBefore'])){
            $before=$_GET['budgetBefore'];if(!is_string($before)||!preg_match('/^[1-9][0-9]{0,19}$/D',$before))nic_fail('Ungültiger Protokollzeiger.');
            nic_reply(['budget'=>nic_budget_statistics_page($db,$from,$through,$before)]);
        }
        $budget=nic_budget_statistics_page($db,$from,$through);
        $avg=nic_query($db,'SELECT COUNT(*) AS count,AVG(monthly_income) AS income,AVG(monthly_expenses) AS expenses,AVG(loan_amount) AS loan,AVG(adults) AS adults,AVG(children) AS children FROM nic_budget_statistics WHERE stat_date>=? AND stat_date<=?',[$from,$through])->fetch(PDO::FETCH_ASSOC);
        $budget['count']=(int)$avg['count'];unset($avg['count']);$budget['averages']=array_map(static fn($v)=>$v===null?null:(float)$v,$avg);
        $rows=nic_query($db,'SELECT event_name,calculator,device,operating_system,source,SUM(hits) AS hits FROM nic_statistics_daily WHERE stat_date>=? AND stat_date<=? GROUP BY event_name,calculator,device,operating_system,source',[$from,$today->format('Y-m-d')])->fetchAll(PDO::FETCH_ASSOC);
        $events=['page_view'=>0,'calculator_use'=>0,'calculate'=>0,'pdf_download'=>0,'pdf_share'=>0];$calculators=[];foreach(['budget','own','rent','flip','finance','settlement'] as $key)$calculators[$key]=['page_view'=>0,'calculator_use'=>0,'calculate'=>0,'pdf_download'=>0,'pdf_share'=>0];$breakdowns=['devices'=>[],'systems'=>[],'sources'=>[]];
        foreach($rows as $row){$event=$row['event_name'];$count=(int)$row['hits'];if(array_key_exists($event,$events))$events[$event]+=$count;$key=$row['calculator'];if(isset($calculators[$key][$event]))$calculators[$key][$event]+=$count;if($event==='page_view'){foreach(['device'=>'devices','operating_system'=>'systems','source'=>'sources'] as $field=>$target){$value=$row[$field];if($value!=='')$breakdowns[$target][$value]=($breakdowns[$target][$value]??0)+$count;}}}
        nic_reply(['events'=>$events,'calculators'=>$calculators,'devices'=>$breakdowns['devices'],'systems'=>$breakdowns['systems'],'sources'=>$breakdowns['sources'],'from'=>$from,'through'=>$through,'budget'=>$budget]);
    }
    if ($route==='statistics-reset' && $method==='POST') {
        nic_statistics_table($db);nic_budget_statistics_windows_table($db);$db->beginTransaction();nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');$deleted=$db->exec('DELETE FROM nic_statistics_daily');$db->exec('DELETE FROM nic_budget_statistics_windows');$deleted+=$db->exec('DELETE FROM nic_budget_statistics');nic_audit($db,$admin['id'],'statistics-reset');$db->commit();nic_reply(['ok'=>true,'deleted'=>max(0,(int)$deleted)]);
    }
    if ($route==='settings' && $method==='POST') {
        $s=nic_clean_settings($input['settings']??null);$revision=$input['revision']??null;
        if(in_array('required',$s['access']['totp'],true)&&($c['totp_required_ready']??false)!==true)nic_fail('Pflicht-2FA erst nach bestätigter Server-Wiederherstellungsprüfung freigeben.',403);
        nic_totp_table($db);
        if(!is_int($revision)||$revision<1)nic_fail('Versionsnummer fehlt.');
        nic_media_table($db);
        $db->beginTransaction();
        $previousPayload = nic_query($db, 'SELECT payload FROM nic_settings WHERE id=1 AND revision=? FOR UPDATE', [$revision])->fetchColumn();
        if ($previousPayload === false) {
            $db->rollBack();
            nic_fail('Die Einstellungen wurden inzwischen geändert. Bitte neu laden.', 409);
        }
        $previousSettings = json_decode($previousPayload, true, 512, JSON_THROW_ON_ERROR);
        // Revoke all sessions when a role transitions to mandatory, including sessions
        // established before enrollment. Require the saving admin to be enrolled.
        foreach(['admin','user'] as $role){
            if(nic_totp_required($s,$role)&&!nic_totp_required($previousSettings,$role)){
                if($role==='admin'&&!nic_query($db,'SELECT enabled FROM nic_totp WHERE user_id=?',[$admin['id']])->fetchColumn()){$db->rollBack();nic_fail('Aktiviere zuerst die eigene Administrator-2FA.',409);}
                nic_query($db,'DELETE FROM nic_sessions WHERE user_id IN (SELECT id FROM nic_users WHERE role=?)',[$role]);
            }
        }
        $changed=nic_query($db,'UPDATE nic_settings SET payload=?,revision=revision+1,updated_by=?,updated_at=? WHERE id=1 AND revision=?',[json_encode($s,JSON_THROW_ON_ERROR),$admin['id'],nic_now(),$revision]);
        if(!$changed->rowCount()){$db->rollBack();nic_fail('Die Einstellungen wurden inzwischen geändert. Bitte neu laden.',409);}
        // Remove only previously published IDs explicitly omitted from this revision.
        $removedIds = array_keys(array_diff_key($previousSettings['mediaLibrary'] ?? [], $s['mediaLibrary']));
        if ($removedIds) {
            $marks = implode(',', array_fill(0, count($removedIds), '?'));
            nic_query($db, 'DELETE FROM nic_media WHERE id IN (' . $marks . ')', $removedIds);
        }
        nic_audit($db,$admin['id'],'settings');$db->commit();nic_reply(['ok'=>true,'revision'=>$revision+1,'settings'=>$s]);
    }
    if ($route==='users' && $method==='GET') {
        $page = max(0, min(100000, (int)($_GET['page'] ?? 0)));
        $offset = $page * 50;
        nic_totp_table($db);
        $where = [];
        $params = [];
        foreach (['q', 'role', 'status', 'totp'] as $filter) {
            if (isset($_GET[$filter]) && !is_string($_GET[$filter])) nic_fail('Ungültiger Benutzerfilter.');
        }
        $search = trim($_GET['q'] ?? '');
        if ($search !== '') {
            if (strlen($search) > 1024) nic_fail('Der Suchbegriff ist zu lang.');
            $where[] = "CONCAT_WS(' ', u.first_name, u.last_name, u.email) LIKE ? ESCAPE '!'";
            $params[] = '%' . strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
        }
        $role = $_GET['role'] ?? '';
        if ($role !== '') {
            if (!in_array($role, ['admin', 'employee', 'user'], true)) nic_fail('Ungültige Benutzerrolle.');
            $where[] = 'u.role = ?';
            $params[] = $role;
        }
        $status = $_GET['status'] ?? '';
        $statuses = [
            'active' => "u.status = 'active' AND u.verified_at IS NOT NULL",
            'unverified' => "u.status = 'active' AND u.verified_at IS NULL",
            'blocked' => "u.status = 'blocked'",
        ];
        if ($status !== '') {
            if (!isset($statuses[$status])) nic_fail('Ungültiger Kontostatus.');
            $where[] = $statuses[$status];
        }
        $totp = $_GET['totp'] ?? '';
        if ($totp !== '') {
            if (!in_array($totp, ['0', '1'], true)) nic_fail('Ungültiger 2FA-Status.');
            $where[] = 'COALESCE(t.enabled, 0) = ?';
            $params[] = $totp;
        }
        if ($admin['role']==='employee') $where[] = "u.role='user'";
        $predicate = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $users = nic_query($db, 'SELECT u.id,u.email,u.first_name,u.last_name,u.role,u.status,u.verified_at,u.created_at,
            COALESCE(t.enabled,0) AS totpEnabled,t.recovery_hashes
            FROM nic_users u LEFT JOIN nic_totp t ON t.user_id=u.id' . $predicate .
            ' ORDER BY u.created_at,u.id LIMIT 51 OFFSET ' . $offset, $params)->fetchAll(PDO::FETCH_ASSOC);
        $more = count($users) > 50;
        $users = array_slice($users, 0, 50);
        foreach ($users as &$record) {
            $record['totpEnabled'] = (bool)$record['totpEnabled'];
            $codes = $record['totpEnabled'] ? json_decode($record['recovery_hashes'], true) : null;
            $record['recoveryRemaining'] = is_array($codes) ? count($codes) : 0;
            unset($record['recovery_hashes']);
        }
        unset($record);
        nic_reply(['users' => $users, 'more' => $more]);
    }
    if ($route==='users-import' && $method==='POST') {
        $rows=$input['users']??null;
        if(!is_array($rows)||count($rows)<1||count($rows)>2000)nic_fail('Der Import muss 1 bis 2.000 Nutzerkonten enthalten.');
        $users=[];$emails=[];
        foreach($rows as $row){
            if(!is_array($row))nic_fail('Ungültiger Datensatz in der Importdatei.');
            $email=nic_email($row['email']??null);$first=nic_name($row['first_name']??null);$last=nic_name($row['last_name']??null);
            if(isset($emails[$email]))nic_fail('Eine E-Mail-Adresse ist in der Importdatei mehrfach vorhanden.');
            $emails[$email]=true;$users[]=['email'=>$email,'first_name'=>$first,'last_name'=>$last];
        }
        $db->beginTransaction();
        try{
            nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
            $created=0;$updated=0;
            foreach($users as $row){
                $id=nic_query($db,'SELECT id FROM nic_users WHERE email=? FOR UPDATE',[$row['email']])->fetchColumn();
                if($id!==false){
                    nic_query($db,'UPDATE nic_users SET first_name=?,last_name=? WHERE id=?',[$row['first_name'],$row['last_name'],$id]);$updated++;continue;
                }
                nic_query($db,'INSERT INTO nic_users(id,email,first_name,last_name,role,status,verified_at,created_at) VALUES (?,?,?,?,?,?,NULL,?)',[bin2hex(random_bytes(16)),$row['email'],$row['first_name'],$row['last_name'],'user','active',nic_now()]);$created++;
            }
            nic_audit($db,$admin['id'],'users-import');$db->commit();
        }catch(Throwable $error){if($db->inTransaction())$db->rollBack();throw $error;}
        nic_reply(['ok'=>true,'created'=>$created,'updated'=>$updated]);
    }
    if ($route==='user-role' && $method==='POST') {
        $target = $input['id'] ?? null;
        $role = $input['role'] ?? null;
        if (!is_string($target) || !preg_match('/^[a-f0-9]{32}$/D', $target) ||
            !in_array($role, ['admin','employee','user'], true)) nic_fail('Ungültige Benutzerrolle.');
        if ($target === $admin['id']) nic_fail('Die eigene Administratorrolle kann hier nicht geändert werden.',409);
        nic_require_fresh_totp($db,$c,$admin,$input['secondFactor']??null,true);
        $db->beginTransaction();
        try {
            nic_query($db, 'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
            $admin = nic_admin($db,$c);
            $account = nic_query($db, 'SELECT role,status,verified_at FROM nic_users WHERE id=? FOR UPDATE', [$target])->fetch(PDO::FETCH_ASSOC);
            if (!$account) nic_fail('Benutzer nicht gefunden.',404);
            if ($account['role'] === $role) {
                $db->commit();
                nic_reply(['ok'=>true]);
            }
            if ($role !== 'user' && ($account['status'] !== 'active' || !$account['verified_at'])) {
                nic_fail('Für diese Rolle ist ein aktives, verifiziertes Konto erforderlich.',409);
            }
            nic_query($db, 'UPDATE nic_users SET role=? WHERE id=?', [$role,$target]);
            if ($account['role']==='employee' && $role!=='employee') nic_query($db,'DELETE FROM nic_employee_permissions WHERE user_id=?',[$target]);
            nic_query($db, 'DELETE FROM nic_sessions WHERE user_id=?', [$target]);
            nic_query($db, 'DELETE FROM nic_challenges WHERE user_id=?', [$target]);
            nic_audit($db,$admin['id'],'role-'.$account['role'].'-to-'.$role,$target);
            $db->commit();
        } catch (Throwable $error) {
            if ($db->inTransaction()) $db->rollBack();
            throw $error;
        }
        nic_reply(['ok'=>true]);
    }
    if ($route==='user-edit' && $method==='POST') {
        $target = $input['id'] ?? null;
        if (!is_string($target) || !preg_match('/^[a-f0-9]{32}$/D', $target)) nic_fail('Ungültiger Benutzer.');
        $first = nic_name($input['first_name'] ?? null);
        $last = nic_name($input['last_name'] ?? null);
        $db->beginTransaction();
        try {
            nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
            $admin = nic_require_employee_right($db,$c,'users.edit');
            $record = nic_query($db, 'SELECT first_name,last_name,role FROM nic_users WHERE id=? FOR UPDATE', [$target])->fetch(PDO::FETCH_ASSOC);
            if (!$record) {
                $db->rollBack();
                nic_fail('Benutzer nicht gefunden.',404);
            }
            if ($admin['role']==='employee' && $record['role']!=='user') nic_fail('Zugriff verweigert.',403);
            if ($record['first_name'] !== $first || $record['last_name'] !== $last) {
                nic_query($db, 'UPDATE nic_users SET first_name=?,last_name=? WHERE id=?', [$first,$last,$target]);
                nic_audit($db,$admin['id'],'user-edit',$target);
            }
            $db->commit();
        } catch (Throwable $error) {
            if ($db->inTransaction()) $db->rollBack();
            throw $error;
        }
        nic_reply(['ok'=>true]);
    }
    if ($route==='user-action' && $method==='POST') {
        $target=$input['id']??'';$action=$input['action']??'';
        if(!is_string($target)||!preg_match('/^[a-f0-9]{32}$/D',$target)||!in_array($action,['block','unblock','delete'],true))nic_fail('Ungültige Benutzeraktion.');
        $db->beginTransaction();
        // Serialize all administrative deletions/blocks with the settings singleton.
        nic_query($db,'SELECT id FROM nic_settings WHERE id=1 FOR UPDATE');
        $admin = $right===null ? nic_admin($db,$c) : nic_require_employee_right($db,$c,$right);
        $u=nic_query($db,'SELECT id,role,status FROM nic_users WHERE id=? FOR UPDATE',[$target])->fetch(PDO::FETCH_ASSOC);
        if($admin['role']==='employee' && ($u['role']??null)!=='user')nic_fail('Zugriff verweigert.',403);
        if(!$u){$db->rollBack();nic_fail('Benutzer nicht gefunden.',404);}
        if($target===$admin['id']){$db->rollBack();nic_fail('Das eigene Admin-Konto kann hier nicht gesperrt oder gelöscht werden.',409);}
        if($u['role']==='admin' && $u['status']==='active' && $action!=='unblock') {
            $count=(int)nic_query($db,"SELECT COUNT(*) FROM nic_users WHERE role='admin' AND status='active'")->fetchColumn();
            if($count<=1){$db->rollBack();nic_fail('Der letzte aktive Administrator muss erhalten bleiben.',409);}
        }
        nic_audit($db,$admin['id'],$action,$target);
        if($action==='delete') {
            nic_remove_account($db,$target);
        } else {
            nic_query($db,'UPDATE nic_users SET status=? WHERE id=?',[$action==='block'?'blocked':'active',$target]);
            if($action==='block') {nic_query($db,'DELETE FROM nic_sessions WHERE user_id=?',[$target]);nic_query($db,'DELETE FROM nic_challenges WHERE user_id=?',[$target]);}
        }
        $db->commit();nic_reply(['ok'=>true]);
    }
    nic_fail('Nicht gefunden.',404);
}
