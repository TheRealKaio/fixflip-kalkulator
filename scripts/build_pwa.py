"""Add installable, online-only ImmoCheck app metadata to the final static build."""
import json
import re
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageOps

site = Path(sys.argv[1] if len(sys.argv) > 1 else '_site')
with Image.open(site / 'brand-icon.png') as image:
    mark = image.convert('RGB')
    for size in (192, 512):
        ImageOps.pad(mark, (size, size), color='white').save(site / f'pwa-icon-{size}.png')
    canvas = Image.new('RGB', (512, 512), 'white')
    safe = ImageOps.contain(mark, (280, 280))
    canvas.paste(safe, ((512-safe.width)//2, (512-safe.height)//2))
    canvas.save(site / 'pwa-maskable-512.png')

manifest = {
    'id': './', 'name': 'Neustart ImmoCheck', 'short_name': 'ImmoCheck',
    'lang': 'de', 'start_url': './', 'scope': './',
    'display': 'standalone', 'orientation': 'any',
    'background_color': '#ffffff', 'theme_color': '#075c55',
    'icons': [
        {'src': f'pwa-icon-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png', 'purpose': 'any'}
        for n in (192, 512)
    ] + [{'src': 'pwa-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]
}
(site / 'manifest.webmanifest').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
shutil.copyfile(Path(__file__).resolve().parents[1] / 'assets/pwa-install.js', site / 'pwa-install.js')
tags = ('<link rel="manifest" href="/manifest.webmanifest">'
        '<meta name="apple-mobile-web-app-capable" content="yes">'
        '<meta name="apple-mobile-web-app-title" content="Neustart ImmoCheck">'
        '<script defer src="/pwa-install.js"></script>')
pages = [p for p in site.rglob('index.html') if '_checks' not in p.parts]
assert site / 'index.html' in pages and site / 'nebenkostenabrechnung/index.html' in pages
for page in pages:
    html = page.read_text(encoding='utf-8')
    html = re.sub(r'<link\b(?=[^>]*\brel\s*=\s*["\']manifest["\'])[^>]*>', '', html, flags=re.I)
    html = re.sub(r'<meta\b(?=[^>]*\bname\s*=\s*["\']apple-mobile-web-app-(?:capable|title)["\'])[^>]*>', '', html, flags=re.I)
    assert html.count('</head>') == 1, page
    page.write_text(html.replace('</head>', tags + '</head>', 1), encoding='utf-8')
    assert page.read_text(encoding='utf-8').count('rel="manifest"') == 1
for icon in manifest['icons']:
    with Image.open(site / icon['src']) as image:
        assert icon['sizes'] == f'{image.width}x{image.height}'
print(f'PWA manifest and branded icons verified on {len(pages)} routes')
