"""Read-only synchronization of public, referenced website content for GitHub Pages."""
import json
from pathlib import Path
import re
import hashlib
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from prepare_github_preview import live_preview_settings, PUBLIC_PREVIEW_FIELDS

ROOT = Path('.preview-snapshot')
BASE = 'https://www.neustart-immocheck.de/api/index.php?r=media&id='
# Only public editorial fields, never access, reporting, tenant data or letter defaults.
FIELDS = set(PUBLIC_PREVIEW_FIELDS) - {'settlementLetterDefault'}
MEDIA = re.compile(r'{{\s*media\.([a-f0-9-]{36})\s*}}', re.I)

def sync():
    revision, raw, layout = live_preview_settings()
    settings = {k:v for k,v in raw.items() if k in FIELDS}
    settings['layout'] = layout
    ids = sorted(set(MEDIA.findall(json.dumps(settings, ensure_ascii=False))))
    ROOT.mkdir(exist_ok=True)
    old = {}
    if (ROOT/'snapshot.json').is_file():
        old = json.loads((ROOT/'snapshot.json').read_text())
    previous = old.get('files', {})
    files = {}
    for mid in ids:
        prior = previous.get(mid)
        if prior and re.fullmatch(r'[a-f0-9-]{36}\.(png|jpg|webp|pdf)', prior):
            path = ROOT/prior
            if path.is_file():
                files[mid] = prior
                continue
        with urlopen(Request(BASE+mid, headers={'X-NIC-Request':'1'}), timeout=15) as response:
            if urlsplit(response.geturl()).hostname != 'www.neustart-immocheck.de':
                raise ValueError('Unexpected media origin')
            mime = response.headers.get_content_type()
            data = response.read(5*1024*1024+1)
        ext = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp','application/pdf':'pdf'}.get(mime)
        valid = (ext=='png' and data.startswith(b'\x89PNG\r\n\x1a\n') or ext=='jpg' and data.startswith(b'\xff\xd8') or ext=='webp' and data[:4]==b'RIFF' and data[8:12]==b'WEBP' or ext=='pdf' and data.startswith(b'%PDF-'))
        if not valid or len(data)>5*1024*1024:
            raise ValueError('Invalid public media')
        name = mid+'.'+ext
        (ROOT/name).write_bytes(data)
        files[mid] = name
    # Media IDs are immutable; removed references are no longer included.
    payload = {'revision':revision,'settings':settings,'files':files}
    temp = ROOT/'snapshot.tmp'
    temp.write_text(json.dumps(payload,ensure_ascii=True),encoding='utf-8')
    temp.replace(ROOT/'snapshot.json')
    for p in ROOT.iterdir():
        if p.name!='snapshot.json' and p.name not in files.values() and p.is_file():
            p.unlink()
    print(f'Public revision {revision}; {len(files)} referenced media.')

if __name__ == '__main__':
    sync()
