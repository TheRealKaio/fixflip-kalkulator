
"""Temporary authenticated STRATO hosting and PHP time diagnostic."""

import hashlib
import json
import os
import secrets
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

$disabled = array_map(
    'trim',
    explode(',', (string)ini_get('disable_functions'))
);

$allowed = static function($f) use ($disabled) {
    return function_exists($f)
        && !in_array($f, $disabled, true);
};

$python = false;

foreach (
    [
        '/usr/bin/python3',
        '/usr/local/bin/python3',
        '/bin/python3'
    ] as $candidate
) {
    if (@is_executable($candidate)) {
        $python = true;
        break;
    }
}

$phpTime = microtime(true);
$unixTime = (int)floor($phpTime);
$totpStep = intdiv($unixTime, 30);

echo json_encode([

    'php_unix_time' => $unixTime,
    'php_microtime' => $phpTime,
    'php_utc_time' => gmdate(
        'Y-m-d H:i:s',
        $unixTime
    ),
    'php_local_time' => date(
        'Y-m-d H:i:s',
        $unixTime
    ),
    'php_timezone' => date_default_timezone_get(),
    'php_timezone_offset' => date('P', $unixTime),

    'php_totp_step' => $totpStep,
    'php_totp_previous_step' => $totpStep - 1,
    'php_totp_next_step' => $totpStep + 1,
    'php_totp_remaining_seconds' =>
        30 - ($unixTime % 30),

    'php_memory_limit' =>
        preg_match(
            '/^(?:-1|[0-9]+[KMG]?)$/i',
            (string)ini_get('memory_limit')
        )
        ? ini_get('memory_limit')
        : 'unknown',

    'php_execution_seconds' =>
        (int)ini_get('max_execution_time'),

    'php_exec_available' =>
        $allowed('exec'),

    'php_proc_open_available' =>
        $allowed('proc_open'),

    'python_executable_visible' => $python,

    'php_gd' => extension_loaded('gd'),

    'php_imagick' => extension_loaded('imagick'),

    'php_pdo_available' => extension_loaded('pdo'),

    'php_pdo_mysql_available' =>
        extension_loaded('pdo_mysql'),

]);
'''


EXPECTED_FIELDS = {
    'php_unix_time',
    'php_microtime',
    'php_utc_time',
    'php_local_time',
    'php_timezone',
    'php_timezone_offset',
    'php_totp_step',
    'php_totp_previous_step',
    'php_totp_next_step',
    'php_totp_remaining_seconds',
    'php_memory_limit',
    'php_execution_seconds',
    'php_exec_available',
    'php_proc_open_available',
    'python_executable_visible',
    'php_gd',
    'php_imagick',
    'php_pdo_available',
    'php_pdo_mysql_available',
}


def main():

    print("=" * 60, flush=True)
    print("STRATO PHP UND TOTP ZEITDIAGNOSE", flush=True)
    print("=" * 60, flush=True)

    root = validate_root(
        os.environ.get(
            'STRATO_SFTP_ROOT',
            '/immocheck-web'
        ).rstrip('/')
    )

    secret = secrets.token_hex(32)

    name = (
        'nic-totp-probe-'
        + secrets.token_hex(16)
        + '.php'
    )

    remote = root + '/api/' + name

    payload = PHP.replace(
        'EXPIRY',
        str(int(time.time()) + 180)
    ).replace(
        'DIGEST',
        hashlib.sha256(
            secret.encode()
        ).hexdigest()
    ).encode()

    ips = origin_ips()

    measurements = []

    with connection() as sftp:

        print(
            'SFTP authentication and pinned host key: OK',
            flush=True
        )

        transport = (
            sftp.get_channel().get_transport()
        )

        channel = None

        try:

            channel = transport.open_session(
                timeout=5
            )

            channel.settimeout(5)

            channel.exec_command(
                "printf NIC_SSH_OK"
            )

            result = channel.recv(128)

            print(
                'SSH command execution: '
                + (
                    'available'
                    if result == b'NIC_SSH_OK'
                    else 'not confirmed'
                ),
                flush=True
            )

        except Exception:

            print(
                'SSH command execution: not confirmed',
                flush=True
            )

        finally:

            if channel is not None:
                channel.close()

        if existing(sftp, remote) is not None:

            raise CheckError(
                'Probe path already exists; no overwrite.'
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
                    'Probe integrity check failed.'
                )

            for ip in ips:

                path = '/api/' + name

                status, _, _, _ = origin_request(
                    WWW,
                    ip,
                    path,
                    'GET',
                    limit=16384
                )

                if status != 403:

                    raise CheckError(
                        'Unauthenticated request '
                        'was not rejected.'
                    )

                print(
                    '\nUnauthenticated access rejected: OK',
                    flush=True
                )

                for attempt in range(3):

                    start = time.time()

                    status, _, body, _ = origin_request(
                        WWW,
                        ip,
                        path,
                        'GET',
                        limit=16384,
                        preview_token=secret
                    )

                    end = time.time()

                    if status != 200:

                        raise CheckError(
                            'Protected PHP probe unavailable.'
                        )

                    report = json.loads(body)

                    if (
                        not isinstance(report, dict)
                        or set(report) != EXPECTED_FIELDS
                    ):

                        raise CheckError(
                            'Unexpected probe response.'
                        )

                    reference = (start + end) / 2

                    duration = end - start

                    php_time = float(
                        report['php_microtime']
                    )

                    offset = php_time - reference

                    runner_step = int(reference) // 30

                    php_step = int(
                        report['php_totp_step']
                    )

                    measurements.append(offset)

                    print(
                        "\n" + "-" * 60,
                        flush=True
                    )

                    print(
                        f"Messung {attempt + 1}",
                        flush=True
                    )

                    print(
                        json.dumps(
                            report,
                            ensure_ascii=True,
                            indent=2
                        ),
                        flush=True
                    )

                    print(
                        "GitHub Runner UTC: "
                        + datetime.fromtimestamp(
                            reference,
                            timezone.utc
                        ).isoformat(),
                        flush=True
                    )

                    print(
                        f"PHP Zeitabweichung: "
                        f"{offset:.3f} Sekunden",
                        flush=True
                    )

                    print(
                        f"Netzwerklaufzeit: "
                        f"{duration:.3f} Sekunden",
                        flush=True
                    )

                    print(
                        f"Messunsicherheit: "
                        f"+/- {duration / 2:.3f} Sekunden",
                        flush=True
                    )

                    print(
                        f"GitHub TOTP Zeitschritt: "
                        f"{runner_step}",
                        flush=True
                    )

                    print(
                        f"PHP TOTP Zeitschritt: "
                        f"{php_step}",
                        flush=True
                    )

                    print(
                        f"TOTP Schrittabweichung: "
                        f"{php_step - runner_step}",
                        flush=True
                    )

                    if abs(offset) < 3:

                        print(
                            "PHP ZEIT: UNAUFFAELLIG",
                            flush=True
                        )

                    else:

                        print(
                            "PHP ZEIT: WEITER PRUEFEN",
                            flush=True
                        )

                    if attempt < 2:
                        time.sleep(2)

        finally:

            if existing(sftp, remote) is not None:

                if read_regular(
                    sftp,
                    remote,
                    20000
                ) != payload:

                    raise CheckError(
                        'Probe changed externally; '
                        'automatic deletion refused.'
                    )

                sftp.remove(remote)

            if existing(sftp, remote) is not None:

                raise CheckError(
                    'Probe cleanup failed.'
                )

            print(
                '\nTemporary probe removed.',
                flush=True
            )

    if not measurements:

        raise CheckError(
            'No valid PHP time measurements.'
        )

    print("\n" + "=" * 60, flush=True)
    print("ZUSAMMENFASSUNG", flush=True)
    print("=" * 60, flush=True)

    print(
        f"Gueltige Messungen: {len(measurements)}",
        flush=True
    )

    print(
        f"Mittlere PHP Zeitabweichung: "
        f"{sum(measurements) / len(measurements):.3f} Sekunden",
        flush=True
    )

    print(
        f"Maximale PHP Zeitabweichung: "
        f"{max(abs(x) for x in measurements):.3f} Sekunden",
        flush=True
    )

    print(
        "Keine permanenten Aenderungen am Produktivsystem.",
        flush=True
    )

    print(
        "Keine Aenderungen an der Authentifizierung.",
        flush=True
    )

    print(
        "Keine Aenderungen an der Datenbank.",
        flush=True
    )

    print(
        "Datenbankzeit und gespeicherter last_step "
        "wurden noch nicht gemessen.",
        flush=True
    )


if __name__ == '__main__':

    try:

        main()

    except Exception as error:

        print(
            str(error)
            if isinstance(error, CheckError)
            else 'Diagnostic failed: '
            + type(error).__name__,
            flush=True
        )

        raise SystemExit(1)
