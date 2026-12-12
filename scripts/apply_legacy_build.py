"""Ordered compatibility transformations; preserve original subprocess semantics.

Historical steps are explicit, not discovered by glob or reordered by version.
Do not delete transformations until an equivalent source baseline has been
built and compared. Run from repository root as in the original build.
"""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
GROUPS = json.loads((ROOT / "scripts" / "legacy_build_steps.json").read_text(encoding="utf-8"))

def main():
    if len(sys.argv) != 2 or sys.argv[1] not in GROUPS:
        raise SystemExit("Usage: apply_legacy_build.py " + "|".join(GROUPS))
    for command in GROUPS[sys.argv[1]]:
        script = ROOT / command[0]
        if not script.is_file():
            raise SystemExit("Missing legacy dependency: " + command[0])
        print("Legacy build:", " ".join(command), flush=True)
        subprocess.run([sys.executable, *command], cwd=ROOT, check=True)

if __name__ == "__main__":
    main()
