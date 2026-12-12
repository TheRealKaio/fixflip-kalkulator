import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]

class LegacyBuildTest(unittest.TestCase):
    def test_exact_original_command_order(self):
        old = subprocess.check_output(["git", "show", "7ed77c21a3da5ec0822de4640e4674d990ab3c62:.github/actions/build-site/action.yml"], cwd=ROOT, text=True)
        new = (ROOT / ".github/actions/build-site/action.yml").read_text()
        groups = json.loads((ROOT / "scripts/legacy_build_steps.json").read_text())
        def commands(source):
            return [line.strip().split()[1:] for line in source.splitlines() if line.strip().startswith("python scripts/patch")]
        expanded = []
        for line in new.splitlines():
            line = line.strip()
            if line.startswith("python scripts/apply_legacy_build.py "):
                expanded.extend(groups[line.split()[-1]])
            elif line.startswith("python scripts/patch"):
                expanded.append(line.split()[1:])
        self.assertEqual(commands(old), expanded)
        for group in groups.values():
            for cmd in group:
                self.assertTrue((ROOT / cmd[0]).is_file(), cmd[0])

if __name__ == "__main__":
    unittest.main()
