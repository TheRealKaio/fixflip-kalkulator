"""Read only published website configuration and published media for GitHub Pages."""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from prepare_github_preview import (live_preview_settings, PUBLIC_PREVIEW_FIELDS,
    validated_layout, media_extension, validate_snapshot_media)

ROOT = Path('.preview-snapshot')
BASE = 'https://www.neustart-immocheck.de/api/index.php?r=media&id='
FIELDS = set(PUBLIC_PREVIEW_FIELDS) - {'settlementLetterDefault'}


def sync(root=ROOT, settings_opener=urlopen, media_opener=urlopen):
    revision, raw, layout = live_preview_settings(settings_opener, include_media=True)
    defaults = json.loads((Path(__file__).resolve().parents[1]/'assets/site-settings.json').read_text())['layout']
    settings = {k:v for k,v in raw.items() if k in FIELDS}
    settings['layout'] = validated_layout(defaults, layout)
    metadata = raw['mediaLibrary']
    root.mkdir(exist_ok=True, parents=True)
    old = {}
    try:
        old = json.loads((root/'snapshot.json').read_text())
        validate_snapshot_media(root, old)
    except (OSError, ValueError, KeyError, TypeError):
        old = {}
    files, digests = {}, {}
    # Stage all new media before changing the current snapshot. Existing
    # immutable IDs may be reused only after checking their complete hashes.
    with tempfile.TemporaryDirectory(dir=root.parent) as temp:
        staging = Path(temp)
        for mid, item in metadata.items():
            if mid in old.get('files', {}) and old['mediaLibrary'][mid]['type']==item['type']:
                name=old['files'][mid]
                files[mid],digests[mid]=name,old['digests'][mid]
                continue
            with media_opener(Request(BASE+mid, headers={'X-NIC-Request':'1'}), timeout=20) as response:
                if (urlsplit(response.geturl()).scheme,urlsplit(response.geturl()).hostname) != ('https','www.neustart-immocheck.de'):
                    raise ValueError('Unexpected public media origin')
                mime = response.headers.get_content_type()
                data = response.read(5*1024*1024+1)
            ext = media_extension(data, mime)
            if (item['type']=='pdf') != (ext=='pdf'):
                raise ValueError('Public media type mismatch')
            name = mid+'.'+ext
            (staging/name).write_bytes(data)
            files[mid],digests[mid] = name,hashlib.sha256(data).hexdigest()
        payload = {'revision':revision,'settings':settings,'files':files,'mediaLibrary':metadata,'digests':digests}
        for path in staging.iterdir():
            path.replace(root/path.name)
        validate_snapshot_media(root,payload)
        temp_file = root/'snapshot.tmp'
        temp_file.write_text(json.dumps(payload,ensure_ascii=True,sort_keys=True),encoding='utf-8')
        temp_file.replace(root/'snapshot.json')
    for p in root.iterdir():
        if p.name!='snapshot.json' and p.name not in files.values() and p.is_file():
            p.unlink()
    print(f'Public revision {revision}; {len(files)} published media.')
    return payload


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=ROOT)
    sync(parser.parse_args().root)
