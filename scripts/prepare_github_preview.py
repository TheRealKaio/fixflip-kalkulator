"""Create a separate, backend-free project Pages preview of the tested build."""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

PREFIX = '/fixflip-kalkulator/'
PUBLIC_SETTINGS = 'https://neustart-immocheck.de/api/index.php?r=settings'
LIVE_PREVIEW_SETTINGS = 'https://www.neustart-immocheck.de/api/index.php?r=settings'
PUBLIC_PREVIEW_FIELDS = (
    'company', 'social', 'favicon', 'websiteLogo', 'appleTouchIcon', 'meta',
    'sharing', 'imageAlts', 'legal', 'content', 'contentSections', 'navigationVisibility',
    'settlementLetterDefault',
)


def live_preview_settings(opener=urlopen):
    request = Request(LIVE_PREVIEW_SETTINGS, headers={'X-NIC-Request': '1'})
    with opener(request, timeout=25) as response:
        payload = response.read(2_000_001)
    if len(payload) > 2_000_000:
        raise ValueError('Public settings response too large')
    data = json.loads(payload)
    settings = data['settings']
    revision = data['revision']
    if type(revision) is not int or revision < 1:
        raise ValueError('Invalid public settings revision')
    if not isinstance(settings.get('meta'), dict) or not isinstance(settings['meta'].get('content'), dict):
        raise ValueError('Public website content missing')
    snapshot = {key: settings[key] for key in PUBLIC_PREVIEW_FIELDS if key in settings}
    return revision, snapshot, settings['layout']


def public_layout(defaults, opener=urlopen):
    # Public GET only, during build; never authenticate or enable the browser API.
    with opener(PUBLIC_SETTINGS, timeout=25) as response:
        payload = response.read(2_000_001)
    if len(payload) > 2_000_000:
        raise ValueError('Public settings response too large')
    layout = json.loads(payload)['settings']['layout']
    return validated_layout(defaults, layout)


def validated_layout(defaults, layout):
    result = {}
    for key, default in defaults.items():
        value = layout.get(key, default)
        if key == 'font':
            valid = value in {'system','arial','verdana','georgia','trebuchet'}
        elif isinstance(default, (int, float)):
            lower, upper = {'cornerRadius':(0,40),'expandGlyphSize':(8,24),'expandPadding':(0,6),'footerExpandGlyphSize':(8,16),'footerExpandPadding':(0,3)}.get(key,(10,72))
            valid = type(value) in {int,float} and lower <= value <= upper
        else:
            valid = isinstance(value,str) and (bool(re.fullmatch(r'#[0-9a-fA-F]{6}',value)) or (key.endswith('Text') and value == 'AUTO'))
        if not valid:
            raise ValueError('Invalid public layout field: ' + key)
        result[key] = value
    return result


def preview_layout(defaults, opener=urlopen):
    """Use bundled layout only when the public service is temporarily unavailable."""
    try:
        return public_layout(defaults, opener)
    except HTTPError as error:
        if error.code not in {502, 503, 504}:
            raise
        reason = f'HTTP {error.code}'
    except (URLError, TimeoutError) as error:
        reason = type(error).__name__
    print(f'WARNING: Public layout unavailable ({reason}); using bundled preview layout.', file=sys.stderr)
    return dict(defaults)



def prepare_admin_layout(target):
    """Mount the actual admin component against an isolated in-memory fixture."""
    source = target / 'user-access.js'
    if not source.exists():
        return
    fixture = Path(__file__).with_name('fixtures') / 'admin-layout'
    script = source.read_text()
    api_start = script.index('async function api(')
    api_end = script.index('async function uploadMedia(', api_start)
    script = script[:api_start] + (fixture / 'demo-api.js').read_text() + script[api_end:]
    backup_start = script.index(" const backup=element('section'", script.index('function mountUsers('))
    backup_end = script.index(" const card=element('div',null,{class:'form-card nic-user-admin-card'});", backup_start)
    script = script[:backup_start] + script[backup_end:]
    script = script.replace('userTools.append(out);', 'out.hidden=true;')
    startup = script.rfind('init().then(async enabled=>')
    if startup < 0:
        raise ValueError('Admin layout preview startup changed')
    script = script[:startup] + """
config={enabled:true};
boot=Promise.resolve(true);
user=demoUsers[0];
mountUsers();
})();
"""
    (target / 'admin-layout-demo.js').write_text(script)
    page = target / 'admin-benutzerverwaltung'
    page.mkdir()
    shutil.copyfile(fixture / 'index.html', page / 'index.html')
    link = '<p><a href="' + PREFIX + 'admin-benutzerverwaltung/" target="_top">Benutzerverwaltung als Layout-Vorschau öffnen</a></p>'
    for path in target.rglob('*.html'):
        if path == page / 'index.html':
            continue
        html = path.read_text()
        html, replacements = re.subn(r'(<section\b[^>]*\bid="panel-users"[^>]*>)', lambda match: match[0] + link, html)
        if replacements:
            path.write_text(html)

def prepare(source, target, live_layout=False, live_settings=False, cached_snapshot=None):
    if source.resolve() == target.resolve() or source.resolve() in target.resolve().parents:
        raise ValueError('Preview must use a separate output directory')
    layout = None
    snapshot = {}
    revision = None
    if live_layout or live_settings:
        bundled = json.loads((source / 'site-settings.json').read_text())
        if live_settings:
            revision, snapshot, live_values = live_preview_settings()
            layout = validated_layout(bundled['layout'], live_values)
        else:
            layout = preview_layout(bundled['layout'])
        snapshot['layout'] = layout
    media_files = {}
    if cached_snapshot is not None:
        data = json.loads((cached_snapshot / 'snapshot.json').read_text())
        bundled = json.loads((source / 'site-settings.json').read_text())
        revision = data['revision']
        if type(revision) is not int or revision < 1:
            raise ValueError('Invalid cached revision')
        snapshot = {k:v for k,v in data['settings'].items() if k in PUBLIC_PREVIEW_FIELDS and k != 'settlementLetterDefault'}
        layout = validated_layout(bundled['layout'], data['settings']['layout'])
        snapshot['layout'] = layout
        for mid, name in data['files'].items():
            if not re.fullmatch(r'[a-f0-9-]{36}', mid, re.I) or not re.fullmatch(re.escape(mid)+r'\.(png|jpg|webp|pdf)', name) or not (cached_snapshot/name).is_file():
                raise ValueError('Invalid cached media')
            media_files[mid] = name
        snapshot['mediaLibrary'] = {mid:{'id':mid,'name':name,'type':'pdf' if name.endswith('.pdf') else 'image'} for mid,name in media_files.items()}
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(source, target, ignore=shutil.ignore_patterns('CNAME', '_checks'))

    if media_files:
        media_dir = target / 'preview-media'
        media_dir.mkdir(exist_ok=True)
        for name in media_files.values():
            shutil.copyfile(cached_snapshot/name, media_dir/name)
    old_assets = json.loads((source / ".asset-manifest.json").read_text())

    def local(value):
        if not value.startswith('/') or value.startswith('//') or value.startswith(PREFIX):
            return False
        path = urlsplit(value.rstrip('\\')).path
        return path != '/' and (source / path.lstrip('/')).exists()

    def rewrite(text):
        # Restrict rewriting to paths that really belong to this static build.
        # Do not change URL schemes, external URLs, regexes or split('/') calls.
        text = re.sub(r'''(["'`])(/[^\s"'`<>]*)''',
                      lambda m: m[1] + PREFIX.rstrip('/') + m[2] if local(m[2]) or (m[2].startswith('/#')) else m[0], text)
        text = re.sub(r'''(url\(\s*)(/[^)\s]+)''',
                      lambda m: m[1] + PREFIX.rstrip('/') + m[2] if local(m[2]) else m[0], text)
        text = re.sub(r'''(<base\s+href=["'])/(["'])''', r'\g<1>' + PREFIX + r'\2', text)
        text = re.sub(r'''(new URL\(\s*["'])/(["']\s*,)''', r'\g<1>' + PREFIX + r'\2', text)
        text = text.replace("routes['/']", "routes['" + PREFIX + "']")
        return text

    for path in target.rglob('*'):
        if path.suffix.lower() not in {'.html', '.js', '.css', '.json', '.webmanifest'}:
            continue
        text = path.read_text()
        for original, hashed in old_assets.items():
            text = text.replace(hashed, original)
        text = rewrite(text)
        # The brand link must stay inside this preview, including after settings apply.
        if path.name == 'site-settings.js':
            if media_files:
                text = text.replace("'/api/index.php?r=media&id='+encodeURIComponent(item.id)", "("+json.dumps({mid:PREFIX+'preview-media/'+name for mid,name in media_files.items()})+")[item.id]||null")
            needle = 'link.href=websiteUrl(website)||ROOT.href'
            if text.count(needle) != 2:
                raise ValueError('Preview logo hook changed; review brand navigation')
            text = text.replace(needle, 'link.href=ROOT.href')
            old_key = "const KEY='nic_site_settings_v1';"
            if text.count(old_key) != 1:
                raise ValueError('Preview settings storage hook changed')
            key = 'nic_preview_site_settings_v2'
            if revision is not None:
                key += '-' + str(revision)
            text = text.replace(old_key, f"const KEY='{key}';")
        if path.name == 'admin.html':
            # The preview uses the same native admin panel beneath the shared
            # header as the main application; local settings remain isolated.
            redirect = "if(window.self===window.top){const section=location.hash.slice(1);location.replace('./#admin'+(['company','content','buttons','immobilien-abc','layout','social','meta','legal','users','stats','import-feedback'].includes(section)?'-'+section:''));}"
            if text.count(redirect) != 1:
                raise ValueError('Admin redirect changed; review preview-only access')
            # Keep the existing top-level redirect to /#admin intact.
        if path.suffix == '.html':
            if layout is not None:
                def bootstrap(match):
                    settings = json.loads(match[2])
                    settings.update(snapshot)
                    return match[1] + json.dumps(settings, ensure_ascii=True).replace('<', r'\u003c') + match[3]
                text = re.sub(r'(<script\b[^>]*id="nic-published-settings"[^>]*>)(.*?)(</script>)', bootstrap, text, flags=re.S)
            text = re.sub(r'(<a\b[^>]*class="nic-logo-link"[^>]*href=")[^"]*(")', r'\g<1>' + PREFIX + r'\2', text)
            text = re.sub(r'<meta\b[^>]*name=["\']robots["\'][^>]*>', '', text, flags=re.I)
            text = re.sub(r'<head\b[^>]*>', lambda m: m[0] + '<meta name="robots" content="noindex,nofollow">', text, count=1, flags=re.I)
        path.write_text(text)
    for hashed in old_assets.values():
        (target / hashed).unlink(missing_ok=True)
    if layout is not None:
        settings_path = target / 'site-settings.json'
        settings = json.loads(settings_path.read_text())
        settings.update(snapshot)
        settings_path.write_text(json.dumps(settings, ensure_ascii=False, indent=2) + '\n')
        if revision is not None:
            print(f'Public website settings snapshot: revision {revision}')
        else:
            print('Public layout snapshot: body=' + str(layout['bodySize']) + 'px, h1=' + str(layout['h1']) + 'px; preview content preserved.')
    # Render the actual maintenance HTML in Pages only; never enable a backend.
    gate = source / 'content-gate.php'
    if gate.is_file():
        matches = [line.strip()[6:-2] for line in gate.read_text(encoding='utf-8').splitlines()
                   if line.strip().startswith("echo '<!doctype html><html lang=")
                   and 'Verfügbarkeit prüfen' in line and line.strip().endswith("</html>';")]
        if len(matches) != 1:
            raise ValueError('Maintenance preview template not found or ambiguous')
        maintenance = matches[0].replace('src="/header-logo.png"', 'src="../header-logo.png"')
        maintenance = maintenance.replace('<script src="/user-access.js" defer></script>', '')
        maintenance = maintenance.replace('<head>', '<head><meta name="robots" content="noindex,nofollow">', 1)
        if layout is not None:
            maintenance = maintenance.replace('<style>', '<style>:root{--nic-green-bg:' + layout['greenBackground'] + '}', 1)
        if not (target / 'header-logo.png').is_file():
            raise ValueError('Maintenance preview logo missing')
        preview_dir = target / 'wartung'
        preview_dir.mkdir(exist_ok=True)
        (preview_dir / 'index.html').write_text(maintenance, encoding='utf-8')
    prepare_admin_layout(target)
    (target / 'backend-config.json').write_text(json.dumps({'enabled': False, 'apiUrl': ''}) + '\n')
    fixtures = Path(__file__).with_name('fixtures') / 'mieterabrechnung'
    shutil.copytree(fixtures, target / 'testbelege')
    (target / 'robots.txt').write_text('User-agent: *\nDisallow: /\n')
    (target / 'sitemap.xml').unlink(missing_ok=True)
    # Project-scope worker never clears caches belonging to other GitHub projects.
    (target / 'service-worker.js').write_text('self.addEventListener("install",()=>self.skipWaiting());\nself.addEventListener("activate",e=>e.waitUntil(self.registration.unregister()));\n')
    subprocess.run([sys.executable, str(Path(__file__).with_name('fingerprint_assets.py')), str(target)], check=True)
    print('GitHub preview prepared at ' + str(target) + PREFIX + '; production backend disabled.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, default=Path('_site'))
    parser.add_argument('--target', type=Path, default=Path('_preview'))
    parser.add_argument('--live-layout', action='store_true', help='Snapshot only public layout values at build time')
    parser.add_argument('--live-settings', action='store_true', help='Embed the current public website settings in the isolated preview')
    parser.add_argument('--cached-snapshot', type=Path)
    args = parser.parse_args()
    prepare(args.source, args.target, live_layout=args.live_layout, live_settings=args.live_settings, cached_snapshot=args.cached_snapshot)
