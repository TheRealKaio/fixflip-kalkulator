from pathlib import Path
import json
import re
import sys

from release_version import VERSION_PATTERN, VersionError, parse_version

VISIBLE_RE = re.compile(r"V" + VERSION_PATTERN + r"(?![0-9])")
SW_QUERY_RE = re.compile(r"service-worker\.js\?v=" + VERSION_PATTERN + r"(?![0-9])")
SW_CACHE_RE = re.compile(r"neustart-immocheck-v" + VERSION_PATTERN + r"(?![0-9])")
RELEASE_ATTR_RE = re.compile(r'data-nic-release="([^"]*)"')
PDF_DEFAULTS_RE = re.compile(r'<script type="application/json" id="nic-pdf-defaults">(.*?)</script>', re.S)
CALCULATOR_ROUTES = ("", "budget", "eigennutzung", "vermietung", "fix-flip", "finanzierungsrechner")


def detect_release(repo_root=Path(".")):
    # A release counter is metadata, not a side effect of old patch filenames.
    try:
        plain = parse_version((repo_root / "source" / "release-version.txt").read_text(encoding="utf-8"))
    except (VersionError, OSError, UnicodeError) as exc:
        raise SystemExit("Release contract failed - invalid source/release-version.txt") from exc
    return int(plain.split(".")[1]), plain, f"V{plain}"


def normalize(site_dir=Path("_site"), repo_root=Path(".")):
    _, plain, display = detect_release(repo_root)
    index_path = site_dir / "index.html"
    sw_path = site_dir / "service-worker.js"
    index = index_path.read_text(encoding="utf-8")
    sw = sw_path.read_text(encoding="utf-8")

    index = VISIBLE_RE.sub(display, index)
    index = re.sub(r'(<html lang="de")(?: data-nic-release="[^"]*")?', rf'\1 data-nic-release="{plain}"', index, count=1)
    index = SW_QUERY_RE.sub(f"service-worker.js?v={plain}", index)
    sw = SW_CACHE_RE.sub(f"neustart-immocheck-v{plain}", sw)

    index_path.write_text(index, encoding="utf-8")
    sw_path.write_text(sw, encoding="utf-8")
    admin_path=site_dir / "admin.html"
    if admin_path.exists():
        admin = VISIBLE_RE.sub(display, admin_path.read_text(encoding="utf-8"))
        # The maintained Admin HTML contains a blank version slot; normalize
        # stamps the single release value instead of replaying obsolete versions.
        admin = admin.replace('<span id="adminVersion"></span>', f'<span id="adminVersion">{display}</span>', 1)
        admin_path.write_text(admin, encoding="utf-8")
    (site_dir / ".release-version").write_text(display, encoding="utf-8")
    print(f"Release contract normalized to {display}")


def verify(site_dir=Path("_site"), repo_root=Path("."), *, require_marker=True):
    _, plain, expected = detect_release(repo_root)
    marker = site_dir / ".release-version"
    if require_marker or marker.exists():
        if not marker.exists():
            raise SystemExit("Release contract failed - .release-version missing")
        actual = marker.read_text(encoding="utf-8").strip()
        if actual != expected:
            raise SystemExit(f"Release contract failed - marker {actual!r} != detected {expected!r}")

    index = (site_dir / "index.html").read_text(encoding="utf-8")
    sw = (site_dir / "service-worker.js").read_text(encoding="utf-8")

    visible = sorted(set(VISIBLE_RE.findall(index)))
    registrations = sorted(set(SW_QUERY_RE.findall(index)))
    caches = sorted(set(SW_CACHE_RE.findall(sw)))

    finance_path = site_dir / "finanzierungsrechner" / "index.html"
    finance = finance_path.read_text(encoding="utf-8") if finance_path.exists() else ""
    checks = {
        "public footer version removed": 'class="footer-version"' not in index and 'class="footer-version"' not in finance,
        "HTML version": RELEASE_ATTR_RE.findall(index) == [plain],
        "admin version": sorted(set(VISIBLE_RE.findall((site_dir / "admin.html").read_text(encoding="utf-8")))) == [expected],
        "service-worker registration": registrations == [f"service-worker.js?v={plain}"],
        "service-worker cache": caches == [f"neustart-immocheck-v{plain}"],
    }
    failed = [name for name, ok in checks.items() if not ok]
    if failed:
        raise SystemExit(
            "Release contract failed - "
            + ", ".join(failed)
            + f" | expected={expected}, footer removed={checks['public footer version removed']}, admin={checks['admin version']}, registrations={registrations}, caches={caches}"
        )
    print(f"Release contract verified: {expected}")


def verify_final(site_dir=Path("_site"), repo_root=Path("."), *, package=False):
    """Read-only consistency gate after the whole frontend build / unpack.
    The build-only marker is intentionally excluded from STRATO bundles.
    """
    verify(site_dir, repo_root, require_marker=not package)
    _, plain, expected = detect_release(repo_root)
    required = {site_dir / route / "index.html" for route in CALCULATOR_ROUTES}
    pages = {path for path in site_dir.rglob("*.html") if "_checks" not in path.relative_to(site_dir).parts}
    if not required <= pages:
        raise SystemExit("Release contract failed - calculator pages missing")
    for path in sorted(pages):
        html = path.read_text(encoding="utf-8")
        markers = RELEASE_ATTR_RE.findall(html)
        registrations = sorted(set(SW_QUERY_RE.findall(html)))
        payloads = PDF_DEFAULTS_RE.findall(html)
        try:
            pdf_ok = len(payloads) == 1 and json.loads(payloads[0]).get("version") == expected
        except (ValueError, AttributeError):
            pdf_ok = False
        # The six report-producing pages must have all three markers. Other
        # generated pages may have no report/worker; their present markers must
        # still agree, including the billing application and landing pages.
        required_page = path in required
        if ((markers or required_page) and markers != [plain] or
                (registrations or required_page) and registrations != [f"service-worker.js?v={plain}"] or
                (payloads or required_page) and not pdf_ok):
            raise SystemExit(f"Release contract failed - inconsistent HTML/PDF/Service Worker in {path}")
    print(f"Final frontend release contract verified: {expected}")


def main():
    action = sys.argv[1] if len(sys.argv) > 1 else "verify"
    site = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("_site")
    if action == "normalize":
        normalize(site)
    elif action == "verify":
        verify(site)
    elif action == "verify-final":
        verify_final(site)
    elif action == "verify-package":
        verify_final(site, package=True)
    elif action == "detect":
        print(detect_release()[2])
    else:
        raise SystemExit(f"Unknown release contract action: {action}")


if __name__ == "__main__":
    main()
