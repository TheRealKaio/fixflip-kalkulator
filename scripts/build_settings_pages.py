"""Build crawlable metadata and stable URLs from the published configuration."""
from pathlib import Path
import base64
import struct
import shutil
import html
import json
import re
import sys
from html.parser import HTMLParser
from urllib.parse import urlparse
from render_share_image import render_share_image
from unify_finance_footer_markup import extract_footer

site=Path(sys.argv[1] if len(sys.argv)>1 else '_site')
config=json.loads((site/'site-settings.json').read_text())
if config.get('version')!=1:
    raise SystemExit('Unsupported site settings version')
base='https://www.neustart-immocheck.de/'
ASSET_VERSION='8.364'
share_name=render_share_image(config,site)
share_url=base+share_name
pages={'website':'','company':'unternehmen/','budget':'budget/','own':'eigennutzung/','rent':'vermietung/','flip':'fix-flip/','finance':'finanzierungsrechner/'}
content_routes={'settlement':'nebenkostenabrechnung/','prices':'preise/','why':'warum-immocheck/','about':'ueber-uns/','contact':'kontakt/','login':'anmelden/'}
content_nav=[('settlement','Mieterabrechnung'),('prices','Preise'),('why','Warum ImmoCheck?')]

class ContentSanitizer(HTMLParser):
    allowed={'section','article','header','footer','main','aside','details','summary','p','br','strong','small','b','em','i','u','s','ul','ol','li','a','blockquote','hr','div','span','h1','h2','h3','h4','h5','h6','table','caption','thead','tbody','tfoot','tr','th','td','img'}
    void={'br','hr','img'}
    blocked_tags={'script','style','iframe','object','embed','svg','math','template'}
    def __init__(self):
        super().__init__(convert_charrefs=True);self.out=[];self.blocked=0;self.icon_depth=0
    def handle_starttag(self,tag,attrs):
        if self.icon_depth:
            if tag=='svg':self.icon_depth+=1
            if tag=='path' and self.icon_depth==1:
                path=dict(attrs).get('d') or ''
                if re.fullmatch(r'[MmLlHhVvCcSsQqTtAaZz0-9,.\s+\-]+',path):
                    self.out.append('<path d="'+path+'"></path>')
            return
        if tag=='svg' and not self.blocked:
            self.icon_depth=1
            viewbox=dict(attrs).get('viewbox') or ''
            if not re.fullmatch(r'[0-9.\s]+',viewbox):viewbox='0 0 24 24'
            icon_class=dict(attrs).get('class') or ''
            class_attr=' class="'+html.escape(icon_class,quote=True)+'"' if icon_class else ''
            self.out.append('<svg'+class_attr+' viewBox="'+viewbox+'" aria-hidden="true" focusable="false">')
            return
        if tag in self.blocked_tags:self.blocked+=1;return
        if self.blocked or tag not in self.allowed:return
        safe=[]
        for key,value in attrs:
            if key in {'class','id','title','lang','dir','aria-label','aria-labelledby','aria-describedby','role'} and value:safe.append((key,value))
            elif tag=='details' and key=='open':safe.append(('open',''))
            elif tag in {'td','th'} and key in {'colspan','rowspan'} and re.fullmatch(r'[1-9]\d?',value or ''):safe.append((key,value))
            elif tag=='img' and key in {'src','alt','title','loading'}:
                if key=='src':
                    match=re.fullmatch(r'{{\s*media\.([a-f0-9-]{36})\s*}}',value or '',re.I)
                    item=config.get('mediaLibrary',{}).get(match.group(1),{}) if match else {}
                    if item.get('type')=='image':safe.extend([('src','/api/index.php?r=media&id='+item['id']),('data-nic-media-id',item['id'])])
                elif key=='alt' and value is not None:safe.append(('alt',value[:300]))
                elif key=='title' and value:safe.append(('title',value[:200]))
                elif key=='loading':safe.append(('loading','lazy'))
            elif tag=='a' and key=='href':
                href=(value or '').strip()
                if '{{company.email}}' in href:href='mailto:{{company.email}}'
                match=re.fullmatch(r'{{\s*media\.([a-f0-9-]{36})\s*}}',href,re.I)
                item=config.get('mediaLibrary',{}).get(match.group(1),{}) if match else {}
                if item.get('type')=='pdf':
                    safe.extend([('href','/api/index.php?r=media&id='+item['id']),('rel','noopener noreferrer'),('target','_blank')])
                elif re.match(r'^(https?://|mailto:|tel:|/(?!/))',href) and '\\' not in href:safe.extend([('href',href),('rel','noopener noreferrer')])
        self.out.append('<'+tag+''.join(' '+k+'="'+html.escape(v,quote=True)+'"' for k,v in safe)+'>')
    def handle_endtag(self,tag):
        if self.icon_depth:
            if tag=='svg':
                self.icon_depth-=1
                if not self.icon_depth:self.out.append('</svg>')
            return
        if tag in self.blocked_tags:self.blocked=max(0,self.blocked-1);return
        if not self.blocked and tag in self.allowed and tag not in self.void:self.out.append('</'+tag+'>')
    def handle_data(self,data):
        if not self.blocked and not self.icon_depth:self.out.append(html.escape(data))
    def fragment(self,value):
        self.feed(str(value or ''));result=''.join(self.out)
        for key,value in config.get('company',{}).items():result=result.replace('{{company.'+key+'}}',html.escape(str(value or '')))
        return result
# Publish a real PNG so Safari can fetch the icon before JavaScript runs.
apple=config.get('appleTouchIcon','')
if apple:
    if not isinstance(apple,str) or len(apple)>400000 or not re.fullmatch(r'data:image/png;base64,[A-Za-z0-9+/=]+',apple):
        raise SystemExit('Apple Touch Icon must be a PNG data URL')
    data=base64.b64decode(apple.split(',',1)[1],validate=True)
    if len(data)<24 or data[:8]!=b'\x89PNG\r\n\x1a\n' or data[12:16]!=b'IHDR' or struct.unpack('>II',data[16:24])!=(180,180):
        raise SystemExit('Apple Touch Icon must be a 180 x 180 PNG')
    (site/'apple-touch-icon.png').write_bytes(data)
else:
    shutil.copyfile('assets/apple-touch-icon.png',site/'apple-touch-icon.png')
columns_css='<link rel="stylesheet" href="/content-columns.css">'
shutil.copyfile('assets/content-columns.css',site/'content-columns.css')
root=(site/'index.html').read_text().replace('</head>',columns_css+'</head>',1)
# The base keeps calculator assets and the service worker on the root scope.
root=root.replace('<head>','<head>\n<base href="/">',1)
root_calculators=root
def indexed(key):
    # Logins and administration must never be indexable.
    if key in ('login','admin'):return False
    defaults={'impressum':False,'agbs':False,'datenschutz':False,'haftungsausschluss':False,'widerruf':False,'avv':False,'cookie-hinweis':False}
    value=config.get('seoIndexing',{}).get(key,defaults.get(key,True))
    return value if isinstance(value,bool) else defaults.get(key,True)

def metadata(key,path):
    c=config.get('content',{}).get(key,{})
    m=config.get('meta',{}).get(key,{})
    fallback=config.get('meta',{}).get('website',{})
    title=html.escape(str(c.get('seoTitle') or m.get('title') or fallback.get('title') or 'Neustart ImmoCheck'),quote=True)
    description=html.escape(str(c.get('metaDescription') or m.get('description') or fallback.get('description') or ''),quote=True)
    url=html.escape(base+path,quote=True)
    share_alt=html.escape(str(config.get('imageAlts',{}).get('sharing','Neustart ImmoCheck – Immobilien verstehen. Sicherer entscheiden.')),quote=True)
    robots='<meta name="robots" content="'+('index,follow' if indexed(key) else 'noindex,follow')+'">'
    return f'<title>{title}</title>\n{robots}<meta name="description" content="{description}">\n<link rel="canonical" href="{url}">\n<meta property="og:title" content="{title}">\n<meta property="og:description" content="{description}">\n<meta property="og:url" content="{url}">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Neustart ImmoCheck">\n<meta property="og:image" content="{share_url}">\n<meta property="og:image:type" content="image/jpeg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="{share_alt}">\n<meta name="twitter:image:alt" content="{share_alt}">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="{share_url}">\n<meta name="twitter:title" content="{title}">\n<meta name="twitter:description" content="{description}">'

def customize(s,key,path):
    s=re.sub(r'<html lang="de"([^>]*)>',lambda m:f'<html lang="de"{m[1]} data-nic-page="{key}">',s,count=1)
    s=re.sub(r'<title>.*?</title>',metadata(key,path),s,count=1,flags=re.S)
    icon=config.get('favicon','')
    if not (isinstance(icon,str) and len(icon)<=400000 and re.fullmatch(r'data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+',icon)):
        icon=f'/favicon-64.png?v={ASSET_VERSION}'
        icon_type='image/png'
    else:
        icon_type=icon[5:icon.find(';')]
    s=re.sub(r'<link[^>]*rel="(?:icon|shortcut icon)"[^>]*>', '', s, flags=re.I)
    s=s.replace('</head>',f'<link rel="icon" type="{icon_type}" href="{html.escape(icon,quote=True)}"></head>',1)
    outer=config.get('layout',{}).get('outerBackground','#F6F1E9')
    if not re.fullmatch(r'#[0-9a-fA-F]{6}',str(outer)):
        outer='#F6F1E9'
    critical=f'<style id="nic-critical-background">html,body{{min-height:100%;background:{outer}!important}}body:not(.nic-admin):not(.nic-embed){{background:{outer}!important}}</style>'
    s=s.replace('</head>',critical+'</head>',1)
    logo=config.get('websiteLogo','')
    if isinstance(logo,str) and len(logo)<=400000 and re.fullmatch(r'data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+',logo):
        s=re.sub(r'(<div class="brand-logo-wrap">).*?</svg>',lambda m:m[1]+'<img class="brand-logo" alt="'+html.escape(str(config.get('imageAlts',{}).get('websiteLogo','Neustart ImmoCheck – Immobilien-Kalkulatoren')),quote=True)+'" style="max-height:72px;object-fit:contain" src="'+html.escape(logo,quote=True)+'">',s,count=1,flags=re.S)
    website=str(config.get('company',{}).get('website','')).strip()
    if website and not urlparse(website).scheme:
        website='https://'+website
    parsed=urlparse(website)
    target=website if parsed.scheme in ('http','https') and parsed.hostname and not parsed.username and not parsed.password else base
    s=re.sub(r'(<div class="brand-logo-wrap">)(.*?)(</div>)',lambda m:m[1]+'<a class="nic-logo-link" href="'+html.escape(target,quote=True)+'">'+m[2]+'</a>'+m[3],s,count=1,flags=re.S)
    s=re.sub(r'<link\b(?=[^>]*\brel=[\"\']apple-touch-icon[\"\'])[^>]*>', '', s, flags=re.I)
    s=s.replace('</head>',f'<link rel="apple-touch-icon" sizes="180x180" type="image/png" href="/apple-touch-icon.png?v={ASSET_VERSION}"></head>',1)
    return s
home_content=config.get('content',{}).get('welcome',{})
home_title=html.escape(str(home_content.get('title') or 'Deine Immobilien. Klar gerechnet.'))
home_body=ContentSanitizer().fragment(home_content.get('description',''))
intro=Path('assets/homepage.html').read_text().replace('__HOME_TITLE__',home_title).replace('__HOME_BODY__',home_body)
style='''<style>.nic-home-intro{margin:24px 0;padding:28px 30px;border:1px solid #e2e9e5;border-radius:12px;background:#f6f1e9;color:#263b3a}.nic-home-copy{max-width:900px;margin:auto}.nic-home-intro h2:not([data-home-title]){margin:0;color:#075c55;font-size:26px}.nic-home-description{margin-top:10px;max-width:780px;line-height:1.55}.nic-eyebrow{margin:0 0 7px;color:#16867a;font-size:12px;font-weight:700;letter-spacing:.07em}.nic-home-actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:18px}.nic-home-actions a,.nic-home-actions button{display:inline-flex;min-height:44px;align-items:center;padding:10px 18px;border:1px solid #075c55;border-radius:12px;background:linear-gradient(135deg,#16867a,#075c55);color:#fff;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}.nic-home-actions a{background:#fff;color:#075c55}@media(max-width:600px){.nic-home-intro{padding:22px 18px}.nic-home-intro h2:not([data-home-title]){font-size:22px}.nic-home-actions{flex-direction:column}.nic-home-actions>*{justify-content:center}}</style>'''
root=root.replace('</head>',style+'<link rel="stylesheet" href="/homepage.css"></head>',1)
root=re.sub(r'<body\b([^>]*)>',lambda m:'<body'+(re.sub(r'class="([^"]*)"',lambda c:'class="'+c[1]+' nic-home-active"',m[1]) if 'class="' in m[1] else m[1]+' class="nic-home-active"')+'>',root,count=1)
root=re.sub(r'(<main\b[^>]*>)',lambda m:m[1]+intro,root,count=1)
home_meta=config.get('meta',{}).get('website',{})
home_header_title=str(home_content.get('headerTitle',''))
home_header_description=str(home_content.get('headerDescription',''))
root=re.sub(r'(<h1\b[^>]*id="heroTitle"[^>]*>).*?(</h1>)',lambda m:m[1]+html.escape(home_header_title)+m[2],root,count=1,flags=re.S)
root=re.sub(r'(<p\b[^>]*id="heroText"[^>]*>).*?(</p>)',lambda m:m[1]+html.escape(home_header_description)+m[2],root,count=1,flags=re.S)
def home_header_variant(match):
    variants=json.loads(match[2]);variants.append([home_header_title,home_header_description])
    return match[1]+json.dumps(variants,ensure_ascii=False).replace('<','\\u003c')+match[3]
root=re.sub(r'(<script type="application/json" id="nic-header-variants">)(.*?)(</script>)',home_header_variant,root,flags=re.S)
(site/'index.html').write_text(customize(root,'website',''))
for key in ['budget','own','rent','flip']:
    path=pages[key];folder=site/path;folder.mkdir(exist_ok=True)
    (folder/'index.html').write_text(customize(root_calculators,key,path))

# Crawlable information pages reuse the existing app shell, header, and footer.
# Content-page standard: one shared shell and footer; the white card grows to the footer on short pages and naturally scrolls with longer text.
content_style='''<style>
html,body{min-height:100%}
body{min-height:100vh}
/* All informational pages retain the same shared image header and typography. */
/* The old page-specific CSS can still hide informational heroes. Explicitly enable the shared hero. */
html[data-nic-page] body.nic-content-page>.app>.hero{display:block!important;visibility:visible!important}
body.nic-content-page>.app{min-height:100vh;display:flex;flex-direction:column;background:var(--nic-design-warm,#F6F1E9)!important}
body.nic-content-page>.app>main.nic-content-main{display:flex;flex-direction:column;flex:1;width:100%;max-width:1180px;box-sizing:border-box;margin:0 auto;padding:32px 20px 16px}
body.nic-content-page>.app>.bottom{display:none!important}
body.nic-content-page .nic-actions-above-footer{display:none!important}
.nic-content-card{flex:1;width:100%;max-width:980px;box-sizing:border-box;margin:0 auto;padding:32px;border:1px solid #e2e9e5;border-radius:16px;background:#fff}
.nic-content-card h1{margin:0 0 18px;color:#075c55;font-size:clamp(28px,4vw,42px);line-height:1.15}
.nic-content-card p{margin:12px 0}
@media(max-width:760px){body.nic-content-page>.app>main.nic-content-main{padding:24px 16px 16px}.nic-content-card{padding:24px 18px}}
</style>'''
login_activation='''<script>
window.addEventListener('DOMContentLoaded',function(){
 if(document.documentElement.dataset.nicPage!=='login')return;
 if(!window.NICAccess)return;
 window.NICAccess.init().then(function(){return window.NICAccess.login();}).catch(console.error);
});
</script>'''
footer_markup,_,_=extract_footer(root_calculators)
for key,path in content_routes.items():
    content=config.get('content',{}).get(key,{})
    title=html.escape(str(content.get('title') or key))
    body=ContentSanitizer().fragment(content.get('description',''))
    standard_header=True
    if key=='settlement':
        heading=html.escape(str(content.get('boxTitle') or title))
        article='<article id="nicContentView" class="nic-content-card"><h2>'+heading+'</h2><div>'+body+'</div></article>'
    else:
        article='<article class="nic-content-card">'+('' if standard_header else '<h1>'+title+'</h1>')+'<div>'+body+'</div></article>'
    def replace_existing_content_container(match):
        return '<main class="section nic-content-main">'+article+footer_markup+'</main>'
    page,count=re.subn(r'<main\b[^>]*>[\s\S]*?</main>',replace_existing_content_container,root_calculators,count=1)
    if count!=1:
        raise SystemExit('Could not replace the existing content container for '+key)
    # Informational pages inherit the calculator shell only for its shared
    # header/footer and external site components. Its legacy inline JavaScript
    # assumes calculator form fields exist (e.g. trades, finance, renovation).
    # Remove executable inline bootstraps entirely, but retain JSON/data
    # payloads used by shared external scripts.
    removed_scripts=[0]
    def omit_calculator_inline(match):
        opening=match.group(1)
        script_type=re.search(r'type\s*=\s*([^\s>]+)',opening,re.I)
        if script_type and script_type.group(1).strip(chr(34)+chr(39)).lower() not in (
            'text/javascript','application/javascript','module'
        ):
            return match.group(0)
        removed_scripts[0]+=1
        return ''
    page=re.sub(r'(<script\b(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(</script>)',
        omit_calculator_inline,page,flags=re.I)
    if not removed_scripts[0]:
        raise SystemExit('No calculator bootstrap scripts found on '+key)
    if standard_header:
        header_title=html.escape(str(content.get('headerTitle','')))
        header_description=html.escape(str(content.get('headerDescription','')))
        page=re.sub(r'(<h1\b[^>]*id="heroTitle"[^>]*>).*?(</h1>)',lambda m:m[1]+header_title+m[2],page,count=1,flags=re.S)
        page=re.sub(r'(<p\b[^>]*id="heroText"[^>]*>).*?(</p>)',lambda m:m[1]+header_description+m[2],page,count=1,flags=re.S)
    page=page.replace('</head>',content_style+'</head>',1)
    def mark_content_page(match):
        attrs=match.group(1)
        class_match=re.search(r'\bclass\s*=\s*(["\'])(.*?)\1',attrs)
        if class_match:
            classes=class_match.group(2).split()
            if 'nic-content-page' not in classes:classes.append('nic-content-page')
            if standard_header:classes.append('nic-standard-header-page')
            attrs=attrs[:class_match.start()]+'class="'+ ' '.join(classes)+'"'+attrs[class_match.end():]
        else:
            attrs+=' class="nic-content-page'+(' nic-standard-header-page' if standard_header else '')+'"'
        return '<body'+attrs+'>'
    page=re.sub(r'<body\b([^>]*)>',mark_content_page,page,count=1)
    if key=='login':page=page.replace('</body>',login_activation+'</body>',1)
    folder=site/path;folder.mkdir(exist_ok=True)
    (folder/'index.html').write_text(customize(page,key,path))

company=config.get('company',{})
groups=[('Anbieter',['name','legalForm']),('Vertreten durch',['representative']),('Anschrift',['street','postalCode','city','country']),('Kontakt',['email','website','phone','fax']),('Register',['registerType','registerCourt','registerNumber']),('Umsatzsteuer-ID',['vatId']),('Wirtschafts-ID',['businessId']),('Aufsichtsbehörde',['authority']),('Berufsrechtliche Angaben',['profession','professionalCountry','chamber','professionalRules']),('Kapitalangaben',['capital']),('Abwicklung / Liquidation',['liquidation']),('Audiovisuelle Mediendienste',['mediaState','mediaAuthority']),('Redaktionell verantwortlich',['editorialResponsible','editorialAddress']),('Verbraucherstreitbeilegung',['disputeResolution']),('Weitere Angaben',['additional'])]
parts=[]
for label,keys in groups:
    raw_values=([company.get('street'), ' '.join(' '.join(str(company.get(k,'')).split()) for k in ['postalCode','city'] if company.get(k)), company.get('country')] if label=='Anschrift' else [company.get(k) for k in keys])
    values=[html.escape(str(value)) for value in raw_values if value]
    if values:parts.append('<h2>'+label+'</h2><p>'+'\n'.join(values)+'</p>')
content=''.join(parts) or '<p>Die Anbieterangaben wurden noch nicht hinterlegt.</p>'
public='''<!doctype html><html lang="de"><head><base href="/"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Neustart ImmoCheck</title><link rel="icon" href="icon.svg"><style>body{margin:0;background:#f5f7fb;color:#172033;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.public-shell{max-width:760px;margin:auto;padding:24px 20px}header{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:35px}a{color:#1d4ed8}article{background:white;border:1px solid #e2e8f0;border-radius:20px;padding:28px}h1{font-size:30px;margin:0 0 24px}h2{font-size:18px;margin-top:26px}p{white-space:pre-line;overflow-wrap:anywhere}.public-footer{padding:24px 0;font-size:13px}.nic-social-links{display:flex;gap:15px;flex-wrap:wrap;margin-top:12px}</style><script src="site-settings.js" defer></script><link rel="stylesheet" href="statistics.css"><script src="statistics-core.js" defer></script><script src="statistics.js" defer></script><script src="site-integration.js" defer></script></head><body><div class="public-shell"><header><strong>Neustart ImmoCheck</strong><a href="./"><svg class="nic-direction-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5m7-7-7 7 7 7"/></svg> Zu den Kalkulatoren</a></header><main><article><h1>__TITLE__</h1><div id="companyContent">__CONTENT__</div></article></main><footer class="public-footer"><a href="unternehmen/">Unternehmen</a> · <a href="impressum/">Impressum</a></footer></div></body></html>'''
for path,title in [('unternehmen/','Unternehmen & Kontakt'),('impressum/','Impressum')]:
    folder=site/path;folder.mkdir(exist_ok=True)
    s=public.replace('</head>',columns_css+'</head>',1).replace('__TITLE__',title).replace('__CONTENT__',content)
    s=customize(s,'company',path)
    if path=='impressum/':
        s=re.sub(r'<meta name="robots" content="[^"]+">','<meta name="robots" content="'+('index,follow' if indexed('impressum') else 'noindex,follow')+'">',s,count=1)
    (folder/'index.html').write_text(s)
urls=[base+p for k,p in pages.items() if indexed(k)]+[base+p for k,p in content_routes.items() if indexed(k)]
if indexed('impressum'):urls.append(base+'impressum/')
(site/'robots.txt').write_text('User-agent: *\nDisallow: /api/\nDisallow: /admin/\nDisallow: /admin.html\nDisallow: /user-data/\nDisallow: /user-data.html\nSitemap: '+base+'sitemap.xml\n')
(site/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+html.escape(u)+'</loc></url>' for u in urls)+'</urlset>')
print('Settings metadata pages built: website, company, four calculators and six content pages')

for name in ('admin.css','admin-immobilien-abc.js','admin.js','legal-drafts.js'):
    shutil.copyfile(Path('assets')/name,site/name)
shutil.copyfile('assets/immobilien-abc.json',site/'immobilien-abc.json')
docs_dir=site/'docs'
docs_dir.mkdir(exist_ok=True)
shutil.copyfile('docs/README-Projektdokumentation.pdf',docs_dir/'README-Projektdokumentation.pdf')
admin=site/'admin.html'
admin_html=re.sub(r'<link\b(?=[^>]*\brel=[\"\']apple-touch-icon[\"\'])[^>]*>', '', admin.read_text(), flags=re.I)
admin_html=admin_html.replace('</head>','<link rel="apple-touch-icon" sizes="180x180" type="image/png" href="/apple-touch-icon.png"></head>',1)
download_href='/docs/README-Projektdokumentation.pdf'
if download_href not in admin_html:
    layout_start=admin_html.find('<section id="panel-layout"')
    social_start=admin_html.find('<section id="panel-social"',layout_start)
    layout_end=admin_html.rfind('</section>',layout_start,social_start)
    if layout_start<0 or social_start<0 or layout_end<0:
        raise SystemExit('Admin Layout insertion point missing')
    readme_card='<div class="form-card"><h3>Projektdokumentation</h3><p class="helper">Formeln, Berechnungsregeln, Standardwerte und der aktuelle Projektstand als PDF.</p><a class="button primary" href="/docs/README-Projektdokumentation.pdf" download="Neustart-ImmoCheck_Projektdokumentation.pdf">README als PDF herunterladen</a></div>'
    admin_html=admin_html[:layout_end]+readme_card+admin_html[layout_end:]
admin.write_text(admin_html.replace('</head>',columns_css+'</head>',1))


# Bundle verified Bundesbank monthly data on this same origin as a fallback for browsers
# that disallow cross-origin reads from the Bundesbank API.
def write_mortgage_rates():
    import urllib.request
    import csv
    import io
    from datetime import date
    try:
        values={}
        for name,code in [('five','I'),('ten','O')]:
            url=('https://api.statistiken.bundesbank.de/rest/data/BBIM1/'
                 'M.DE.B.A2C.'+code+'.R.A.2250.EUR.N?format=sdmx_csv&startPeriod='+str(date.today().year-11)+'-01')
            req=urllib.request.Request(url,headers={'Accept':'text/csv','User-Agent':'Neustart-ImmoCheck/1.0'})
            with urllib.request.urlopen(req,timeout=15) as response:
                raw=response.read().decode('utf-8-sig')
            lines=raw.splitlines()
            i=next((i for i,line in enumerate(lines) if 'TIME_PERIOD' in line and 'OBS_VALUE' in line),None)
            if i is None:
                raise ValueError('No SDMX CSV header for '+name+': '+raw[:250].replace('\n',' '))
            sample=lines[i]
            delimiter=';' if sample.count(';')>sample.count(',') else ','
            reader=csv.DictReader(io.StringIO('\n'.join(lines[i:])),delimiter=delimiter)
            rows={}
            for row in reader:
                month=str(row.get('TIME_PERIOD','')).strip().strip('"')
                value=str(row.get('OBS_VALUE','')).strip().strip('"')
                import re
                match=re.search(r'(20[0-9]{2}|19[0-9]{2})[-/]([01][0-9])',month)
                if match and value and value not in ('-','.'):
                    try:rows[match[1]+'-'+match[2]]=float(value.replace(',','.'))
                    except ValueError:pass
            if not rows:raise ValueError('No data for '+name+'; headers='+str(reader.fieldnames)+'; sample='+str(lines[i+1:i+4])[:350])
            values[name]=rows
        keys=sorted(set(values['five'])|set(values['ten']))
        points=[{'month':k,'five':values['five'].get(k),'ten':values['ten'].get(k)} for k in keys[-121:]]
        (site/'mortgage-rates.json').write_text(json.dumps({'source':'Deutsche Bundesbank BBIM1 SUD117 SUD118','series':points,'latest':keys[-1]},ensure_ascii=False))
        print('Bundesbank rate data bundled:',keys[-1],len(points))
    except Exception as err:
        raise SystemExit('Bundesbank-Daten konnten nicht eingelesen werden: '+str(err))

write_mortgage_rates()

