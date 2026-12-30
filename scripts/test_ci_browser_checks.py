"""Regression guards for the required parallel release checks."""
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

from ci_browser_checks import GROUPS, main, matrix

ROOT = Path(__file__).resolve().parents[1]


class BrowserCheckTests(unittest.TestCase):
    def test_matrix_has_every_nonempty_suite_once(self):
        rows = matrix()["include"]
        self.assertEqual(len(rows), len(GROUPS))
        self.assertEqual({row["suite"] for row in rows}, set(GROUPS))
        self.assertEqual({row["stage"] for row in rows}, {"intermediate", "final", "preview"})
        commands = []
        for row in rows:
            group = GROUPS[row["suite"]]
            self.assertEqual(row["stage"], group["stage"])
            self.assertTrue(group["commands"])
            commands += group["commands"]
        self.assertEqual(len(commands), len(set(commands)))

    def test_a_failed_test_fails_its_required_suite(self):
        suite = "settlement-core"
        with patch("sys.argv", ["ci_browser_checks.py", suite]), patch(
            "ci_browser_checks.subprocess.run", side_effect=subprocess.CalledProcessError(1, "test")
        ) as run:
            with self.assertRaises(subprocess.CalledProcessError):
                main()
            run.assert_called_once_with(GROUPS[suite]["commands"][0], shell=True, executable="/bin/bash", check=True)

    def test_intermediate_and_final_browser_jobs_install_shared_pdf_runtime(self):
        workflow = (ROOT / ".github/workflows/pages.yml").read_text()
        action = (ROOT / ".github/actions/build-site/action.yml").read_text()
        self.assertIn("bash scripts/install_ci_pdf_dependencies.sh", action)
        self.assertIn("if: matrix.stage == 'intermediate' || matrix.stage == 'final'\n        run: bash scripts/install_ci_pdf_dependencies.sh", workflow)
        self.assertIn("jspdf@2.5.1 linkedom@0.18.12", (ROOT / "scripts/install_ci_pdf_dependencies.sh").read_text())

    def test_release_depends_on_all_gates_and_only_verified_artifacts(self):
        workflow = (ROOT / ".github/workflows/pages.yml").read_text()
        prepare = workflow.split("  prepare:\n", 1)[1].split("  browser-checks:\n", 1)[0]
        browser = workflow.split("  browser-checks:\n", 1)[1].split("  server-checks:\n", 1)[0]
        publish = workflow.split("  publish:\n", 1)[1].split("  deploy:\n", 1)[0]
        self.assertIn("fromJSON(needs.prepare.outputs.matrix)", browser)
        self.assertIn("sha256sum --check --strict", browser)
        self.assertIn("needs: [prepare, browser-checks, server-checks, mariadb-integration]", publish)
        self.assertNotIn("always()", publish)
        self.assertNotIn("continue-on-error", browser)
        self.assertNotIn("strato_release_bundle.py pack", prepare)
        self.assertIn("strato_release_bundle.py pack", publish)
        self.assertLess(publish.index("strato_release_bundle.py pack"), publish.index("Overlay verified public content"))
        self.assertLess(publish.index("strato_release_bundle.py pack"), publish.index("Refresh public snapshot"))
        self.assertLess(publish.index("Refresh public snapshot"), publish.index("Overlay verified public content"))
        self.assertLess(publish.index("Overlay verified public content"), publish.index("node scripts/verify_synced_preview.cjs"))
        self.assertLess(publish.index("node scripts/verify_synced_preview.cjs"), publish.index("Upload Pages artifact"))
        self.assertIn("Live content unavailable; use last validated public snapshot", publish)
        self.assertIn("needs: [publish]", workflow.split("  deploy:\n", 1)[1])

    def test_preview_sync_runs_after_successful_live_release(self):
        workflow = (ROOT / ".github/workflows/preview-content-sync.yml").read_text()
        self.assertIn("cron: '17 * * * *'", workflow)
        self.assertIn("workflows: ['STRATO automatisch veroeffentlichen']", workflow)
        self.assertIn("types: [completed]", workflow)
        self.assertIn("github.event.workflow_run.conclusion == 'success'", workflow)
        self.assertIn("python scripts/sync_preview_content.py", workflow)
        self.assertIn("python scripts/strato_release_bundle.py unpack", workflow)
        self.assertIn("node scripts/verify_synced_preview.cjs", workflow)
        self.assertNotIn("strato_release_publish.py", workflow)

if __name__ == "__main__":
    unittest.main()
