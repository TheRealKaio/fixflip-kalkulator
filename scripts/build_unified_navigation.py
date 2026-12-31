"""Mount financing in the same document as the four existing calculators."""
from pathlib import Path
import json,re,sys,html
from build_calculator_explanations import templates, ROUTES
explanation_templates=templates(json.loads((Path(sys.argv[1] if len(sys.argv)>1 else '_site')/'site-settings.json').read_text()))
site=Path(sys.argv[1] if len(sys.argv)>1 else '_site')
finance=(site/'finanzierungsrechner/index.html').read_text()
source=Path('assets/financing.html').read_text()

body=re.search(r'(<section\b[^>]*><h2>1\. Finanzierung einstellen</h2>.*?)</main>',finance,re.S)
if not body:raise SystemExit('Finance content missing')
markup=body[1]

# Loan currency follows the shared input-unit pattern; preserve glossary links.
loan_label=re.compile(r'(<label\b[^>]*\bfor="loan"[^>]*>)(.*?)(</label>)',re.S)
if len(loan_label.findall(markup))!=1:raise SystemExit('Expected one loan caption')
markup=loan_label.sub(lambda m:m[1]+m[2].replace('(€)','').rstrip()+m[3],markup,count=1)
loan_input=re.compile(r'<input\b[^>]*\bid="loan"[^>]*>')
if len(loan_input.findall(markup))!=1:raise SystemExit('Expected one loan input')
markup=loan_input.sub(lambda m:'<div class="input-wrap">'+m[0]+'<span class="unit" aria-hidden="true">€</span></div>',markup,count=1)
markup=markup.replace('<div class="grid">','<div class="grid finance-result-grid">',1)
markup=markup.replace('<h3>Anschlussfinanzierung</h3>','<h3 class="finance-h2-equivalent">Anschlussfinanzierung</h3>')
markup=markup.replace('<h3>Hypothekenzinsen – 10 Jahre</h3>','<h3 class="finance-h2-equivalent">Hypothekenzinsen – 10 Jahre</h3>')
def namespace_finance_ids(source):
 ids=re.findall(r'\bid="([^"]+)"',source)
 if len(ids)!=len(set(ids)):raise SystemExit('Duplicate finance IDs before namespacing')
 mapping={value:'nicFinance-'+value for value in ids}
 for old,new in mapping.items():
  source=re.sub(r'\bid="'+re.escape(old)+r'"', 'id="'+new+'" data-finance-id="'+old+'"', source)
 for attr in ('for','aria-describedby','aria-labelledby','aria-controls','aria-owns'):
  source=re.sub(r'\b'+attr+r'="([^"]+)"',lambda m:attr+'="'+ ' '.join(mapping.get(token,token) for token in m[1].split())+'"',source)
 return source
actions=re.search(r'<div class="bottom">(.*?)</footer>',source,re.S)[0].split('<footer')[0]
script=re.search(r'<script>\s*\(function\(\)\{\'use strict\';(.*?)window.addEventListener\(\'DOMContentLoaded\'',source,re.S)[1]
script=script[:script.rfind('})();')]
script=re.sub(r"document.querySelectorAll\('\.menu.*?\n",'',script,count=1)
script=script.replace('document.getElementById(id)', "root.querySelector('[data-finance-id=\"'+id+'\"]')")
# Presentation only: update formatted loan display after native calculation.
script=script.replace('function calculate(){','function calculate(){globalThis.NICCalculatorFieldDisplay?.schedule();',1)
# Financing consumes the existing shared reference, not its historical chart series.
script=script.replace('interest:4.01','interest:(window.NICReferenceInterest?.rate??4.0)')
script=script.replace('let currentRate=4.01','let currentRate=window.NICReferenceInterest?.rate??4.0')
script=script.replace("if(latest[key]){$('interest').value=", "if(latest[key]){localStorage.setItem('nic_financing_interest_manual_v1','1');$('interest').value=")
script+="""
function applyReferenceRate(rate){
 if(!Number.isFinite(rate))return;
 currentRate=rate;
 if(localStorage.getItem('nic_financing_interest_manual_v1')!=='1'){
  $('interest').value=rate;calculate();
 }
}
window.addEventListener('nic-reference-interest',event=>applyReferenceRate(event.detail.rate));
applyReferenceRate(window.NICReferenceInterest?.rate??4.0);
"""
finance_component_css='#nicFinanceModule{min-width:0}#nicFinanceModule .bottom{display:none!important}#nicFinanceModule .chart{width:100%;height:auto;display:block}#nicFinanceModule .legend{display:flex;flex-wrap:wrap;gap:12px;margin:10px 0;color:var(--muted,#64748b)}#nicFinanceModule .swatch{display:inline-block;width:16px;height:3px;vertical-align:middle;margin-right:4px;background:#0d9488}#nicFinanceModule .swatch.ten{background:#6366f1}#nicFinanceModule .swatch.yours{background:#ea580c;height:4px}#nicFinanceModule .refinance-grid{margin:12px 0}#nicFinanceModule .refinance-grid .kpi{display:flex;flex-wrap:wrap;align-content:flex-start;column-gap:.3em;row-gap:.18em}#nicFinanceModule .refinance-grid .kpi:nth-child(2){background:#fef3c7;border-color:#f59e0b}#nicFinanceModule .refinance-grid .kpi:nth-child(2) strong,#nicFinanceModule .refinance-grid .kpi:nth-child(2) span{color:#78350f}#nicFinanceModule .refinance-grid .kpi:nth-child(3){background:#fee2e2;border-color:#f87171}#nicFinanceModule .refinance-grid .kpi:nth-child(3) strong,#nicFinanceModule .refinance-grid .kpi:nth-child(3) span{color:#7f1d1d}#nicFinanceModule .mini.refinance-note{color:#94a3b8;font-weight:400}#nicFinanceModule .refinance-slider output{color:#2463e6}#nicFinanceModule .refinance-slider input{accent-color:#2463e6}#nicFinanceModule .rate-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#nicFinanceModule .rate-actions button{display:block;width:100%;height:auto;min-height:50px;padding:10px 12px;font-weight:650;line-height:1.35;color:var(--ink,#172033);background:#fff;white-space:normal;overflow-wrap:break-word;text-align:center;opacity:1}#nicFinanceModule .rate-actions button:disabled{opacity:.55}#nicFinanceModule .rate-actions button:not(:disabled){cursor:pointer}@media(max-width:420px){#nicFinanceModule .rate-actions{grid-template-columns:1fr}}';
finance_component_css += '#nicFinanceModule .card .budget-transfer-notice{position:fixed!important;z-index:2000!important;top:calc(env(safe-area-inset-top,0px) + 88px)!important;left:max(16px,env(safe-area-inset-left,0px))!important;right:max(16px,env(safe-area-inset-right,0px))!important;width:auto;max-width:none;box-sizing:border-box;margin:0!important;padding:10px 14px;border:1px solid var(--nic-highlight-bg,#fde68a);border-radius:12px;background:var(--nic-highlight-bg,#fde68a);color:var(--ink,#172033);font-size:var(--nic-subtext-font-size,14px);font-weight:650;line-height:1.4;text-align:center;box-shadow:0 8px 24px rgba(15,23,42,.2)}#nicFinanceModule .budget-transfer-notice[hidden]{display:none!important}@media(min-width:701px){#nicFinanceModule{container-type:inline-size}#nicFinanceModule .card .budget-transfer-notice{width:100cqi;margin-inline:auto!important}}';
finance_result_grid_css=".grid:has(> .kpi),.refinance-grid{display:grid!important;grid-auto-flow:row!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(190px,calc(25% - 9px))),1fr))!important;gap:11px!important}.grid:has(> .kpi)>.kpi,.refinance-grid>.kpi{min-width:0}@media(min-width:701px){.refinance-grid:has(>:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))!important}.grid:has(> .kpi):has(>:nth-child(5):last-child),.grid:has(> .kpi):has(>:nth-child(6):last-child){grid-template-columns:repeat(3,minmax(0,1fr))!important}.grid:has(> .kpi):has(>:nth-child(8):last-child){grid-template-columns:repeat(4,minmax(0,1fr))!important}}@media(max-width:1000px),(hover:none){.grid:has(> .kpi),.refinance-grid{grid-template-columns:minmax(0,1fr)!important}}";
finance_result_grid_css += '#nicFinanceModule .card>h2,#nicFinanceModule .card .finance-h2-equivalent{font-size:var(--nic-h2-font-size,20px)!important;font-weight:700!important;color:var(--ink,#172033)!important;line-height:1.2!important}#nicFinanceModule .card>h3{font-size:var(--nic-body-font-size,16px)!important;font-weight:700!important;color:var(--ink,#172033)!important;line-height:1.35!important}#nicFinanceModule .field label,#nicFinanceModule .slots{font-size:var(--nic-body-font-size,16px)!important;color:var(--ink,#172033)!important}#nicFinanceModule .rangehead,#nicFinanceModule .rangehead label,#nicFinanceModule .rangehead output{font-size:var(--nic-subtext-font-size,14px)!important;line-height:1.5!important;color:var(--ink,#172033)!important}#nicFinanceModule .field label,#nicFinanceModule .rangehead,#nicFinanceModule .rangehead label,#nicFinanceModule .rangehead output{font-weight:700!important}#nicFinanceModule .field input:not([type=range]),#nicFinanceModule .field select,#nicFinanceModule .field textarea,#nicFinanceModule .buttons button{font-size:var(--nic-body-font-size,16px)!important}#nicFinanceModule .kpi>span:first-child{font-size:var(--nic-subtext-font-size,14px)!important;line-height:1.5!important}#nicFinanceModule .kpi>span:not(:first-child){font-size:var(--nic-hint-font-size,12px)!important;line-height:1.5!important}#nicFinanceModule .kpi>strong{font-size:var(--nic-body-font-size,16px)!important;font-weight:700!important}#nicFinanceModule .mini,#nicFinanceModule .status,#nicFinanceModule .legend,#nicFinanceModule .source{font-size:var(--nic-hint-font-size,12px)!important;line-height:1.5!important}#nicFinanceModule .chart text{font-size:calc(var(--nic-subtext-font-size,14px) * var(--nic-chart-text-scale,1))!important;font-family:var(--nic-body-font-family,system-ui,sans-serif)!important}';

finance_result_grid_css += '@media(min-width:701px){#nicFinanceModule .grid:has(> .kpi):has(>:nth-child(7):last-child),#nicFinanceModule .refinance-grid:has(>:nth-child(7):last-child){grid-template-columns:repeat(4,minmax(0,1fr))!important}#nicFinanceModule .grid:has(> .kpi):has(>:nth-child(9):last-child),#nicFinanceModule .refinance-grid:has(>:nth-child(9):last-child){grid-template-columns:repeat(3,minmax(0,1fr))!important}}';
finance_result_grid_css += '@media(min-width:701px){#nicFinanceModule .grid:has(> .kpi):has(>:nth-child(4):last-child){grid-template-columns:repeat(2,minmax(0,1fr))!important}}';
finance_result_grid_css += '#nicFinanceModule .grid.finance-result-grid:has(> .kpi){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-auto-flow:row!important}#nicFinanceModule .grid.finance-result-grid>.kpi{grid-column:auto!important}'
finance_result_grid_css += '@media(max-width:700px),(hover:none){#nicFinanceModule .grid.finance-result-grid:has(> .kpi){grid-template-columns:minmax(0,1fr)!important}}';
finance_result_grid_css += '#nicFinanceModule .refinance-slider .rangehead>*{font-size:var(--nic-subtext-font-size,14px)!important;line-height:1.5!important}';
finance_result_grid_css += '#nicFinanceModule .finance-result-grid>.kpi{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:.35em!important}#nicFinanceModule .finance-result-grid>.kpi>span,#nicFinanceModule .finance-result-grid>.kpi>strong{display:block!important;width:100%;margin:0!important}';
slider_layout=re.search(r"/\* Refinance slider layout start \*/(.*?)/\* Refinance slider layout end \*/",source,re.S)
if not slider_layout:raise SystemExit("Refinance slider layout missing")
finance_result_grid_css += slider_layout[1]
financeMarkup=namespace_finance_ids(markup+actions);
factory='function createFinance(host){const root=host;root.classList.add("nic-finance-module");root.innerHTML='+json.dumps('<style>'+finance_component_css+finance_result_grid_css+'</style>'+financeMarkup)+';\n'+script+'\nreturn root;}\n'
registry=json.loads(Path('assets/calculators.json').read_text())
calculators=registry['calculators']
if len(calculators)!=5 or len({item['id'] for item in calculators})!=5 or len({item['path'] for item in calculators})!=5:
 raise SystemExit('Expected five unique calculator IDs and routes')
nav=Path('assets/unified-calculator-navigation.js').read_text().replace('/* FINANCE_MODULE */',factory)
nav=nav.replace("''/* HOME_MARKUP */",json.dumps(Path('assets/homepage.html').read_text()))
nav=nav.replace('/* EXPLANATION_MODULE */',Path('assets/calculator-explanations.js').read_text().replace('/* EXPLANATION_TEMPLATES */','const explanationTemplates='+json.dumps(explanation_templates,ensure_ascii=False).replace('<',r'\u003c')+';'))
import shutil
shutil.copyfile('assets/homepage.css',site/'homepage.css')
shutil.copyfile('assets/initial-layout.js',site/'initial-layout.js')
shutil.copyfile('assets/desktop-density.css',site/'desktop-density.css')
shutil.copyfile('assets/calculator-explanations.css',site/'calculator-explanations.css')
nav=nav.replace('/* CALCULATOR_REGISTRY */','const calculators='+json.dumps(calculators)+';')
(site/'calculators.json').write_text(json.dumps(registry,ensure_ascii=False,indent=2)+'\n')
# Finance shares the same loaded controller and initialization scope as all modes.
(site/'calculator-navigation.js').write_text(nav)
# Remove obsolete split bundles if rebuilding an existing output directory.
for obsolete in site.glob('calculator-finance*.js'):obsolete.unlink()
# Direct finance URLs boot the identical application, with finance selected.
base=(site/'index.html').read_text().replace(' nic-home-active','').replace('class="nic-home-active"','class=""')
# The homepage contains nested sections; remove its complete balanced element.
from unify_finance_footer_markup import FooterParser
class HomeParser(FooterParser):
 def handle_starttag(self,tag,attrs):
  home=any(k=='id' and v=='nic-home-intro' for k,v in attrs)
  attrs=[(k,v) for k,v in attrs if not(home and k=='class')]
  if home:attrs.append(('class','footer-note'))
  elif any(k=='class' and v and 'footer-note' in v.split() for k,v in attrs):
   attrs=[(k,'' if k=='class' else v) for k,v in attrs]
  super().handle_starttag(tag,attrs)
home=HomeParser(base);home.feed(base)
if home.start is not None and home.end is not None:base=base[:home.start]+base[home.end:]

# Direct information URLs boot the complete shared application as well.
# Retain their static SEO metadata and rendered article for direct visits/crawlers.
shared=base
for content_key,slug in [('settlement','nebenkostenabrechnung'),('prices','preise'),('why','warum-immocheck')]:
 destination=site/slug/'index.html'
 old=destination.read_text()
 article=re.search(r'<article\b[^>]*class="nic-content-card(?: [^"]*)?"[^>]*>(.*?)</article>',old,re.S)
 if not article:raise SystemExit('Content article missing: '+slug)
 document=shared
 document=re.sub(r'data-nic-page="[^"]+"','data-nic-page="'+content_key+'"',document,count=1)
 document=re.sub(r'<body\b([^>]*)>',lambda m:'<body'+m[1]+' class="nic-content-active nic-standard-header-page">' if 'class=' not in m[1] else '<body'+re.sub(r'class="([^"]*)"',lambda c:'class="'+c[1]+' nic-content-active nic-standard-header-page"',m[1])+'>',document,count=1)
 document=re.sub(r'(<main\b[^>]*>)',lambda m:m[1]+'<article id="nicContentView" class="nic-content-card">'+article[1]+'</article>',document,count=1)
 for pattern in [r'<title>.*?</title>',r'<link rel="canonical"[^>]*>',r'<meta (?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>']:
  metadata=re.findall(pattern,old,re.S)
  document=re.sub(pattern,'',document,flags=re.S)
  document=document.replace('</head>',''.join(metadata)+'</head>',1)
 for tag,identifier in [('h1','heroTitle'),('p','heroText')]:
  pattern=r'(<'+tag+r'\b[^>]*id="'+identifier+r'"[^>]*>).*?(</'+tag+'>)'
  heading=re.search(pattern,old,re.S)
  if heading:document=re.sub(pattern,lambda m:heading[0],document,count=1,flags=re.S)
 destination.write_text(document)

base=re.sub(r'data-nic-page="[^"]+"','data-nic-page="finance"',base,count=1)
for pattern in [r'<title>.*?</title>',r'<link rel="canonical"[^>]*>',r'<meta (?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>']:
 old=re.findall(pattern,finance,re.S)
 if old:
  base=re.sub(pattern,'',base,flags=re.S)
  base=base.replace('</head>',''.join(old)+'</head>',1)
base=base.replace('!["budget","own","flip"].includes(document.documentElement.dataset.nicPage)', '!["budget","own","flip","finance"].includes(document.documentElement.dataset.nicPage)')
(site/'finanzierungsrechner/index.html').write_text(base)
print('Unified five-calculator document and financing module built')
# The unified controller owns route startup and remembered selections. Remove
# the earlier build stage's inline bootstrap from the final application.
legacy_start='<script>'+Path('assets/calculator-start.js').read_text()+'</script>'
for page in site.rglob('*.html'):
 s=page.read_text()
 s=s.replace(legacy_start,'')
 if 'nic-published-settings' in s and re.search(r'class="[^"]*\bapp\b',s) and 'initial-layout.js' not in s:
  s=s.replace('<head>','<head><script src="/initial-layout.js"></script>',1)
 s=re.sub(r'<script\b[^>]*src="[^"]*calculator-finance(?:\.[a-f0-9]{16})?\.js"[^>]*>\s*</script>','',s)
 # The legacy calculator code can re-run after a route change or a reset.
 # Remove its hard-coded header writes from the final shared application.
 if 'function updateDealTypeUI(){' in s:
  for target in ['heroTitle','heroText']:
   pattern=r'  if\(\$\("'+target+r'"\)\)\{\n.*?\n  \}\n'
   s,count=re.subn(pattern,'',s,count=1,flags=re.S)
   if count!=1:raise SystemExit('Legacy header update missing: '+str(page)+' '+target)
  s=re.sub(r'^ +if\(hero(?:Title|Text)\) hero(?:Title|Text)\.[^\n]+\n','',s,flags=re.M)
 if 'async function initializeReferenceInterest()' in s:
  anchor='const value=(Math.round(rate*100)/100).toFixed(2);'
  if s.count(anchor)!=1:raise SystemExit('Shared interest initializer must occur once: '+str(page))
  snapshot_anchor='if(!restored) initializeModeDefaults(mode);'
  if s.count(snapshot_anchor)!=1:raise SystemExit('Mode snapshot initializer missing: '+str(page))
  s=s.replace(snapshot_anchor,snapshot_anchor+'\n    if(window.NICReferenceInterest&&localStorage.getItem("ff_interest_manual")!=="1")document.getElementById("interest").value=window.NICReferenceInterest.rate.toFixed(2);',1)
  s=s.replace('async function initializeReferenceInterest(){','async function initializeReferenceInterest(){\n  installFinancingManualOverrideTracking();',1)
  # Read the manual flags after the request, including edits made while it loads.
  for flag,key in [('mainManual','ff_interest_manual'),('budgetManual','ff_budget_interest_manual'),('rentalManual','ff_rent_interest_manual')]:
   s=s.replace('if(!'+flag+' &&', 'if(localStorage.getItem("'+key+'")!=="1" &&')
  s=s.replace('  initializeRepaymentDefaults();\n  installFinancingManualOverrideTracking();', '  window.NICReferenceInterest={rate:Number(value),source:localStorage.getItem("ff_reference_interest_source")};\n  window.dispatchEvent(new CustomEvent("nic-reference-interest",{detail:window.NICReferenceInterest}));\n  initializeRepaymentDefaults();\n  installFinancingManualOverrideTracking();',1)
 def variants(match):
  items=json.loads(match[2])
  config=json.loads((site/'site-settings.json').read_text())
  home=config.get('meta',{}).get('website',{})
  # Only the bounded, editable headers contribute to responsive measurements.
  headers=[[entry.get('headerTitle',''),entry.get('headerDescription','')] for entry in config.get('content',{}).values()]
  items=[pair for pair in headers if any(pair)]
  return match[1]+json.dumps(items,ensure_ascii=False).replace('<','\\u003c')+match[3]
 s=re.sub(r'(<script type="application/json" id="nic-header-variants">)(.*?)(</script>)',variants,s,flags=re.S)
 if 'homepage.css' not in s:s=s.replace('</head>','<link rel="stylesheet" href="/homepage.css"></head>',1)
 key=next((item['id'] for item in calculators if page==site/item['path'].strip('/')/'index.html'),'home' if page==site/'index.html' else next((key for key,slug in [('settlement','nebenkostenabrechnung'),('prices','preise'),('why','warum-immocheck'),('about','ueber-uns'),('contact','kontakt'),('login','anmelden')] if page==site/slug/'index.html'),'budget'))
 header_key='welcome' if key=='home' else key
 header_config=json.loads((site/'site-settings.json').read_text()).get('content',{}).get(header_key,{})
 if header_config and 'id="heroTitle"' in s:
  for tag,identifier,name in [('h1','heroTitle','headerTitle'),('p','heroText','headerDescription')]:
   pattern=r'(<'+tag+r'\b[^>]*id="'+identifier+r'"[^>]*>).*?(</'+tag+'>)'
   s=re.sub(pattern,lambda m:m[1]+html.escape(header_config.get(name,''))+m[2],s,count=1,flags=re.S)
 s=re.sub(r'<html\b', '<html data-calculator="'+key+'"',s,count=1)
 s=re.sub(r'calculator-navigation\.[a-f0-9]{16}\.js','calculator-navigation.js',s)
 # Keep inactive calculator form copy out of information pages' initial HTML.
 # Restore the shared controls synchronously before legacy inline initialization,
 # preserving IDs, event handlers and same-document navigation to calculators.
 if page.parent.name in {'nebenkostenabrechnung','preise','warum-immocheck'}:
  main=re.search(r'(<main\b[^>]*>)(.*?)(</main>)',s,re.S)
  article=re.search(r'<article id="nicContentView"[^>]*>.*?</article>',main[2],re.S)
  if not article:raise SystemExit('Missing static content article: '+str(page))
  controls=main[2][:article.start()]+main[2][article.end():]
  bundle='content-calculator-controls.js'
  payload='document.currentScript.insertAdjacentHTML("beforebegin",'+json.dumps(controls).replace('<','\\u003c')+');\n'
  target=site/bundle
  if target.exists() and target.read_text()!=payload:raise SystemExit('Information routes must share identical calculator controls')
  target.write_text(payload)
  s=s[:main.start()]+main[1]+article[0]+'<script src="/'+bundle+'"></script>'+main[3]+s[main.end():]
 # Informational routes now share the same visible hero; never blank their
 # prerendered title and description after build_settings_pages creates them.
 for explanation_key,slug in ROUTES.items():
  if explanation_key!='settlement' and page==site/slug/'index.html':
   s=re.sub(r'(<main\b[^>]*>)',lambda m:m[1]+explanation_templates[explanation_key],s,count=1)
 if 'calculator-explanations.css' not in s:s=s.replace('</head>','<link rel="stylesheet" href="/calculator-explanations.css"></head>',1)
 if 'desktop-density.css' not in s:s=s.replace('</head>','<link rel="stylesheet" href="/desktop-density.css"></head>',1)
 # Rename navigation-only labels in prerendered HTML; leave SEO headlines and paths intact.
 s=s.replace('>Eigenheim &amp; Eigennutzung<','>Eigenheim<').replace('>Eigenheim & Eigennutzung<','>Eigenheim<')
 page.write_text(s)
