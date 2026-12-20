"""Read-only network gate for the production runner, before the site build."""

import os

from strato_activate import origin_ips
from strato_publish import connection
from strato_release_publish import check_live
from strato_sftp_check import inspect_target, validate_root


def check_https():
    check_live(origin_ips())


def check_sftp():
    root = validate_root(os.environ.get('STRATO_SFTP_ROOT', '/immocheck-web').rstrip('/'))
    with connection() as sftp:
        inspect_target(sftp, root)


def run(https_check=check_https, sftp_check=check_sftp, emit=print):
    failure = False
    for label, probe in [('HTTPS (443)', https_check), ('SFTP (22)', sftp_check)]:
        try:
            probe()
        except Exception as error:
            failure = True
            # Exceptions can include the configured SFTP host or credentials.
            # Report only a category and a numeric OS error, not the payload.
            errno = getattr(error, 'errno', None)
            category = type(error).__name__
            if isinstance(errno, int):
                category += f', errno {errno}'
            emit(f'{label}: fehlgeschlagen ({category}).')
        else:
            emit(f'{label}: erreichbar und geprueft.')
    if failure:
        emit('Abbruch vor dem Build. Kein Upload und keine Umschaltung.')
    return int(failure)


if __name__ == '__main__':
    raise SystemExit(run())
