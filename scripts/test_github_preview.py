"""Preview output must be isolated from both production files and the API."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError, URLError
from prepare_github_preview import prepare, public_layout, preview_layout, live_preview_settings, PREFIX, PUBLIC_SETTINGS


class PreviewTests(unittest.TestCase):
    def test_project_paths_and_production_isolation(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); source=root/'site'; target=root/'preview'; source.mkdir()
            (source/'budget').mkdir();(source/'budget/index.html').write_text('<head></head>')
            (source/'nebenkostenabrechnung').mkdir()
            (source/'nebenkostenabrechnung/index.html').write_text('<head></head>')
            js="const routes={'/budget/':'budget'};routes['/']='home';new URL('/',ROOT);p.split('/');u.startsWith('/');const outside='https://example.com/budget/';"
            (source/'app.js').write_text(js)
            (source/'site-settings.js').write_text("const KEY='nic_site_settings_v1';link.href=websiteUrl(website)||ROOT.href;link.href=websiteUrl(website)||ROOT.href;")
            hashed='app.'+hashlib.sha256(js.encode()).hexdigest()[:16]+'.js'
            (source/hashed).write_text(js)
            (source/'.asset-manifest.json').write_text(json.dumps({'app.js':hashed}))
            (source/'admin.html').write_text('<head></head><script>if(window.self===window.top){const section=location.hash.slice(1);location.replace(\'./#admin\'+([\'company\',\'content\',\'buttons\',\'immobilien-abc\',\'layout\',\'social\',\'meta\',\'legal\',\'users\',\'stats\',\'import-feedback\'].includes(section)?\'-\'+section:\'\'));}else{document.documentElement.classList.add(\'nic-admin-embedded\');}</script>')
            (source/'index.html').write_text('<head><base href="/"><script id="nic-published-settings">{"layout":{"bodySize":16,"h1":45},"content":"draft"}</script><script src="/'+hashed+'"></script></head><a href="/budget/">Budget</a>')
            (source/'CNAME').write_text('www.neustart-immocheck.de')
            (source/'backend-config.json').write_text('{"enabled":true,"apiUrl":"live"}')
            (source/'site-settings.json').write_text(json.dumps({'layout':{'bodySize':16,'h1':45},'content':{'title':'development draft'}}))
            before={p.relative_to(source):p.read_bytes() for p in source.rglob('*') if p.is_file()}
            with patch('prepare_github_preview.public_layout',return_value={'bodySize':20,'h1':30}):
                prepare(source,target,live_layout=True)
            self.assertEqual(json.loads((target/'site-settings.json').read_text()),{'layout':{'bodySize':20,'h1':30},'content':{'title':'development draft'}})
            self.assertEqual(before,{p.relative_to(source):p.read_bytes() for p in source.rglob('*') if p.is_file()})
            admin=(target/'admin.html').read_text()
            self.assertNotIn("nic-admin-preview",admin)
            self.assertIn("location.replace('./#admin'",admin)
            self.assertIn("nic-admin-embedded",admin)
            self.assertIn("'import-feedback'].includes(section)",admin)
            self.assertFalse((target/'CNAME').exists())
            self.assertIn("const KEY='nic_preview_site_settings_v2'",(target/'site-settings.js').read_text())
            self.assertIn("const KEY='nic_site_settings_v1'",(source/'site-settings.js').read_text())
            self.assertEqual(json.loads((target/'backend-config.json').read_text()),{'enabled':False,'apiUrl':''})
            output=(target/'app.js').read_text()
            self.assertIn("routes['"+PREFIX+"']",output)
            self.assertIn("new URL('"+PREFIX+"',ROOT)",output)
            self.assertIn("p.split('/')",output)
            self.assertIn("u.startsWith('/')",output)
            self.assertIn('https://example.com/budget/',output)
            self.assertIn('noindex,nofollow',(target/'index.html').read_text())
            self.assertIn('\"bodySize\": 20',(target/'index.html').read_text())
            self.assertIn('\"content\": \"draft\"',(target/'index.html').read_text())
            new_hashed=json.loads((target/'.asset-manifest.json').read_text())['app.js']
            self.assertNotEqual(hashed,new_hashed)
            self.assertIn(new_hashed,(target/'index.html').read_text())
            self.assertIn(PREFIX+'budget/',(target/'index.html').read_text())

    def test_develop_workflow_never_fetches_production_settings(self):
        workflow = (Path(__file__).resolve().parents[1] / '.github/workflows/pages.yml').read_text()
        self.assertIn('python scripts/prepare_github_preview.py\n', workflow)
        self.assertNotIn('--live-layout', workflow)
        self.assertNotIn('--live-settings', workflow)

    def test_cached_preview_uses_local_snapshot_without_network(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); source=root/'site'; source.mkdir()
            target=root/'preview'; cache=root/'cache'; cache.mkdir()
            (source/'.asset-manifest.json').write_text('{}')
            (source/'site-settings.json').write_text(json.dumps({'layout':{'bodySize':16}}))
            (source/'index.html').write_text('<head></head>')
            (cache/'snapshot.json').write_text(json.dumps({'revision':4,'settings':{'layout':{'bodySize':18},'meta':{'content':{'settlement':{'headerTitle':'Live test'}}},'reporting':{'secret':'never'},'access':{'private':True}},'files':{},'mediaLibrary':{},'digests':{}}))
            with patch('prepare_github_preview.live_preview_settings',side_effect=AssertionError('network forbidden')), patch('prepare_github_preview.public_layout',side_effect=AssertionError('network forbidden')):
                prepare(source,target,cached_snapshot=cache)
            settings=json.loads((target/'site-settings.json').read_text())
            self.assertEqual(settings['layout']['bodySize'],18)
            self.assertEqual(settings['content'],{'settlement':{'headerTitle':'Live test'}})
            self.assertNotIn('reporting',settings)
            self.assertNotIn('access',settings)
            self.assertEqual(json.loads((target/'backend-config.json').read_text()),{'enabled':False,'apiUrl':''})

    def test_cached_media_uses_shared_public_media_resolution(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);source=root/'site';source.mkdir();target=root/'preview';cache=root/'cache';cache.mkdir()
            (source/'.asset-manifest.json').write_text('{}')
            (source/'site-settings.json').write_text(json.dumps({'layout':{'bodySize':16}}))
            (source/'index.html').write_text('<head></head>')
            (source/'site-settings.js').write_text((Path(__file__).resolve().parents[1]/'assets/site-settings.js').read_text())
            mid='1c8b507a-2328-4167-8ea4-659dfb299d10';name=mid+'.webp';payload=b'RIFFtestWEBP'
            (cache/name).write_bytes(payload)
            (cache/'snapshot.json').write_text(json.dumps({'revision':17,'settings':{'layout':{'bodySize':16},'meta':{'content':{}}},'files':{mid:name},'mediaLibrary':{mid:{'id':mid,'name':'Original-Datei.webp','type':'image'}},'digests':{mid:hashlib.sha256(payload).hexdigest()}}))
            prepare(source,target,cached_snapshot=cache)
            output=(target/'site-settings.js').read_text()
            self.assertIn(PREFIX+'preview-media/'+name,output)
            self.assertNotIn("return '/api/index.php?r=media&id='+encodeURIComponent(item.id)",output)
            self.assertEqual((target/'preview-media'/name).read_bytes(),payload)
            self.assertEqual(json.loads((target/'site-settings.json').read_text())['mediaLibrary'][mid]['name'],'Original-Datei.webp')
            (cache/name).write_bytes(payload+b'bad')
            with self.assertRaises(ValueError):prepare(source,target,cached_snapshot=cache)
            self.assertEqual(json.loads((target/'backend-config.json').read_text()),{'enabled':False,'apiUrl':''})

    def test_public_admin_letter_is_in_preview_snapshot(self):
        opener=MagicMock()
        letter='<div>Betriebskostenabrechnung {{Abrechnungsjahr}}</div><div>Guten Tag {{Mieter}}</div>'
        opener.return_value.__enter__.return_value.read.return_value=json.dumps({
            'revision':461,'settings':{'meta':{'content':{}},'layout':{'bodySize':18},
            'settlementLetterDefault':letter,'access':{'settlement':{'download':'all'}},
            'mediaLibrary':{'notForPreview':'private'},'reporting':{'oauth':'notForPreview'}}
        }).encode()
        revision, snapshot, layout=live_preview_settings(opener)
        self.assertEqual(revision,461)
        self.assertEqual(snapshot['settlementLetterDefault'],letter)
        for key in ('access','reporting','mediaLibrary'):
            self.assertNotIn(key,snapshot)
        self.assertEqual(layout,{'bodySize':18})

    def test_public_layout_copies_only_valid_visual_settings(self):
        defaults={'font':'system','bodySize':16,'h1':45,'buttonText':'AUTO'}
        expected={'font':'system','bodySize':20,'h1':30,'buttonText':'#FFFFFF'}
        opener=MagicMock()
        response=opener.return_value.__enter__.return_value
        response.read.return_value=json.dumps({'settings':{'layout':{**expected,'extra':'ignore'},'content':'live content must not replace draft'},'csrf':'ignore'}).encode()
        self.assertEqual(public_layout(defaults,opener),expected)
        opener.assert_called_once_with(PUBLIC_SETTINGS,timeout=25)
        for bad in [True,100,'20px']:
            response.read.return_value=json.dumps({'settings':{'layout':{**expected,'bodySize':bad}}}).encode()
            with self.assertRaises(ValueError):public_layout(defaults,opener)

    def test_footer_layout_values_default_and_stay_inside_the_icon(self):
        defaults={'footerExpandBackground':'#EDF3FF','footerExpandBorder':'#C7D8FF',
                  'footerExpandInk':'#2563EB','footerExpandGlyphSize':13,'footerExpandPadding':0}
        opener=MagicMock()
        response=opener.return_value.__enter__.return_value
        response.read.return_value=json.dumps({'settings':{'layout':{}}}).encode()
        self.assertEqual(public_layout(defaults,opener),defaults)
        custom={**defaults,'footerExpandBackground':'#111827','footerExpandBorder':'#FDE68A',
                'footerExpandInk':'#FFFFFF','footerExpandGlyphSize':16,'footerExpandPadding':3}
        response.read.return_value=json.dumps({'settings':{'layout':custom}}).encode()
        self.assertEqual(public_layout(defaults,opener),custom)
        for layout in ({**custom,'footerExpandGlyphSize':17},{**custom,'footerExpandPadding':4}):
            response.read.return_value=json.dumps({'settings':{'layout':layout}}).encode()
            with self.assertRaises(ValueError):public_layout(defaults,opener)

    def test_preview_layout_falls_back_only_on_unavailability(self):
        defaults={'bodySize':16,'h1':45}
        for error in (HTTPError(PUBLIC_SETTINGS, 503, 'Unavailable', {}, None),
                      HTTPError(PUBLIC_SETTINGS, 502, 'Bad gateway', {}, None),
                      HTTPError(PUBLIC_SETTINGS, 504, 'Timeout', {}, None),
                      URLError('Network unavailable'), TimeoutError()):
            with self.subTest(error=error):
                opener=MagicMock(side_effect=error)
                result=preview_layout(defaults, opener)
                self.assertEqual(result, defaults)
                self.assertIsNot(result, defaults)
        with self.assertRaises(HTTPError):
            preview_layout(defaults, MagicMock(side_effect=HTTPError(PUBLIC_SETTINGS, 403, 'Forbidden', {}, None)))
        opener=MagicMock()
        opener.return_value.__enter__.return_value.read.return_value=b'{"settings":{"layout":{"bodySize":100}}}'
        with self.assertRaises(ValueError):
            preview_layout(defaults, opener)

    def test_rejects_overwriting_source(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)
            for target in [path,path/'preview']:
                with self.assertRaises(ValueError):prepare(path,target)


if __name__=='__main__':unittest.main()
