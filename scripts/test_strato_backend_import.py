import unittest
from unittest.mock import patch
from strato_backend_import import APP, START, HEALTH, CAPABLE, SETTINGS_CAPABLE, VIS_START, VIS_END, import_block, patch_application, cache_refresher, patch_settlement_mail, SEND, AFTER_SEND, OLD_BODY, NEW_BODY, SEND_HEALTH, FULL_HEALTH, FULL_BODY, PRE_FEEDBACK_FULL_BODY, PRE_PERSONAL_BACKUP_FULL_BODY
from strato_sftp_check import CheckError
from test_strato_stage import MemorySFTP, ROOT


class BackendImportTests(unittest.TestCase):
    def setUp(self):
        self.full = APP.read_text(encoding='utf-8')
        # Exercise the historical narrow upgrade against its known predecessor.
        self.assertIn(FULL_HEALTH, self.full)
        self.assertIn(FULL_BODY, self.full)
        self.tested = self.full.replace(FULL_HEALTH, SETTINGS_CAPABLE).replace(FULL_BODY, NEW_BODY)
        self.old = self.tested.replace(import_block(self.tested), '').replace(SETTINGS_CAPABLE, HEALTH)
        begin = self.old.index(VIS_START)
        end = self.old.index(VIS_END, begin)
        self.old = self.old[:begin] + self.old[end:]
        self.old = self.old.replace(",'navigationVisibility','seoIndexing'", '')
        self.old = self.old.replace(",'seoIndexing'] as $key", "] as $key")

    def test_only_import_route_and_health_capability_are_added(self):
        patched = patch_application(self.old, self.tested)
        self.assertEqual(patched, self.tested)
        self.assertEqual(patch_application(patched, self.tested), patched)

    def test_settings_are_added_without_replacing_unrelated_backend_code(self):
        installed = self.old.replace("function nic_clean_settings", "// retained server comment\nfunction nic_clean_settings", 1)
        patched = patch_application(installed, self.tested)
        self.assertIn("// retained server comment", patched)
        self.assertIn("settingsVisibilityVersion", patched)
        self.assertEqual(patch_application(patched, self.tested), patched)

    def test_unknown_menu_validation_refuses_write(self):
        unsafe = self.tested.replace("    $headerKeys = ['budget','own','rent','flip','finance','settlement','settlementApp'];",
                                      "    $headerKeys = ['budget'];")
        with self.assertRaises(CheckError):
            patch_application(unsafe, self.tested)

    def test_drifted_security_or_existing_route_is_never_replaced(self):
        for source in [self.old.replace("$u['role'] !== 'admin'", "$u['role'] !== 'user'"),
                       self.tested.replace('count($rows)>2000', 'count($rows)>5000')]:
            with self.subTest(source=source[:30]), self.assertRaises(CheckError):
                patch_application(source, self.tested)

    def test_settlement_mail_patch_preserves_the_rest_of_the_api(self):
        old = self.tested[:self.tested.index(SEND)] + self.tested[self.tested.index(AFTER_SEND):]
        old = old.replace(NEW_BODY, OLD_BODY)
        expected = self.tested.replace(SETTINGS_CAPABLE, SEND_HEALTH)
        self.assertEqual(patch_settlement_mail(old, self.tested), expected)
        self.assertEqual(patch_settlement_mail(expected, self.tested), expected)
        with self.assertRaises(CheckError):
            patch_settlement_mail(old.replace('4000001', '4000002'), self.tested)

    def test_full_backend_remains_unchanged_by_legacy_updaters(self):
        self.assertEqual(patch_application(self.full, self.full), self.full)
        self.assertEqual(patch_settlement_mail(self.full, self.full), self.full)
        self.assertRaises(CheckError, patch_settlement_mail, self.full.replace('24000000', '24000001'), self.full)
        self.assertRaises(CheckError, patch_settlement_mail, self.full.replace('7000000', '7000001', 1), self.full)
        for earlier in (PRE_PERSONAL_BACKUP_FULL_BODY, PRE_FEEDBACK_FULL_BODY):
            previous=self.full.replace(FULL_BODY, earlier)
            self.assertEqual(patch_settlement_mail(previous, previous), previous)
        self.assertRaises(CheckError, patch_settlement_mail,
                          self.full.replace("'account-backup'],true) ? 38000000", "'account-backup'],true) ? 38000001"), self.full)
        self.assertRaises(CheckError, patch_settlement_mail,
                          self.full.replace("'system-backup','account-backup'", "'system-backup','user-data'"), self.full)

    def test_cache_refresh_is_secret_protected_narrow_and_removed_after_use(self):
        sftp = MemorySFTP()
        sftp.chmod = lambda *args: None
        def request(host, ip, path, method, preview_token=None):
            return (403, {}, b'{}', {}) if preview_token is None else (200, {}, b'{"ok":true,"invalidated":true}', {})
        with patch('strato_backend_import.secrets.token_hex', side_effect=['a'*64, 'b'*16]), patch('strato_backend_import.origin_request', side_effect=request):
            with cache_refresher(sftp, ROOT, '123-1', ['1.1.1.1']) as refresh:
                files = [name for name in sftp.files if 'nic-import-refresh-' in name]
                self.assertEqual(len(files), 1)
                code = sftp.files[files[0]].decode()
                self.assertNotIn('a'*64, code)
                self.assertIn('hash_equals', code)
                self.assertIn('time() >', code)
                self.assertIn("'/immocheck-private/app.php'", code)
                self.assertNotIn('opcache_reset', code)
                refresh()
            self.assertNotIn(files[0], sftp.files)


if __name__ == '__main__':
    unittest.main()
