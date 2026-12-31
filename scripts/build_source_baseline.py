"""Assemble the maintained calculator source and current shared assets.

The source was materialized at the boundary immediately before release
normalization. Subsequent shared generators remain authoritative. Do not copy
compiled JS/CSS into the baseline; changes in assets/ must still reach builds.
"""
from pathlib import Path
import shutil
import sys
import json
import re
import hashlib
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
ASSETS = (
    "blank-zero-calculator-inputs.js", "site-settings.js", "site-settings.json",
    "site-integration.js", "admin.html", "admin.css", "admin.js", "icon.svg",
    "statistics-core.js", "statistics.js", "statistics-admin.js", "statistics.css",
    "header-layout.css", "share-logo.png", "legal-views.js", "legal-views.css",
    "stable-header.css", "stable-header.js",
    "rent-price-ui.css", "rent-data.js", "rent-price-ui.js",
    "calculator-field-display.css", "calculator-field-display.js",
)
LOGO_HTML = "@@NIC_BRAND_LOGO_HTML@@"
LOGO_JS = "@@NIC_BRAND_LOGO_JS@@"


def render_source(repo=ROOT):
    source = (repo / "source" / "index.html").read_text(encoding="utf-8")
    svg = (repo / "neustart-immocheck-logo.svg").read_text(encoding="utf-8")
    anchor = '<svg xmlns="http://www.w3.org/2000/svg"'
    if svg.count(anchor) != 1:
        raise SystemExit("Calculator logo anchor missing or ambiguous")
    svg = svg.replace(anchor, '<svg class="brand-logo" xmlns="http://www.w3.org/2000/svg"', 1)
    if source.count(LOGO_HTML) != 1 or source.count(LOGO_JS) != 1:
        raise SystemExit("Calculator logo template marker missing or duplicated")
    # Retain exactly the original raw-template-string escaping in the PDF logo.
    escaped = svg.replace('`', '\\`').replace('${', '\\${')
    return source.replace(LOGO_HTML, svg, 1).replace(LOGO_JS, escaped, 1)


def publish_rent_data(site, repo):
    """Only copy manifest-approved immutable public files, not private/source inputs."""
    inputs = repo / "data" / "rent-data-pilot"
    # The canonical licensed inputs are separate from compiled website assets.
    with tempfile.TemporaryDirectory(prefix="nic-rent-data-") as temp:
        root = Path(temp)
        candidate, policy, source = root / "candidate.json", root / "policy.json", root / "public"
        tools = repo / "scripts" / "rent-data"
        subprocess.run([sys.executable, str(tools / "build-pilot.py"),
            "--rents", str(inputs / "kreise.csv"), "--weights", str(inputs / "weights.csv"),
            "--geography", str(inputs / "geography.json"), "--postal", str(inputs / "postal-odbl.json"),
            "--geography-policy", str(inputs / "geography-policy.json"),
            "--rent-policy", str(tools / "pilot-approved-rent-sources.json"),
            "--created-on", "2026-12-30", "--out", str(candidate), "--policy-out", str(policy)], check=True)
        subprocess.run([sys.executable, str(tools / "add-local-markets.py"), str(candidate), str(policy), str(repo / "data" / "rent-data-local")], check=True)
        subprocess.run(["node", str(tools / "public-manifest.cjs"), str(candidate), str(policy), str(source)], check=True, stdout=subprocess.DEVNULL)
        copy_rent_manifest(site, source)

def copy_rent_manifest(site, source):
    manifest_path = source / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("schemaVersion") != 1 or not isinstance(manifest.get("states"), dict):
        raise SystemExit("Invalid rent data manifest")
    files = {}
    def add(name, digest, prefix):
        if not isinstance(digest, str) or not re.fullmatch(r"[a-f0-9]{64}", digest) or name != f"{prefix}.{digest}.json":
            raise SystemExit("Invalid rent data asset path")
        f = source / name
        if f.is_symlink() or not f.is_file() or hashlib.sha256(f.read_bytes()).hexdigest() != digest:
            raise SystemExit("Rent data asset hash mismatch: " + name)
        files[name] = f
    if manifest["states"]:
        add(manifest.get("policy"), manifest.get("policySha256"), "approved-sources")
    for key, entry in manifest["states"].items():
        if not re.fullmatch(r"DE-[A-Z]{2}", key):
            raise SystemExit("Invalid rent state code")
        add(entry.get("snapshot"), entry.get("sha256"), key)
        add(entry.get("geography"), entry.get("geographySha256"), key + ".geo")
        if entry.get("postal"):
            add(entry.get("postal"), entry.get("postalSha256"), key + ".postal")
    if manifest.get("postalDownload"):
        add(manifest.get("postalDownload"), manifest.get("postalDownloadSha256"), "postal-crosswalk")
    if manifest.get("postalAttribution"):
        add(manifest.get("postalAttribution"), manifest.get("postalAttributionSha256"), "postal-attribution")
    target = site / "rent-data"
    target.mkdir(exist_ok=True)
    for name, f in files.items():
        shutil.copyfile(f, target / name)
    shutil.copyfile(manifest_path, target / "manifest.json")


def build(site, repo=ROOT):
    site = Path(site)
    site.mkdir(parents=True, exist_ok=True)
    (site / "index.html").write_text(render_source(repo), encoding="utf-8")
    for name in ASSETS:
        shutil.copyfile(repo / "assets" / name, site / name)
    # Publish only the validated content-addressed public snapshot bundle.
    publish_rent_data(site, repo)
    shutil.copyfile(repo / "service-worker.js", site / "service-worker.js")
    shutil.copyfile(repo / "server/webspace/immocheck-web/content-gate.php", site / "content-gate.php")
    shutil.copyfile(repo / "neustart-immocheck-logo.svg", site / "neustart-immocheck-logo.svg")
    checks = site / "_checks"
    checks.mkdir(exist_ok=True)
    shutil.copyfile(repo / "scripts/header_browser_check.html", checks / "header.html")
    (site / "CNAME").write_text("www.neustart-immocheck.de\n", encoding="utf-8")

    # Preserve the acceptance checks performed by the former assertion-only
    # historic patches; these still guard the current generated files.
    cookie = (site / "statistics.js").read_text(encoding="utf-8")
    for token in ["title.textContent='Cookies zustimmen'", "['denied','Ablehnen']",
                  "['granted','Zustimmen']", "b.textContent='Cookie-Hinweis'",
                  "S.legalSource(settings,'cookie-hinweis')"]:
        if token not in cookie:
            raise SystemExit("Cookie notice verification failed: " + token)
    # The default withdrawal disclosure and budget paragraph now live in the
    # editable legal text source, not as hardcoded consent-dialog paragraphs.
    settings = (site / "site-settings.js").read_text(encoding="utf-8")
    for token in ("mit Wirkung für die Zukunft", "Mit deiner Zustimmung erfassen wir zusätzlich",
                  "budgetStatisticsIntegrated", "appendBudgetStatisticsNotice"):
        if token not in settings:
            raise SystemExit("Editable cookie notice verification failed: " + token)
    css = (site / "statistics.css").read_text(encoding="utf-8")
    for selector in (".footer-legal-links a", ".public-footer a"):
        if f"{selector}{{font-weight:700" in css:
            raise SystemExit("Bold footer rule remains: " + selector)
    if 'class="footer-version"' in (site / "index.html").read_text(encoding="utf-8"):
        raise SystemExit("Public footer version must be removed")
    expected = "body:not(.nic-admin) :is(.footer-note,.nic-shared-footer,.public-footer),body:not(.nic-admin) :is(.footer-note,.nic-shared-footer,.public-footer) *{font-size:${l.subtextSize}px!important;line-height:1.5}"
    if settings.count(expected) != 1:
        raise SystemExit("Footer-to-subtext typography mapping is missing or duplicated")
    if any("font-size:${l.bodySize}px!important" in line and "footer-note" in line for line in settings.splitlines()):
        raise SystemExit("Footer text still uses the base font size")
    print("Maintained calculator source and current shared assets assembled.")


if __name__ == "__main__":
    build(Path(sys.argv[1] if len(sys.argv) > 1 else "_site"))
