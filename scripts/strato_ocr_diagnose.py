
"""STRATO database and TOTP final diagnostic."""

import hashlib
import json
import os
import secrets
import time

from strato_publish import connection
from strato_activate import WWW, origin_ips, origin_request
from strato_sftp_check import validate_root, CheckError
from strato_stage import write_new, read_regular, existing


PHP = r'''<?php

declare(strict_types=1);

ini_set('display_errors', '0');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');

if (
    ($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' ||
    time() > EXPIRY ||
    !hash_equals(
        'DIGEST',
        hash(
            'sha256',
            $_SERVER['HTTP_X_NIC_PREVIEW_TOKEN'] ?? ''
        )
    )
) {
    http_response_code(403);
    echo '{"error":"Forbidden"}';
    exit;
}

$report = [];
$db = null;

function diagnostic_check(
    string $name,
    callable $callback
): void {

    global $report;

    try {

        $report[$name] = [
            'status' => 'ok',
            'result' => $callback(),
        ];

    } catch (Throwable $e) {

        $error = [
            'status' => 'failed',
            'exception' => get_class($e),
        ];

        if ($e instanceof PDOException) {

            $state = $e->errorInfo[0]
                ?? (string)$e->getCode();

            $error['sqlstate'] =
                preg_match('/^[A-Z0-9]{5}$/D', $state)
                ? $state
                : 'unknown';

            $error['driver_error_number'] =
                (int)($e->errorInfo[1] ?? 0);
        }

        $report[$name] = $error;
    }
}

$app = dirname(__DIR__, 2)
    . '/immocheck-private/app.php';

diagnostic_check(
    'application',
    static function() use ($app) {

        if (!is_file($app)) {
            throw new RuntimeException();
        }

        require_once $app;

        return [
            'application_loaded' => true,
            'nic_config_available' =>
                function_exists('nic_config'),
            'nic_db_available' =>
                function_exists('nic_db'),
            'nic_totp_step_available' =>
                function_exists('nic_totp_step'),
        ];
    }
);

diagnostic_check(
    'database_connection',
    static function() {

        global $db;

        $config = nic_config();
        $db = nic_db($config);

        unset($config);

        return [
            'connection_available' => true,
            'pdo_driver' =>
                $db->getAttribute(
                    PDO::ATTR_DRIVER_NAME
                ),
        ];
    }
);

if ($db instanceof PDO) {

    diagnostic_check(
        'database_version',
        static function() use ($db) {

            return [
                'version' =>
                    $db->query(
                        'SELECT VERSION()'
                    )->fetchColumn(),
            ];
        }
    );

    diagnostic_check(
        'database_clock',
        static function() use ($db) {

            $before = microtime(true);

            /*
             * Positional fields avoid reserved
             * SQL words used as aliases.
             */

            $row = $db->query(
                'SELECT
                    UNIX_TIMESTAMP(),
                    UTC_TIMESTAMP(),
                    @@session.time_zone'
            )->fetch(PDO::FETCH_NUM);

            $after = microtime(true);

            $dbTime = (int)$row[0];
            $phpTime = ($before + $after) / 2;

            return [
                'database_unix_time' => $dbTime,
                'database_utc' => $row[1],
                'database_timezone' => $row[2],
                'php_unix_time' => (int)$phpTime,
                'php_database_offset_seconds' =>
                    round($dbTime - $phpTime, 3),
                'database_totp_step' =>
                    intdiv($dbTime, 30),
                'php_totp_step' =>
                    intdiv((int)$phpTime, 30),
            ];
        }
    );

    diagnostic_check(
        'totp_table_structure',
        static function() use ($db) {

            $query = $db->query(
                "SELECT
                    COLUMN_NAME,
                    DATA_TYPE,
                    IS_NULLABLE
                 FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE()
                   AND TABLE_NAME = 'nic_totp'
                   AND COLUMN_NAME IN (
                       'user_id',
                       'enabled',
                       'last_step'
                   )
                 ORDER BY COLUMN_NAME"
            );

            return $query->fetchAll(
                PDO::FETCH_ASSOC
            );
        }
    );

    diagnostic_check(
        'totp_table_engine',
        static function() use ($db) {

            return [
                'engine' => $db->query(
                    "SELECT ENGINE
                     FROM information_schema.TABLES
                     WHERE TABLE_SCHEMA = DATABASE()
                       AND TABLE_NAME = 'nic_totp'"
                )->fetchColumn(),
            ];
        }
    );

    diagnostic_check(
        'read_only_transaction',
        static function() use ($db) {

            $started = false;

            try {

                $db->exec(
                    'START TRANSACTION READ ONLY'
                );

                $started = true;

                $result = $db->query(
                    'SELECT 1'
                )->fetchColumn();

                return [
                    'supported' => true,
                    'select_successful' =>
                        (int)$result === 1,
                ];

            } finally {

                if ($started) {
                    $db->exec('ROLLBACK');
                }
            }
        }
    );

    diagnostic_check(
        'active_admin_totp_state',
        static function() use ($db) {

            $current = intdiv(time(), 30);

            /*
             * Aggregate counts only.
             * No account IDs, names, email addresses,
             * keys or authenticator codes.
             */

            $query = $db->prepare(
                "SELECT
                    COUNT(*),

                    COALESCE(SUM(
                        CASE WHEN t.last_step < 0
                        THEN 1 ELSE 0 END
                    ), 0),

                    COALESCE(SUM(
                        CASE WHEN t.last_step = ?
                        THEN 1 ELSE 0 END
                    ), 0),

                    COALESCE(SUM(
                        CASE WHEN t.last_step = ?
                        THEN 1 ELSE 0 END
                    ), 0),

                    COALESCE(SUM(
                        CASE WHEN t.last_step > ?
                        THEN 1 ELSE 0 END
                    ), 0),

                    COALESCE(SUM(
                        CASE
                        WHEN t.last_step >= 0
                        AND t.last_step < ?
                        THEN 1 ELSE 0 END
                    ), 0)

                 FROM nic_totp t

                 INNER JOIN nic_users u
                    ON u.id = t.user_id

                 WHERE t.enabled = 1
                   AND u.role = 'admin'
                   AND u.status = 'active'"
            );

            $query->execute([
                $current,
                $current + 1,
                $current + 1,
                $current,
            ]);

            $row = $query->fetch(
                PDO::FETCH_NUM
            );

            return [
                'active_admins_with_totp' =>
                    (int)$row[0],

                'unused_factor_count' =>
                    (int)$row[1],

                'current_step_consumed_count' =>
                    (int)$row[2],

                'next_step_consumed_count' =>
                    (int)$row[3],

                'future_step_anomaly_count' =>
                    (int)$row[4],

                'older_step_count' =>
                    (int)$row[5],
            ];
        }
    );

} else {

    $report['database_checks'] = [
        'status' => 'skipped',
        'reason' => 'database_connection_failed',
    ];
}

diagnostic_check(
    'authentication_source',
    static function() use ($app) {

        $source = file_get_contents($app);

        if (!is_string($source)) {
            throw new RuntimeException();
        }

        $lines = explode("\n", $source);

        $functionBody =
            static function(string $name)
            use ($lines): string {

                $reflection =
                    new ReflectionFunction($name);

                return implode(
                    "\n",
                    array_slice(
                        $lines,
                        $reflection->getStartLine() - 1,
                        $reflection->getEndLine()
                        - $reflection->getStartLine()
                        + 1
                    )
                );
            };

        $consume = $functionBody(
            'nic_totp_consume'
        );

        $fresh = $functionBody(
            'nic_require_fresh_totp'
        );

        $run = $functionBody('nic_run');

        /*
         * Inspect login caller instead of only
         * inspecting the TOTP helper.
         */

        $loginPosition = strpos(
            $run,
            'nic_totp_consume('
        );

        $loginPrefix = $loginPosition !== false
            ? substr(
                $run,
                0,
                $loginPosition
            )
            : '';

        $loginTransaction = strrpos(
            $loginPrefix,
            'beginTransaction'
        );

        $loginLock = strrpos(
            $loginPrefix,
            'FOR UPDATE'
        );

        $maintenancePosition = strpos(
            $run,
            'if($maintenanceControl)'
        );

        $maintenanceBody =
            $maintenancePosition !== false
            ? substr(
                $run,
                $maintenancePosition,
                1800
            )
            : '';

        $factorPosition = strpos(
            $maintenanceBody,
            'nic_require_fresh_totp'
        );

        $statusPosition = strpos(
            $maintenanceBody,
            'is_bool'
        );

        return [

            'login_uses_common_validator' =>
                str_contains(
                    $consume,
                    'nic_totp_step('
                ),

            'maintenance_uses_common_validator' =>
                str_contains(
                    $fresh,
                    'nic_totp_step('
                ),

            'login_updates_last_step' =>
                str_contains(
                    $consume,
                    'UPDATE nic_totp SET last_step'
                ),

            'maintenance_updates_last_step' =>
                str_contains(
                    $fresh,
                    'UPDATE nic_totp SET last_step'
                ),

            'login_caller_contains_transaction' =>
                $loginTransaction !== false,

            'login_caller_contains_row_lock' =>
                $loginLock !== false,

            'maintenance_contains_transaction' =>
                str_contains(
                    $fresh,
                    'beginTransaction'
                ),

            'maintenance_contains_row_lock' =>
                str_contains(
                    $fresh,
                    'FOR UPDATE'
                ),

            'maintenance_requires_fresh_factor' =>
                $factorPosition !== false,

            'maintenance_consumes_factor_before_status_validation' =>
                $factorPosition !== false
                && $statusPosition !== false
                && $factorPosition < $statusPosition,

            'maintenance_uses_audit' =>
                str_contains(
                    $maintenanceBody,
                    'nic_audit('
                ),

            'maintenance_exclusive_lock_requested' =>
                str_contains(
                    $run,
                    'nic_maintenance_lock($maintenanceControl||$restoring)'
                ),

            'fresh_factor_commits_separately' =>
                str_contains(
                    $fresh,
                    'last_step'
                )
                && str_contains(
                    $fresh,
                    'commit()'
                ),
        ];
    }
);

echo json_encode(
    $report,
    JSON_UNESCAPED_SLASHES
    | JSON_INVALID_UTF8_SUBSTITUTE
);
'''


REQUIRED_CHECKS = {
    "application",
    "database_connection",
    "database_version",
    "database_clock",
    "totp_table_structure",
    "totp_table_engine",
    "active_admin_totp_state",
    "authentication_source",
}


def evaluate(report):

    print("\n" + "=" * 60)
    print("DIAGNOSEERGEBNIS")
    print("=" * 60)

    for name, result in report.items():

        print("\nPRUEFUNG:", name)

        print(
            json.dumps(
                result,
                indent=2,
                ensure_ascii=True
            )
        )

    print("\n" + "=" * 60)
    print("AUTOMATISCHE BEWERTUNG")
    print("=" * 60)

    missing = REQUIRED_CHECKS.difference(
        report.keys()
    )

    failed = [
        name
        for name in REQUIRED_CHECKS
        if report.get(name, {}).get("status")
        != "ok"
    ]

    clock = report.get(
        "database_clock", {}
    ).get("result", {})

    if clock:

        offset = clock[
            "php_database_offset_seconds"
        ]

        if abs(offset) < 3:

            print(
                "DATENBANKZEIT: UNAUFFAELLIG"
            )

        else:

            print(
                "DATENBANKZEIT: WEITER PRUEFEN"
            )

    state = report.get(
        "active_admin_totp_state", {}
    ).get("result", {})

    if state:

        if state[
            "future_step_anomaly_count"
        ] > 0:

            print(
                "AUFFAELLIG: Gespeicherter "
                "Authenticator-Zeitschritt "
                "liegt ausserhalb des Zeitfensters."
            )

        elif state[
            "next_step_consumed_count"
        ] > 0:

            print(
                "HINWEIS: Ein nachfolgender "
                "Zeitschritt wurde bereits verbraucht."
            )

        elif state[
            "current_step_consumed_count"
        ] > 0:

            print(
                "HINWEIS: Aktueller "
                "Authenticator-Zeitschritt "
                "bereits verbraucht."
            )

        else:

            print(
                "Kein aktuell auffaelliger "
                "gespeicherter Zeitschritt."
            )

    source = report.get(
        "authentication_source", {}
    ).get("result", {})

    if source.get(
        "maintenance_consumes_factor_before_status_validation"
    ):

        print(
            "CODE-HINWEIS: Wartungssteuerung "
            "prueft den Authenticator vor "
            "Validierung des Wartungsstatus."
        )

    if source.get(
        "fresh_factor_commits_separately"
    ):

        print(
            "CODE-HINWEIS: Authenticator-Verbrauch "
            "wird separat gespeichert. Eine danach "
            "fehlgeschlagene Aktion kann den Code "
            "bereits verbraucht haben."
        )

    readonly = report.get(
        "read_only_transaction", {}
    )

    if readonly.get("status") != "ok":

        print(
            "HINWEIS: Separate Read-only-Transaktion "
            "nicht bestaetigt. Die festen SELECT-Abfragen "
            "wurden unabhaengig davon ausgefuehrt."
        )

    print(
        "Fehlende Pflichtpruefungen:",
        sorted(missing)
    )

    print(
        "Fehlgeschlagene Pflichtpruefungen:",
        sorted(failed)
    )

    return not missing and not failed


def main():

    print("=" * 60, flush=True)

    print(
        "STRATO DATENBANK UND TOTP ABSCHLUSSDIAGNOSE",
        flush=True
    )

    print("=" * 60, flush=True)

    root = validate_root(
        os.environ.get(
            "STRATO_SFTP_ROOT",
            "/immocheck-web"
        ).rstrip("/")
    )

    secret = secrets.token_hex(32)

    name = (
        "nic-totp-probe-"
        + secrets.token_hex(16)
        + ".php"
    )

    remote = root + "/api/" + name

    payload = PHP.replace(
        "EXPIRY",
        str(int(time.time()) + 180)
    ).replace(
        "DIGEST",
        hashlib.sha256(
            secret.encode()
        ).hexdigest()
    ).encode()

    ips = origin_ips()

    results = []

    with connection() as sftp:

        print(
            "SFTP authentication and pinned host key: OK",
            flush=True
        )

        if existing(sftp, remote) is not None:

            raise CheckError(
                "Probe path already exists; no overwrite."
            )

        try:

            write_new(
                sftp,
                remote,
                payload
            )

            if read_regular(
                sftp,
                remote,
                20000
            ) != payload:

                raise CheckError(
                    "Probe integrity check failed."
                )

            for ip in ips:

                path = "/api/" + name

                status, _, _, _ = origin_request(
                    WWW,
                    ip,
                    path,
                    "GET",
                    limit=16384
                )

                if status != 403:

                    raise CheckError(
                        "Unauthenticated request "
                        "was not rejected."
                    )

                print(
                    "Unauthenticated access rejected: OK",
                    flush=True
                )

                status, _, body, _ = origin_request(
                    WWW,
                    ip,
                    path,
                    "GET",
                    limit=16384,
                    preview_token=secret
                )

                if status != 200:

                    raise CheckError(
                        "Protected diagnostic unavailable. "
                        "HTTP status: " + str(status)
                    )

                report = json.loads(body)

                if not isinstance(report, dict):

                    raise CheckError(
                        "Unexpected diagnostic response."
                    )

                results.append(
                    evaluate(report)
                )

        finally:

            if existing(sftp, remote) is not None:

                if read_regular(
                    sftp,
                    remote,
                    20000
                ) != payload:

                    raise CheckError(
                        "Probe changed externally; "
                        "automatic deletion refused."
                    )

                sftp.remove(remote)

            if existing(sftp, remote) is not None:

                raise CheckError(
                    "Probe cleanup failed."
                )

            print(
                "\nTemporary probe removed.",
                flush=True
            )

    print("\n" + "=" * 60)
    print("ABSCHLUSS")
    print("=" * 60)

    print(
        "Keine permanenten Aenderungen "
        "am Produktivsystem."
    )

    print(
        "Keine Aenderungen an Datenbankinhalten."
    )

    print(
        "Keine Aenderungen der 2FA-Sicherheit."
    )

    if not results or not all(results):

        raise CheckError(
            "Diagnostic incomplete. "
            "See individual check results."
        )

    print(
        "DATENBANK UND TOTP DIAGNOSE ABGESCHLOSSEN"
    )


if __name__ == "__main__":

    try:

        main()

    except Exception as error:

        print(
            str(error)
            if isinstance(error, CheckError)
            else "Diagnostic failed: "
            + type(error).__name__,
            flush=True
        )

        raise SystemExit(1)
