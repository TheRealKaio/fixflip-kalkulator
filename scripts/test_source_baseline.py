"""Regression tests for the directly maintained calculator baseline."""
from pathlib import Path
import tempfile
import unittest

from build_source_baseline import ASSETS, LOGO_HTML, LOGO_JS, ROOT, build, render_source
from release_contract import detect_release, normalize, verify


class SourceBaselineTest(unittest.TestCase):
    def test_build_uses_current_shared_assets_and_single_release(self):
        with tempfile.TemporaryDirectory() as directory:
            site = Path(directory)
            version, plain, display = detect_release(ROOT)
            build(site)
            rendered = (site / "index.html").read_text(encoding="utf-8")
            self.assertEqual(rendered, render_source())
            self.assertNotRegex(rendered, r'(?i)<meta[^>]+name="viewport"[^>]+(?:user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*1(?:[";, ]|$))')
            self.assertNotIn(LOGO_HTML, rendered)
            self.assertNotIn(LOGO_JS, rendered)
            self.assertIn('id="budgetFinanceTransfer"', rendered)
            self.assertIn('id="nic-wordpress-bridge"', rendered)
            self.assertIn('id="unified-rental-info-sheet-v8309"', rendered)
            self.assertIn('id="nic-header-variants"', rendered)
            self.assertEqual(rendered.count('<svg class="brand-logo"'), 2)
            for name in ASSETS:
                self.assertEqual((site / name).read_bytes(), (ROOT / "assets" / name).read_bytes(), name)
            self.assertEqual((site / "neustart-immocheck-logo.svg").read_bytes(),
                             (ROOT / "neustart-immocheck-logo.svg").read_bytes())
            self.assertEqual((site / "content-gate.php").read_bytes(),
                             (ROOT / "server/webspace/immocheck-web/content-gate.php").read_bytes())
            normalize(site, ROOT)
            verify(site, ROOT)
            self.assertEqual((site / ".release-version").read_text(), display)
            self.assertIn(f'data-nic-release="{plain}"', (site / "index.html").read_text())
            self.assertIn(f'<span id="adminVersion">{display}</span>', (site / "admin.html").read_text())
            self.assertEqual(version, int(plain.split(".")[1]))

    def test_complete_source_is_direct_and_old_chain_not_called(self):
        action = (ROOT / ".github/actions/build-site/action.yml").read_text()
        self.assertIn("python scripts/build_source_baseline.py _site", action)
        self.assertIn("python scripts/release_contract.py normalize _site", action)
        self.assertNotIn("apply_legacy_build.py", action)
        self.assertNotIn("index.html.gz.b64", action)
        source = (ROOT / "source/index.html").read_text(encoding="utf-8")
        self.assertEqual(source.count(LOGO_HTML), 1)
        self.assertEqual(source.count(LOGO_JS), 1)

    def test_release_must_be_explicit_valid_metadata(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "source").mkdir()
            (root / "source/release-version.txt").write_text("8.999\n")
            self.assertEqual(detect_release(root), (999, "8.999", "V8.999"))
            (root / "source/release-version.txt").write_text("9.000\n")
            self.assertEqual(detect_release(root), (0, "9.000", "V9.000"))
            (root / "source/release-version.txt").write_text("invalid\n")
            with self.assertRaises(SystemExit):
                detect_release(root)


if __name__ == "__main__":
    unittest.main()
