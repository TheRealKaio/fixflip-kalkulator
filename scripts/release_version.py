"""Allocate one ImmoCheck version per intended Live release, before preview.

Prepare updates only source/release-version.txt in the candidate worktree;
it never commits, pushes, fetches or starts a deployment. The caller must
first fetch and double-check main, then supply that exact commit and ref.
The publishing workflow checks the immutable commit, not mutable worktree data.
"""
import argparse
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
VERSION_PATH = "source/release-version.txt"
# ASCII digits, three-digit counter, no leading-zero major component.
VERSION_PATTERN = r"[1-9][0-9]*\.[0-9]{3}"
VERSION_RE = re.compile(VERSION_PATTERN)
SHA_RE = re.compile(r"[0-9a-f]{40}")
MAIN_REF_RE = re.compile(r"refs/(?:heads/main|remotes/[^/]+/main)")


class VersionError(ValueError):
    pass


def parse_version(text):
    """Return canonical plain version, with at most one final LF."""
    if not isinstance(text, str) or not re.fullmatch(VERSION_PATTERN + r"\n?", text):
        raise VersionError("Ungueltige Release-Version: erwartet z. B. 8.411.")
    return text.removesuffix("\n")


def version_number(version):
    major, minor = map(int, parse_version(version).split("."))
    return major * 1000 + minor


def next_version(version):
    major, minor = divmod(version_number(version) + 1, 1000)
    return f"{major}.{minor:03d}"


def git(repo, *args):
    try:
        return subprocess.check_output(
            ["git", "-C", str(repo), *args], text=True, stderr=subprocess.PIPE
        )
    except subprocess.CalledProcessError as exc:
        raise VersionError("Git-Referenz nicht eindeutig oder nicht vorhanden: " + " ".join(args)) from exc


def exact_commit(repo, sha):
    if not isinstance(sha, str) or not SHA_RE.fullmatch(sha):
        raise VersionError("Exakter 40-stelliger Commit-SHA erforderlich.")
    if git(repo, "rev-parse", "--verify", sha + "^{commit}").strip() != sha:
        raise VersionError("Commit-SHA verweist nicht direkt auf einen Commit.")
    return sha


def read_version(repo, sha, *, missing_ok=False):
    exact_commit(repo, sha)
    entry = git(repo, "ls-tree", sha, "--", VERSION_PATH).strip()
    if not entry:
        if missing_ok:
            return None
        raise VersionError(f"Release-Versionsdatei fehlt in {sha}.")
    if not entry.startswith(("100644 blob ", "100755 blob ")):
        raise VersionError(f"Release-Versionsdatei ist keine regulaere Datei in {sha}.")
    return parse_version(git(repo, "show", f"{sha}:{VERSION_PATH}"))


def prepare(repo, main_base, main_ref="refs/remotes/origin/main"):
    """Reserve the next version if needed; retain any higher tested candidate."""
    base = exact_commit(repo, main_base)
    if not MAIN_REF_RE.fullmatch(main_ref):
        raise VersionError("Als Basis nur den expliziten main-Branch bzw. dessen Remote-Tracking-Ref verwenden.")
    if git(repo, "rev-parse", "--verify", main_ref + "^{commit}").strip() != base:
        raise VersionError("main-Stand hat sich geaendert. Aktuelle Basis neu abrufen und bestaetigen.")
    # Prepare belongs on the preview candidate, not an already merged main.
    if git(repo, "rev-parse", "--abbrev-ref", "HEAD").strip() == "main":
        raise VersionError("Release auf dem Vorschau-Zweig vorbereiten, nicht auf main.")
    path = repo / VERSION_PATH
    if path.is_symlink() or not path.is_file():
        raise VersionError("Kandidat hat keine regulaere Release-Versionsdatei.")
    previous = read_version(repo, base)
    proposed = next_version(previous)
    candidate = parse_version(path.read_text(encoding="utf-8"))
    if version_number(candidate) > version_number(previous):
        return candidate, False
    if version_number(candidate) < version_number(previous):
        raise VersionError(f"Release-Kandidat {candidate} ist aelter als main {previous}.")
    path.write_text(proposed + "\n", encoding="utf-8")
    return proposed, True


def first_parent(repo, sha):
    # Raw commit metadata keeps the parent even in a shallow clone. Missing
    # history must not masquerade as an initial release.
    header = git(repo, "cat-file", "-p", sha).split("\n\n", 1)[0]
    parents = [line.split(" ", 1)[1] for line in header.splitlines() if line.startswith("parent ")]
    return exact_commit(repo, parents[0]) if parents else None


def guard(repo, candidate, action="publish"):
    """Require a strictly higher version on the main commit being published.

    A consolidated release may skip tested development versions. The
    workflow still requires the exact source tree from a successful preview.

    Re-running this exact SHA checks the same immutable parent and succeeds
    without allocating anything. Rollback uses existing immutable releases and
    never changes or allocates a source version. Initial canonical version is
    allowed only if there really was no earlier version marker on main.
    """
    if action == "rollback":
        return None
    if action != "publish":
        raise VersionError("Unbekannte Release-Aktion.")
    sha = exact_commit(repo, candidate)
    current = read_version(repo, sha)
    parent = first_parent(repo, sha)
    if parent is None:
        return current
    previous = read_version(repo, parent, missing_ok=True)
    if previous is None:
        # Only the historical adoption of the central version file may have
        # no preceding canonical value. A removed marker is not a new baseline.
        if git(repo, "rev-list", "--first-parent", "--max-count=1", parent,
               "--", VERSION_PATH).strip():
            raise VersionError("Vorherige main-Versionsdatei fehlt trotz Versionshistorie.")
        # Explicitly reject a shallow history when trying the initial case.
        if git(repo, "rev-parse", "--is-shallow-repository").strip() != "false":
            raise VersionError("Vollstaendige main-Historie zur Initialfreigabe erforderlich.")
        return current
    if version_number(current) <= version_number(previous):
        raise VersionError(f"main {sha} hat V{current}; neue Freigabe muss hoeher als V{previous} sein.")
    return current


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=ROOT)
    commands = parser.add_subparsers(dest="command", required=True)
    prep = commands.add_parser("prepare")
    prep.add_argument("--main-base", required=True)
    prep.add_argument("--main-ref", default="refs/remotes/origin/main")
    publish = commands.add_parser("guard")
    publish.add_argument("--candidate", required=True)
    publish.add_argument("--action", choices=["publish", "rollback"], default="publish")
    args = parser.parse_args()
    try:
        if args.command == "prepare":
            version, changed = prepare(args.repo, args.main_base, args.main_ref)
            print(f"V{version}: " + ("fuer Freigabe reserviert" if changed else "bereits reserviert (unveraendert)"))
        else:
            version = guard(args.repo, args.candidate, args.action)
            print(f"Live-Release-Version V{version} bestaetigt." if version else "Rollback: vorhandene Release-Version beibehalten.")
    except (VersionError, OSError, UnicodeError) as exc:
        parser.exit(1, f"Release-Version abgelehnt: {exc}\n")


if __name__ == "__main__":
    main()
