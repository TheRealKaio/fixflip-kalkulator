"""Release numbering tests using actual git commits and generated frontend files."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from build_source_baseline import build, ROOT
from release_contract import CALCULATOR_ROUTES, normalize, verify, verify_final
from release_version import VERSION_PATH, VersionError, guard, next_version, parse_version, prepare


class ReleaseVersionTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.repo = Path(self.temp.name)
        self.git("init", "--quiet", "-b", "main")
        self.git("config", "user.name", "Release Number Fixture")
        self.git("config", "user.email", "release-fixture@example.invalid")

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.repo), *args], text=True, stderr=subprocess.PIPE).strip()

    def commit(self, version=None, *, remove=False):
        path = self.repo / VERSION_PATH
        if remove:
            path.unlink()
        elif version is not None:
            path.parent.mkdir(exist_ok=True)
            path.write_text(version + "\n")
        other = self.repo / "fixture.txt"
        other.write_text(str(int(other.read_text()) + 1) if other.exists() else "0")
        self.git("add", "--all")
        self.git("commit", "--quiet", "-m", "Release fixture")
        return self.git("rev-parse", "HEAD")

    def remote_main(self, commit):
        self.git("update-ref", "refs/remotes/origin/main", commit)

    def cli(self, *args):
        return subprocess.run(
            ["python", str(ROOT / "scripts/release_version.py"), "--repo", str(self.repo), *args],
            text=True, capture_output=True
        )

    def test_parser_and_rollover(self):
        self.assertEqual(next_version("8.410"), "8.411")
        self.assertEqual(next_version("8.999"), "9.000")
        self.assertEqual(next_version("9.999"), "10.000")
        self.assertEqual(parse_version("9.000\n"), "9.000")
        for value in ["8.41", "V8.410", "08.410", "8.1000", " 8.410", "8.410\n\n", "8.٤١٠", "8.410 "]:
            with self.subTest(value=value), self.assertRaises(VersionError):
                parse_version(value)

    def test_prepare_idempotent_actual_git_and_cli(self):
        base = self.commit("8.410")
        self.remote_main(base)
        self.git("switch", "--quiet", "-c", "develop")
        before = self.commit("8.410")
        first = self.cli("prepare", "--main-base", base)
        self.assertEqual(first.returncode, 0, first.stderr)
        self.assertIn("V8.411", first.stdout)
        self.assertEqual(self.git("rev-parse", "HEAD"), before)
        self.assertEqual(self.git("status", "--porcelain"), "M " + VERSION_PATH)
        path = self.repo / VERSION_PATH
        original = path.stat().st_mtime_ns
        second = self.cli("prepare", "--main-base", base)
        self.assertEqual(second.returncode, 0, second.stderr)
        self.assertIn("bereits reserviert", second.stdout)
        self.assertEqual(path.stat().st_mtime_ns, original)
        self.assertEqual(path.read_text(), "8.411\n")
        # A correction on the candidate keeps its already reserved number.
        self.commit("8.411")
        self.assertEqual(prepare(self.repo, base), ("8.411", False))

    def test_prepare_rejects_stale_invalid_or_changed_main_ref(self):
        base = self.commit("8.410")
        self.remote_main(base)
        self.git("switch", "--quiet", "-c", "develop")
        for version in ["8.409", "bad"]:
            self.commit(version)
            with self.subTest(version=version), self.assertRaises(VersionError):
                prepare(self.repo, base)
        self.commit("8.410")
        self.remote_main(self.git("rev-parse", "HEAD"))
        with self.assertRaisesRegex(VersionError, "main-Stand"):
            prepare(self.repo, base)
        with self.assertRaises(VersionError):
            prepare(self.repo, base[:8])
        with self.assertRaises(VersionError):
            prepare(self.repo, base, "refs/heads/develop")

    def test_guard_normal_publish_and_retry_same_sha_rollover(self):
        old = self.commit("8.999")
        candidate = self.commit("9.000")
        self.assertEqual(guard(self.repo, candidate), "9.000")
        before = self.git("rev-parse", "HEAD")
        for _ in range(2):
            checked = self.cli("guard", "--candidate", candidate)
            self.assertEqual(checked.returncode, 0, checked.stderr)
            self.assertIn("V9.000", checked.stdout)
        self.assertEqual(self.git("rev-parse", "HEAD"), before)
        self.assertEqual(self.git("status", "--porcelain"), "")
        self.assertEqual((self.repo / VERSION_PATH).read_text(), "9.000\n")
        self.assertEqual(guard(self.repo, old), "8.999")
        self.assertIsNone(guard(self.repo, "not-a-commit", "rollback"))
        rollback = self.cli("guard", "--candidate", "not-a-commit", "--action", "rollback")
        self.assertEqual(rollback.returncode, 0, rollback.stderr)

    def test_guard_rejects_stale_unbumped_and_invalid(self):
        base = self.commit("8.410")
        for invalid in ["8.410", "8.409", "malformed"]:
            self.git("reset", "--hard", base)
            candidate = self.commit(invalid)
            with self.subTest(version=invalid), self.assertRaises(VersionError):
                guard(self.repo, candidate)

    def test_consolidated_develop_version_retained_then_merge_with_exact_tree(self):
        main = self.commit("8.449")
        self.remote_main(main)
        self.git("switch", "--quiet", "-c", "develop")
        self.commit("8.450")
        candidate = self.commit("8.470")
        self.assertEqual(prepare(self.repo, main), ("8.470", False))
        self.assertEqual(self.git("status", "--porcelain"), "")
        tree = self.git("rev-parse", candidate + "^{tree}")
        self.git("switch", "--quiet", "main")
        self.git("merge", "--no-ff", "--quiet", "develop", "-m", "Approved consolidated preview")
        merged = self.git("rev-parse", "HEAD")
        self.assertEqual(self.git("rev-parse", "HEAD^1"), main)
        self.assertEqual(self.git("rev-parse", "HEAD^{tree}"), tree)
        self.assertEqual(guard(self.repo, merged), "8.470")
        self.assertEqual(guard(self.repo, merged), "8.470")

    def test_numeric_version_order_across_major_digit_boundary(self):
        base = self.commit("9.997")
        self.remote_main(base)
        self.git("switch", "--quiet", "-c", "develop")
        candidate = self.commit("10.002")
        self.assertEqual(prepare(self.repo, base), ("10.002", False))
        self.assertEqual(guard(self.repo, candidate), "10.002")
        older = self.commit("9.999")
        with self.assertRaises(VersionError):
            guard(self.repo, older)
        same = self.commit("9.999")
        with self.assertRaises(VersionError):
            guard(self.repo, same)

    def test_first_canonical_version_after_legacy_and_deleted_marker(self):
        self.commit()
        first = self.commit("8.410")
        self.assertEqual(guard(self.repo, first), "8.410")
        self.commit(remove=True)
        invalid = self.commit("8.411")
        with self.assertRaisesRegex(VersionError, "trotz Versionshistorie"):
            guard(self.repo, invalid)

    def test_main_squash_or_merge_uses_first_parent(self):
        old = self.commit("8.410")
        self.git("switch", "--quiet", "-c", "develop")
        self.commit("8.411")
        self.commit("8.411")
        self.git("switch", "--quiet", "main")
        self.git("merge", "--no-ff", "--quiet", "develop", "-m", "Approved preview")
        merged = self.git("rev-parse", "HEAD")
        self.assertEqual(self.git("rev-parse", "HEAD^1"), old)
        self.assertEqual(guard(self.repo, merged), "8.411")

    def test_existing_workflows_skip_rollback_and_check_immutable_versions(self):
        production = (ROOT / ".github/workflows/strato-production.yml").read_text()
        preview = production.split("- name: Require approved preview with identical source tree", 1)[1]
        preview = preview.split("- name: Install SFTP client for preflight", 1)[0]
        self.assertIn("inputs.action != 'rollback'", preview)
        self.assertIn('test "$tree" = "$(git rev-parse "$GITHUB_SHA^{tree}")"', preview)
        self.assertIn('python scripts/release_version.py guard --candidate "$GITHUB_SHA"', preview)
        self.assertIn("python scripts/release_contract.py verify-package _site", production)
        self.assertNotIn("github.event.head_commit.message", production)
        self.assertIn("STRATO_MODE: ${{ inputs.action }}", production)
        targeted = (ROOT / ".github/workflows/strato-backend-import.yml").read_text()
        self.assertNotIn("  push:", targeted)
        self.assertNotIn("github.event.head_commit.message", targeted)
        self.assertIn("STRATO_BACKEND_IMPORT_MODE: inspect", targeted)
        self.assertNotIn("mode:", targeted.split("permissions:", 1)[0])
        pages = (ROOT / ".github/workflows/pages.yml").read_text()
        self.assertIn("python scripts/release_contract.py verify-final _site", pages)
        self.assertNotIn("release_version.py prepare", pages)
        self.assertNotIn("release_version.py prepare", production)


class FrontendVersionTest(unittest.TestCase):
    def test_rollover_normalizes_all_visible_release_markers_idempotently(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / "repo"
            (root / "source").mkdir(parents=True)
            (root / VERSION_PATH).write_text("9.000\n")
            site = Path(directory) / "site"
            build(site)
            normalize(site, root)
            normalize(site, root)
            verify(site, root)
            index = (site / "index.html").read_text()
            self.assertEqual(index.count('data-nic-release="9.000"'), 1)
            self.assertIn('id="adminVersion">V9.000</span>', (site / "admin.html").read_text())
            self.assertIn("neustart-immocheck-v9.000", (site / "service-worker.js").read_text())

    def test_final_package_checks_html_pdf_sw_versions_and_omitted_build_marker(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / "repo"
            (root / "source").mkdir(parents=True)
            (root / VERSION_PATH).write_text("9.000\n")
            site = Path(directory) / "site"
            build(site)
            normalize(site, root)
            index = (site / "index.html").read_text()
            pdf = '<script type="application/json" id="nic-pdf-defaults">' + json.dumps({"version": "V9.000"}) + '</script>'
            index = index.replace("</head>", pdf + "</head>", 1)
            for route in CALCULATOR_ROUTES:
                path = site / route / "index.html"
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(index)
            verify_final(site, root)
            (site / ".release-version").unlink()
            verify_final(site, root, package=True)
            broken = site / "finanzierungsrechner/index.html"
            broken.write_text(broken.read_text().replace('"version": "V9.000"', '"version": "V8.999"'))
            with self.assertRaises(SystemExit):
                verify_final(site, root, package=True)


if __name__ == "__main__":
    unittest.main()
