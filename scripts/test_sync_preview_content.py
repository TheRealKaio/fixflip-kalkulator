import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import MagicMock
from urllib.error import URLError
from prepare_github_preview import reconstruct_asset_manifest, validate_snapshot_media
from sync_preview_content import sync

FIRST='92f4e253-cf2f-4223-8c2b-e0c0bc8da33e'
SECOND='445c11e3-74a4-4f3a-8607-79516e8eb1bb'
PNG=b'\x89PNG\r\n\x1a\npublic'
WEBP=b'RIFFtestWEBPpublic'

def settings(revision, media):
    opener=MagicMock()
    response=opener.return_value.__enter__.return_value
    response.read.return_value=json.dumps({'revision':revision,'settings':{
        'meta':{'content':{'welcome':{'description':'<img src="{{media.'+FIRST+'}}">'}}},
        'layout':{'bodySize':18},'mediaLibrary':media,'access':{'private':'secret'},
        'reporting':{'secret':'no'},'settlementLetterDefault':'account template',
        'tenantData':{'secret':'no'}}}).encode()
    return opener

def response(mid, mime, content):
    r=MagicMock()
    r.__enter__.return_value=r
    r.geturl.return_value='https://www.neustart-immocheck.de/api/index.php?r=media&id='+mid
    r.headers.get_content_type.return_value=mime
    r.read.return_value=content
    return r

class SyncTests(unittest.TestCase):
    def test_published_unreferenced_media_and_fallback(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)/'snapshot'; media={FIRST:{'id':FIRST,'name':'Original.png','type':'image'},SECOND:{'id':SECOND,'name':'Noch nicht eingebunden.webp','type':'image'}}
            images=MagicMock(side_effect=[response(FIRST,'image/png',PNG),response(SECOND,'image/webp',WEBP)])
            data=sync(root,settings(484,media),images)
            self.assertEqual(images.call_count,2)
            self.assertEqual(data['mediaLibrary'],media)
            self.assertEqual(set(data['files']),set(media))
            self.assertEqual(data['settings']['content'],data['settings']['meta']['content'])
            for k in ('reporting','access','settlementLetterDefault','tenantData'):
                self.assertNotIn(k,data['settings'])
            validate_snapshot_media(root,data)
            before={p.name:p.read_bytes() for p in root.iterdir()}
            with self.assertRaises(URLError):sync(root,MagicMock(side_effect=URLError('offline')),images)
            self.assertEqual(before,{p.name:p.read_bytes() for p in root.iterdir()})
            next_media={FIRST:media[FIRST]}
            next_fetch=MagicMock(side_effect=AssertionError('immutable verified media must reuse cache'))
            updated=sync(root,settings(485,next_media),next_fetch)
            self.assertEqual(set(updated['files']),{FIRST})
            self.assertFalse((root/(SECOND+'.webp')).exists())
    def test_invalid_media_does_not_replace_snapshot(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)/'snapshot'; first={FIRST:{'id':FIRST,'name':'Original.png','type':'image'}}
            sync(root,settings(1,first),MagicMock(return_value=response(FIRST,'image/png',PNG)))
            before={p.name:p.read_bytes() for p in root.iterdir()}
            second={**first,SECOND:{'id':SECOND,'name':'Wrong.pdf','type':'pdf'}}
            with self.assertRaises(ValueError):sync(root,settings(2,second),MagicMock(return_value=response(SECOND,'image/webp',WEBP)))
            self.assertEqual(before,{p.name:p.read_bytes() for p in root.iterdir()})
    def test_manifest_reconstruction(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);payload=b'console.log(1);'; (root/'app.js').write_bytes(payload)
            hashed='app.'+hashlib.sha256(payload).hexdigest()[:16]+'.js'; (root/hashed).write_bytes(payload)
            self.assertEqual(reconstruct_asset_manifest(root),{'app.js':hashed})
            (root/hashed).write_bytes(b'mismatch')
            with self.assertRaises(ValueError):reconstruct_asset_manifest(root)

if __name__=='__main__':unittest.main()
