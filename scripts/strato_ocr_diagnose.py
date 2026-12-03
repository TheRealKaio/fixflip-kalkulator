
"""STRATO PHP, MariaDB and TOTP read-only diagnostic."""

import hashlib
import json
import os
import secrets
import statistics
import time

from datetime import datetime, timezone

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

$now = time();
$step = intdiv($now, 30);

$report = [
    'php' => [
        'unix_time' => $now,
        'microtime' => microtime(true),
        'utc_time' => gmdate('c', $now),
        'local_time' => date('c', $now),
        'timezone' => date_default_timezone_get(),
        'timezone_offset' => date('P', $now),
        'totp_step' => $step,
        'remaining_seconds' => 30 - ($now % 30),
        'pdo_mysql' => extension_loaded('pdo_mysql'),
        'openssl' => extension_loaded('openssl'),
    ],

    'database' => [
        'status' => 'not_checked'
    ],

    'totp_state' => [
        'status' => 'not_checked'
    ],

    'synthetic_tests' => [],

    'source_checks' => [],

    'errors' => [],
];

$db = null;

try {

    $app = dirname(__DIR__, 2)
        . '/immocheck-private/app.php';

    if (!is_file($app)) {
        throw new RuntimeException('Application missing');
    }

    require_once $app;

    $requiredFunctions = [
        'nic_config',
        'nic_db',
        'nic_totp_code',
        'nic_totp_step',
        'nic_totp_consume',
        'nic_require_fresh_totp',
    ];

    foreach ($requiredFunctions as $function) {

        $report['source_checks'][$function] =
            function_exists($function);
    }

    $source = file_get_contents($app);

    if (is_string($source)) {

        foreach (
            [
                'nic_totp_consume',
                'nic_require_fresh_totp'
            ] as $function
        ) {

            if (!function_exists($function)) {
                continue;
            }

            $reflection = new ReflectionFunction(
                $function
            );

            $lines = explode("\n", $source);

            $body = implode(
                "\n",
                array_slice(
                    $lines,
                    $reflection->getStartLine() - 1,
                    $reflection->getEndLine()
                    - $reflection->getStartLine() + 1
                )
            );

            $report['source_checks'][
                $function . '_uses_last_step'
            ] = str_contains($body, 'last_step');

            $report['source_checks'][
                $function . '_uses_common_validator'
            ] = str_contains($body, 'nic_totp_step(');

            $report['source_checks'][
                $function . '_uses_transaction'
            ] = str_contains($body, 'beginTransaction');

            $report['source_checks'][
                $function . '_uses_row_lock'
            ] = str_contains($body, 'FOR UPDATE');

            $report['source_checks'][
                $function . '_updates_last_step'
            ] = str_contains(
                $body,
                'UPDATE nic_totp SET last_step'
            );
        }
    }

    /*
     * Synthetic TOTP tests.
     * No production secrets or actual user codes.
     */

    $testSecret = '12345678901234567890';
    $testNow = 1700000015;
    $testStep = intdiv($testNow, 30);

    $currentCode = nic_totp_code(
        $testSecret,
        $testStep
    );

    $previousCode = nic_totp_code(
        $testSecret,
        $testStep - 1
    );

    $nextCode = nic_totp_code(
        $testSecret,
        $testStep + 1
    );

    $tests = [];

    $tests['reference_vector_correct'] =
        nic_totp_code($testSecret, 1) === '287082';

    $tests['current_code_accepted'] =
        nic_totp_step(
            $testSecret,
            $currentCode,
            $testStep - 1,
            $testNow
        ) === $testStep;

    $tests['reused_code_rejected'] =
        nic_totp_step(
            $testSecret,
            $currentCode,
            $testStep,
            $testNow
        ) === null;

    $tests['previous_window_accepted'] =
        nic_totp_step(
            $testSecret,
            $previousCode,
            $testStep - 2,
            $testNow
        ) === $testStep - 1;

    $tests['next_window_accepted'] =
        nic_totp_step(
            $testSecret,
            $nextCode,
            $testStep - 1,
            $testNow
        ) === $testStep + 1;

    $tests['expired_code_rejected'] =
        nic_totp_step(
            $testSecret,
            nic_totp_code(
                $testSecret,
                $testStep - 3
            ),
            -1,
            $testNow
        ) === null;

    $tests['invalid_length_rejected'] =
        nic_totp_step(
            $testSecret,
            '12345',
            -1,
            $testNow
        ) === null;

    $tests['letters_rejected'] =
        nic_totp_step(
            $testSecret,
            'abcdef',
            -1,
            $testNow
        ) === null;

    $tests['whitespace_rejected'] =
        nic_totp_step(
            $testSecret,
            ' ' . $currentCode,
            -1,
            $testNow
        ) === null;

    $tests['duplicate_submission_rejected'] =
        $tests['current_code_accepted']
        && $tests['reused_code_rejected'];

    $tests['future_last_step_blocks_current_code'] =
        nic_totp_step(
            $testSecret,
            $currentCode,
            $testStep + 2,
            $testNow
        ) === null;

    $tests['fresh_code_after_previous_use_accepted'] =
        nic_totp_step(
            $testSecret,
            $currentCode,
            $testStep - 1,
            $testNow
        ) === $testStep;

    $leadingZeroFound = false;
    $leadingZeroCorrect = false;

    for ($i = 1; $i < 1000; $i++) {

        $code = nic_totp_code(
            $testSecret,
            $testStep + $i
        );

        if ($code[0] === '0') {

            $leadingZeroFound = true;

            $leadingZeroCorrect =
                strlen($code) === 6
                && nic_totp_step(
                    $testSecret,
                    $code,
                    $testStep + $i - 1,
                    ($testStep + $i) * 30 + 10
                ) === $testStep + $i;

            break;
        }
    }

    $tests['leading_zero_supported'] =
        $leadingZeroFound && $leadingZeroCorrect;

    $report['synthetic_tests'] = $tests;

    unset(
        $testSecret,
        $currentCode,
        $previousCode,
        $nextCode,
        $code
    );

    /*
     * Use the application's existing database connection.
     * Never print configuration or credentials.
     */

    $config = nic_config();
    $db = nic_db($config);

    unset($config);

    /*
     * Read-only transaction.
     * No INSERT, UPDATE, DELETE or schema changes.
     */

    $db->exec('START TRANSACTION READ ONLY');

    try {

        $before = microtime(true);

        $dbClock = $db->query(
            'SELECT
                UNIX_TIMESTAMP() AS unix_time,
                UTC_TIMESTAMP() AS utc_time,
                @@session.time_zone AS session_timezone'
        )->fetch(PDO::FETCH_ASSOC);

        $after = microtime(true);

        $dbTime = (int)$dbClock['unix_time'];

        $report['database'] = [
            'status' => 'ok',
            'unix_time' => $dbTime,
            'utc_time' => $dbClock['utc_time'],
            'session_timezone' =>
                $dbClock['session_timezone'],
            'totp_step' => intdiv($dbTime, 30),
            'php_db_offset_seconds' =>
                round(
                    $dbTime - (($before + $after) / 2),
                    3
                ),
            'query_duration_seconds' =>
                round($after - $before, 3),
        ];

        /*
         * Aggregate administrator TOTP state.
         * No names, email addresses, IDs, secrets,
         * recovery codes or personal data returned.
         */

        $currentStep = intdiv(time(), 30);

        $query = $db->prepare(
            "SELECT
                COUNT(*) AS enabled_admin_count,

                COALESCE(SUM(
                    CASE WHEN t.last_step < 0
                    THEN 1 ELSE 0 END
                ), 0) AS unused_count,

                COALESCE(SUM(
                    CASE WHEN t.last_step = ?
                    THEN 1 ELSE 0 END
                ), 0) AS current_step_used_count,

                COALESCE(SUM(
                    CASE WHEN t.last_step = ?
                    THEN 1 ELSE 0 END
                ), 0) AS next_step_used_count,

                COALESCE(SUM(
                    CASE WHEN t.last_step > ?
                    THEN 1 ELSE 0 END
                ), 0) AS beyond_tolerance_count,

                COALESCE(SUM(
                    CASE
                    WHEN t.last_step >= 0
                    AND t.last_step < ?
                    THEN 1 ELSE 0 END
                ), 0) AS older_step_count

            FROM nic_totp t

            INNER JOIN nic_users u
                ON u.id = t.user_id

            WHERE t.enabled = 1
                AND u.role = 'admin'
                AND u.status = 'active'"
        );

        $query->execute([
            $currentStep,
            $currentStep + 1,
            $currentStep + 1,
            $currentStep
        ]);

        $state = $query->fetch(PDO::FETCH_ASSOC);

        $report['totp_state'] = [
            'status' => 'ok',
            'current_step' => $currentStep,
            'enabled_admin_count' =>
                (int)$state['enabled_admin_count'],
            'unused_count' =>
                (int)$state['unused_count'],
            'current_step_used_count' =>
                (int)$state['current_step_used_count'],
            'next_step_used_count' =>
                (int)$state['next_step_used_count'],
            'beyond_tolerance_count' =>
                (int)$state['beyond_tolerance_count'],
            'older_step_count' =>
                (int)$state['older_step_count'],
        ];

    } finally {

        $db->exec('ROLLBACK');
    }

} catch (Throwable $e) {

    /*
     * Never return exception messages, SQL statements,
     * credentials or stack traces.
     */

    $report['errors'][] = get_class($e);

    if ($report['database']['status'] !== 'ok') {
        $report['database']['status'] = 'failed';
    }

    if ($report['totp_state']['status'] !== 'ok') {
        $report['totp_state']['status'] = 'failed';
    }
}

echo json_encode(
    $report,
    JSON_UNESCAPED_SLASHES
    | JSON_INVALID_UTF8_SUBSTITUTE
);
'''


def evaluate(report, start, end):

    reference = (start + end) / 2

    php = report["php"]

    offset = float(php["microtime"]) - reference

    print("\nPHP-ZEITDIAGNOSE")

    print(
        "GitHub UTC:",
        datetime.fromtimestamp(
            reference,
            timezone.utc
        ).isoformat()
    )

    print("PHP UTC:", php["utc_time"])
    print("PHP Ortszeit:", php["local_time"])
    print("PHP Zeitzone:", php["timezone"])

    print(
        f"PHP Zeitabweichung: {offset:.3f} Sekunden"
    )

    print(
        f"Messunsicherheit: +/- {(end-start)/2:.3f} Sekunden"
    )

    print("\nDATENBANKDIAGNOSE")

    print(
        json.dumps(
            report["database"],
            indent=2,
            ensure_ascii=True
        )
    )

    print("\nAUTHENTICATOR-DATENBANKSTATUS")

    print(
        json.dumps(
            report["totp_state"],
            indent=2,
            ensure_ascii=True
        )
    )

    state = report["totp_state"]

    if state.get("status") == "ok":

        if state["enabled_admin_count"] == 0:

            print(
                "HINWEIS: Kein aktiver Admin "
                "mit aktivierter 2FA gefunden."
            )

        if state["beyond_tolerance_count"] > 0:

            print(
                "AUFFAELLIG: Gespeicherter "
                "TOTP-Schritt ausserhalb "
                "des tolerierten Zeitfensters."
            )

        elif state["next_step_used_count"] > 0:

            print(
                "HINWEIS: Ein nachfolgender "
                "Zeitschritt wurde bereits akzeptiert."
            )

        elif state["current_step_used_count"] > 0:

            print(
                "HINWEIS: Aktueller Zeitschritt "
                "bereits verwendet."
            )

        else:

            print(
                "TOTP-Datenbankstatus: "
                "Keine aktuell erkennbare Auffaelligkeit."
            )

    print("\nSYNTHETISCHE TOTP-TESTS")

    failed_tests = []

    for name, result in report[
        "synthetic_tests"
    ].items():

        print(
            name + ": "
            + ("PASS" if result is True else "FAIL")
        )

        if result is not True:
            failed_tests.append(name)

    print("\nPHP-QUELLCODEPRUEFUNG")

    for name, value in report[
        "source_checks"
    ].items():

        print(
            name + ": "
            + ("YES" if value else "NO")
        )

    print("\nDIAGNOSEFEHLER:", report["errors"])

    complete = (
        report["database"].get("status") == "ok"
        and state.get("status") == "ok"
        and len(report["synthetic_tests"]) == 13
        and not failed_tests
        and not report["errors"]
    )

    return offset, complete


def main():

    print("=" * 60, flush=True)

    print(
        "STRATO PHP / MARIADB / TOTP GESAMTDIAGNOSE",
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

    measurements = []
    successful_checks = []

    expected_fields = {
        "php",
        "database",
        "totp_state",
        "synthetic_tests",
        "source_checks",
        "errors",
    }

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

                for attempt in range(3):

                    start = time.time()

                    status, _, body, _ = origin_request(
                        WWW,
                        ip,
                        path,
                        "GET",
                        limit=16384,
                        preview_token=secret
                    )

                    end = time.time()

                    if status != 200:

                        raise CheckError(
                            "Protected PHP probe unavailable."
                        )

                    report = json.loads(body)

                    if (
                        not isinstance(report, dict)
                        or set(report) != expected_fields
                    ):

                        raise CheckError(
                            "Unexpected probe response."
                        )

                    print(
                        "\n" + "=" * 60,
                        flush=True
                    )

                    print(
                        f"GESAMTMESSUNG {attempt + 1}",
                        flush=True
                    )

                    offset, complete = evaluate(
                        report,
                        start,
                        end
                    )

                    measurements.append(offset)

                    successful_checks.append(complete)

                    if attempt < 2:
                        time.sleep(3)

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

    if not measurements:

        raise CheckError(
            "No valid measurements."
        )

    print("\n" + "=" * 60)
    print("GESAMTZUSAMMENFASSUNG")
    print("=" * 60)

    print("Messungen:", len(measurements))

    print(
        "Mittlere PHP Zeitabweichung:",
        round(statistics.mean(measurements), 3),
        "Sekunden"
    )

    print(
        "Maximale PHP Zeitabweichung:",
        round(max(abs(x) for x in measurements), 3),
        "Sekunden"
    )

    print(
        "Vollstaendige Diagnosemessungen:",
        sum(successful_checks)
    )

    print(
        "Keine permanenten Aenderungen am Produktivsystem."
    )

    print(
        "Keine Aenderungen an der Authentifizierung."
    )

    print(
        "Keine Aenderungen an Datenbankinhalten."
    )

    print(
        "Keine Ausgabe von Benutzerkennungen, "
        "Passwoertern oder 2FA-Schluesseln."
    )

    if not all(successful_checks):

        raise CheckError(
            "Diagnosis incomplete or synthetic test failed."
        )

    print("GESAMTDIAGNOSE ABGESCHLOSSEN")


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
