import os
import unittest
from unittest.mock import MagicMock, Mock, patch

import strato_release_preflight as check


class ReleasePreflightTest(unittest.TestCase):
    def test_runs_both_checks_even_when_first_fails_and_keeps_details_private(self):
        for failures in ((False, False), (True, False), (False, True), (True, True)):
            with self.subTest(failures=failures):
                https, sftp, emit = Mock(), Mock(), Mock()
                checkers = (https, sftp)
                for fails, probe in zip(failures, checkers):
                    if fails:
                        probe.side_effect = ConnectionRefusedError(111, 'private connection data')
                self.assertEqual(check.run(https, sftp, emit), int(any(failures)))
                https.assert_called_once_with()
                sftp.assert_called_once_with()
                output = str(emit.call_args_list)
                self.assertIn('HTTPS (443)', output)
                self.assertIn('SFTP (22)', output)
                self.assertNotIn('private connection data', output)
                self.assertEqual('Abbruch vor dem Build' in output, any(failures))

    def test_https_uses_existing_production_origin_and_checks(self):
        with patch.object(check, 'origin_ips', return_value=['192.0.2.1']), patch.object(check, 'check_live') as live:
            check.check_https()
        live.assert_called_once_with(['192.0.2.1'])

    def test_sftp_only_checks_metadata_of_the_approved_target(self):
        client = MagicMock()
        with patch.dict(os.environ, {'STRATO_SFTP_ROOT': '/immocheck-web/'}):
            with patch.object(check, 'connection') as connect, patch.object(check, 'inspect_target') as inspect:
                connect.return_value.__enter__.return_value = client
                check.check_sftp()
                inspect.assert_called_once_with(client, '/immocheck-web')
                connect.return_value.__exit__.assert_called_once()
        self.assertEqual(client.mock_calls, [])


if __name__ == '__main__':
    unittest.main()
