"""Atomic publication: interrupted preview/switch never replaces live page files."""
import hashlib
import json
import os
import re
from contextlib import nullcontext
from pathlib import Path
import unittest
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlsplit

import test_strato_publish as fixtures
from test_strato_publish import NEW
from test_strato_stage import MemorySFTP, ROOT, RELEASE, STORE
from strato_stage import collect_files, stage
from strato_activate import managed_header, switch, load_release
from strato_release_publish import main as publish_main, publish, check_source, known_release, release_rules, release_assets, check_raw_text, keep_sftp_alive, restore_interrupted_preview, router_name, router_bytes, old_asset_routes, ROOT_RULES_LIMIT, read_root_rules, check_root_rules_size
from strato_sftp_check import CheckError


class AtomicTests(unittest.TestCase):
    setUp = fixtures.PublishTests.setUp
    change = fixtures.PublishTests.change
    assert_private_unchanged = fixtures.PublishTests.assert_private_unchanged
    def atomic(self, fail=None, maintenance=False):
        def request(host, ip, path='/', method='HEAD', preview_token=None):
            cert = {'notAfter': '2027'}
            if path == '/api/index.php?r=maintenance-status':
                return 200, {}, json.dumps({'maintenance': maintenance}).encode(), cert
            if path == '/api/index.php?r=health':
                if maintenance:
                    return 503, {}, b'{"maintenance":true}', cert
                return 200, {}, b'{"ok":true,"ready":true}', cert
            if path.startswith('/.nic-releases/'):
                return 403, {}, b'', cert
            if path == '/nic-unknown-page-test/':
                return 404, {}, b'', cert
            active = managed_header(self.sftp.files[ROOT + '/.htaccess'])[0]
            is_preview = path.startswith('/nic-release-')
            if is_preview and preview_token is None:
                return 404, {}, b'', cert
            selected = NEW if is_preview else active
            manifest = json.loads(self.sftp.files[STORE + '/' + selected + '/.ready.json'])
            if fail == 'preview' and is_preview:
                return 503, {}, b'', cert
            if fail == 'live' and active == NEW and not is_preview:
                return 503, {}, b'', cert
            if is_preview:
                name = parse_qs(urlsplit(path).query)['path'][0]
            else:
                name = 'index.html' if path == '/' else path.strip('/') + '/index.html' if path.endswith('/') else path.lstrip('/')
            data = self.sftp.files[STORE + '/' + selected + '/' + name]
            headers = {'x-nic-release': selected, 'x-nic-source-sha256': manifest['files'][name]['sha256'], 'x-nic-filtered': '1'}
            body = b'<html data-calculator="home">filtered output</html>' if name.endswith('.html') else data
            if maintenance and name.endswith('.html'):
                headers.update({'retry-after': '30', 'x-nic-maintenance': '1'})
                return 503, headers, b'<html><title>Wartungsarbeiten</title><button onclick="location.reload()">Verf</button></html>', cert
            return 200, headers, body, cert
        return publish(self.sftp, ROOT, collect_files(self.site), NEW, '456-1', ['1.1.1.1'], request=request)

    def test_whole_release_switch_leaves_every_public_page_byte_unchanged(self):
        self.change()
        self.atomic()
        for name in collect_files(self.site):
            if ROOT + '/' + name in self.original:
                self.assertEqual(self.sftp.files[ROOT + '/' + name], self.original[ROOT + '/' + name])
        root_swaps = [destination for _, destination in self.sftp.renames if destination == ROOT + '/.htaccess']
        # Fixture preparation + additive preview rules + one active release switch.
        self.assertEqual(len(root_swaps), 3)
        self.assertEqual(known_release(self.sftp, ROOT, self.sftp.files[ROOT + '/.htaccess'])['release'], NEW)
        self.assert_private_unchanged()

    def test_publish_during_confirmed_maintenance(self):
        self.change()
        self.atomic(maintenance=True)
        self.assertEqual(known_release(self.sftp, ROOT, self.sftp.files[ROOT + '/.htaccess'])['release'], NEW)
        self.assert_private_unchanged()

    def test_failed_preview_and_failed_live_both_restore_original_rules(self):
        for phase in ['preview', 'live']:
            with self.subTest(phase=phase):
                self.setUp()
                self.change()
                with self.assertRaisesRegex(CheckError, 'per HTTP wieder bestaetigt'):
                    self.atomic(fail=phase)
                self.assertEqual(self.sftp.files[ROOT + '/.htaccess'], self.original[ROOT + '/.htaccess'])
                self.assertEqual(self.sftp.files[ROOT + '/index.html'], self.original[ROOT + '/index.html'])
                self.assert_private_unchanged()

    def test_atomic_rollback_uses_previous_release_version_without_new_allocation(self):
        # Stage a previous release with its own immutable browser/Admin versions.
        fixtures.fixtures.StagingTests.setUp(self)
        def stamp(version):
            (self.site / "index.html").write_text(f'<html data-nic-release="{version}">site</html>')
            (self.site / "admin.html").write_text(f'<html><span id="adminVersion">V{version}</span></html>')
            (self.site / "service-worker.js").write_text(f'const CACHE = "neustart-immocheck-v{version}";')
        stamp("8.410")
        self.sftp = MemorySFTP()
        self.sftp.files[ROOT + "/.htaccess"] = Path("server/webspace/immocheck-web/.htaccess").read_bytes()
        stage(self.sftp, ROOT, RELEASE, collect_files(self.site))
        switch(self.sftp, ROOT, "prepare", RELEASE, "321-1", [], http_verify=Mock())
        self.original = dict(self.sftp.files)
        stamp("8.411")
        self.atomic()
        active = managed_header(self.sftp.files[ROOT + "/.htaccess"])[0]
        self.assertEqual(active, NEW)
        self.assertIn(b"V8.411", self.sftp.files[STORE + "/" + active + "/admin.html"])
        # Exercise the actual rollback entry point without SFTP or HTTP network access.
        env = {"STRATO_OPERATION_ID": "789-1", "STRATO_SFTP_ROOT": ROOT, "STRATO_MODE": "rollback"}
        with patch.dict(os.environ, env, clear=True), \
                patch("strato_release_publish.connection", return_value=nullcontext(self.sftp)), \
                patch("strato_release_publish.origin_ips", return_value=["1.1.1.1"]), \
                patch("strato_release_publish.check_live") as check:
            self.assertEqual(publish_main(), 0)
            check.assert_called_once()
        active = managed_header(self.sftp.files[ROOT + "/.htaccess"])[0]
        self.assertEqual(active, RELEASE)
        for file in ("index.html", "admin.html", "service-worker.js"):
            self.assertEqual(self.sftp.files[STORE + "/" + active + "/" + file],
                             self.original[STORE + "/" + active + "/" + file])
        self.assertIn(b"V8.410", self.sftp.files[STORE + "/" + active + "/admin.html"])
        self.assertIn(b"neustart-immocheck-v8.410", self.sftp.files[STORE + "/" + active + "/service-worker.js"])
        self.assertIn(b"V8.411", self.sftp.files[STORE + "/" + NEW + "/admin.html"])
        self.assert_private_unchanged()

    def test_sftp_channel_is_exercised_during_long_http_checks(self):
        sftp, request = Mock(), Mock(return_value='response')
        clock = Mock(side_effect=[0, 10, 35, 50, 70])
        checked = keep_sftp_alive(sftp, ROOT + '/.htaccess', request, clock)
        for _ in range(4):
            self.assertEqual(checked('host', 'ip', '/', method='GET'), 'response')
        self.assertEqual(sftp.lstat.call_count, 2)
        self.assertEqual(request.call_count, 4)

    def test_exact_interrupted_preview_recovers_its_verified_backup(self):
        self.change()
        self.atomic()
        live = ROOT + '/.htaccess'
        original = self.sftp.files[live]
        interrupted = 'c' * 40 + '-789-1'
        allow = ('RewriteRule ^' + re.escape(router_name(interrupted)) + '$ - [L]\n').encode()
        preview = original.replace(b'RewriteRule ^ - [R=404,END]\n', allow + b'RewriteRule ^ - [R=404,END]\n')
        self.sftp.files[STORE + '/.backups/789-1.htaccess'] = original
        self.sftp.files[live] = preview
        with patch('strato_release_publish.check_live') as check:
            restored = restore_interrupted_preview(self.sftp, ROOT, preview, '987-1', ['ip'], Mock())
        self.assertEqual(restored, original)
        self.assertEqual(self.sftp.files[live], original)
        self.assertEqual(self.sftp.files[STORE + '/.backups/987-19.htaccess'], preview)
        self.assertEqual(check.call_count, 2)
        self.assert_private_unchanged()
        # An unrelated edit must never be silently removed by recovery.
        changed = preview.replace(b'Options -Indexes', b'Options +Indexes')
        self.sftp.files[live] = changed
        with self.assertRaisesRegex(CheckError, 'nicht exakt'):
            restore_interrupted_preview(self.sftp, ROOT, changed, '988-1', [], Mock())
        self.assertEqual(self.sftp.files[live], changed)

    def test_filtered_html_uses_verified_source_and_successful_filter_marker(self):
        manifest = {'release': NEW, 'files': {'index.html': {'sha256': 'a' * 64}}}
        headers = {'x-nic-release': NEW, 'x-nic-source-sha256': 'a' * 64, 'x-nic-filtered': '1'}
        check_source(headers, b'<html>deliberately filtered output</html>', manifest, 'index.html')
        for key in headers:
            invalid = dict(headers, **{key: 'wrong'})
            with self.subTest(key=key), self.assertRaises(CheckError):
                check_source(invalid, b'<html>filtered</html>', manifest, 'index.html')

    def test_retired_workbook_urls_redirect_to_manifest_backed_canonical_names(self):
        old = 'import-samples/ImmoCheck_Einzelabrechnung_Importvorlage.xlsx'
        canonical = 'import-samples/Neustart-ImmoCheck_Importvorlage-WEG-Einzelabrechnung.xlsx'
        rules = release_rules({'release': NEW, 'files': {canonical: {}}}, '456-1', 'a' * 64).decode()
        expected = 'RewriteRule ^' + re.escape(old) + '$ /' + canonical + ' [R=301,L]'
        self.assertIn(expected, rules)
        self.assertIn(router_name(NEW) + '?path=' + canonical, rules)
        rules = release_rules({'release': NEW, 'files': {}}, '456-1', 'a' * 64).decode()
        self.assertNotIn(expected, rules)

    def test_future_release_recognizes_retained_fingerprinted_assets(self):
        manifest = {'release': NEW, 'files': {}}
        name = 'app.0123456789abcdef.js'
        rules = release_rules(manifest, '456-1', 'a' * 64, [name])
        self.assertEqual(release_assets(rules), [name])
        for invalid in ['index.html', 'api/index.php', 'app.js']:
            with self.subTest(name=invalid), self.assertRaises(CheckError):
                release_assets(('# NIC-RETAIN-ASSET: ' + invalid + '\n').encode())

    def test_large_existing_root_rules_publish_and_rollback_preserve_cached_assets(self):
        manifest = load_release(self.sftp, ROOT, RELEASE)
        router = router_bytes(RELEASE, 'a' * 64)
        self.sftp.files[ROOT + '/' + router_name(RELEASE)] = router
        old_routes = {f'cached-{i}.{i:016x}.js': router_name(RELEASE) for i in range(1400)}
        original = release_rules(manifest, '321-1', hashlib.sha256(router).hexdigest(),
                                 previous_assets=old_routes)
        self.assertGreater(len(original), 200000)
        self.sftp.files[ROOT + '/.htaccess'] = original
        self.original = dict(self.sftp.files)
        self.change()
        with patch('strato_stage.supports_server_copy', return_value=False):
            self.atomic()
        active = read_root_rules(self.sftp, ROOT + '/.htaccess')
        self.assertEqual(known_release(self.sftp, ROOT, active)['release'], NEW)
        self.assertEqual(old_asset_routes(active), old_routes)
        self.assertEqual(self.sftp.files[STORE + '/.backups/456-1.htaccess'], original)
        env = {'STRATO_OPERATION_ID': '789-1', 'STRATO_SFTP_ROOT': ROOT, 'STRATO_MODE': 'rollback'}
        with patch.dict(os.environ, env, clear=True), \
                patch('strato_release_publish.connection', return_value=nullcontext(self.sftp)), \
                patch('strato_release_publish.origin_ips', return_value=['1.1.1.1']), \
                patch('strato_release_publish.check_live'):
            self.assertEqual(publish_main(), 0)
        self.assertEqual(read_root_rules(self.sftp, ROOT + '/.htaccess'), original)
        self.assert_private_unchanged()

    def test_root_rules_limit_remains_bounded(self):
        payload = b'x' * (ROOT_RULES_LIMIT + 1)
        self.sftp.files[ROOT + '/.htaccess'] = payload
        with self.assertRaisesRegex(CheckError, 'unerwartet gross'):
            read_root_rules(self.sftp, ROOT + '/.htaccess')
        with self.assertRaisesRegex(CheckError, 'keine Aktivierung'):
            check_root_rules_size(b'x', payload)
        self.assertEqual(self.sftp.files[ROOT + '/.htaccess'], payload)

    def test_html_filter_must_preserve_raw_scripts_and_styles_exactly(self):
        visible = '<script>const text="🟡 prüfen · – &uuml;";</script><style>.x:after{content:"ü"}</style>'
        removed = '<script>const disabled="secret";</script>'
        check_raw_text(visible + removed, visible)
        nav = ('<style id="nic-server-menu-visibility">'
               '[data-nic-nav-obsolete="true"]{display:none!important}'
               '@media(max-width:700px){[data-nic-nav-context="home"]'
               '[data-nic-nav-key="budget"]{display:none!important}}</style>')
        check_raw_text('<head>' + visible + '</head>', '<head>' + visible + nav + '</head>')
        with self.assertRaises(CheckError):
            check_raw_text('<head>' + visible + '</head>',
                           '<head>' + visible + nav.replace('display:none', 'display:block') + '</head>')
        with self.assertRaises(CheckError):
            check_raw_text('<head>' + visible + '</head>', '<head>' + visible + nav + nav + '</head>')

        for output in [visible.replace('ü', '&uuml;'), visible.replace('🟡', '&#128993;'),
                       visible.replace('–', '&ndash;'), visible.replace('&uuml;', 'ü')]:
            with self.subTest(output=output), self.assertRaises(CheckError):
                check_raw_text(visible, output)


if __name__ == '__main__':
    unittest.main()
