import json,zipfile,csv,io,hashlib
from collections import Counter,defaultdict
from shapely.geometry import shape,Point
from shapely import make_valid
from shapely.ops import transform,unary_union
from shapely.strtree import STRtree
from pyproj import Transformer
# Source HmbGVBl 41, 22.12.2026 pages 779/780, separate factual extraction tables.
rows=[
('Alsterdorf/Ohlsdorf',16.08,'Alsterdorf|Ohlsdorf'),
('Altes Land',11.47,'Cranz|Finkenwerder|Moorburg|Neuenfelde|Francop'),
('Altona/Bahrenfeld',18,'Altona-Altstadt|Altona-Nord|Bahrenfeld'),
('Altona-West',15.19,'Iserbrook|Rissen|Sülldorf'),
('City',20.58,'Hamburg-Altstadt|Neustadt|HafenCity|Hammerbrook'),
('Barmbek',16.54,'Barmbek-Nord|Barmbek-Süd|Dulsberg'),
('Bergedorf/Lohbrügge',14.68,'Bergedorf|Lohbrügge'),('Billstedt',14.14,'Billstedt'),
('Eimsbüttel',17.5,'Eimsbüttel|Hoheluft-West'),
('Elbvororte',18.2,'Blankenese|Groß Flottbek|Nienstedten|Othmarschen'),
('Eppendorf',19.05,'Eppendorf|Hoheluft-Ost'),
('Fuhlsbüttel/Langenhorn',15.11,'Fuhlsbüttel|Langenhorn'),
('Borgfelde/Hamm/Horn',14.93,'Hamm|Horn|Borgfelde'),
('Harburg',13.35,'Harburg|Heimfeld|Eißendorf|Langenbek|Marmstorf|Rönneburg|Sinstorf|Wilstorf|Neuland|Gut Moor'),
('Lokstedt/Stellingen',17.35,'Lokstedt|Stellingen'),
('Lurup/Osdorf',15.87,'Lurup|Osdorf'),
('Neugraben',13.3,'Neugraben-Fischbek|Hausbruch'),
('Niendorf',15.59,'Niendorf|Groß Borstel'),
('Östliche Alster',18.62,'Uhlenhorst|Winterhude'),
('Ottensen',19.64,'Ottensen'),('Rahlstedt',14.28,'Rahlstedt'),
('Schnelsen/Eidelstedt',15.04,'Schnelsen|Eidelstedt'),
('St. Georg/Hohenfelde',17.74,'St. Georg|Hohenfelde'),
('Steilshoop/Bramfeld',14.66,'Bramfeld|Steilshoop'),
('St. Pauli',18.45,'St. Pauli|Sternschanze'),
('Vier- und Marschlande',13.76,'Allermöhe|Neuallermöhe|Altengamme|Billwerder|Curslack|Kirchwerder|Moorfleet|Neuengamme|Ochsenwerder|Reitbrook|Spadenland|Tatenberg'),
('Wandsbek-Nord',15.61,'Bergstedt|Duvenstedt|Hummelsbüttel|Poppenbüttel|Lemsahl-Mellingstedt|Sasel|Volksdorf|Wellingsbüttel|Wohldorf-Ohlstedt'),
('Wandsbek-Mitte',15.29,'Eilbek|Marienthal|Wandsbek'),
('Wandsbek-Ost',14.86,'Farmsen-Berne|Jenfeld|Tonndorf'),
('Westliche Alster',19.69,'Harvestehude|Rotherbaum'),
('Wilhelmsburg',14.49,'Wilhelmsburg|Veddel|Rothenburgsort')
]
lookup={n:'hh-'+str(i+1) for i,(name,v,ds) in enumerate(rows) for n in ds.split('|')}
assert len(rows)==31 and sum(len(x[2].split('|')) for x in rows)==len(lookup)
trans=Transformer.from_crs(25832,3035,always_xy=True).transform
def load(zipname,member,key):
 j=json.loads(zipfile.ZipFile(zipname).read(member))
 groups=defaultdict(list)
 for f in j['features']:
  groups[str(f['properties'][key])].append(transform(trans,make_valid(shape(f['geometry']))))
 return {k:unary_union(v) for k,v in groups.items()}
plz=load('plz.zip','de_hh_up_postleitzahlen_EPSG_25832.json','plz')
district=load('alkis.zip','app_stadtteile_EPSG_25832.json','stadtteil_name')
assert set(lookup)<=set(district)
print('Unlisted Stadtteile', sorted(set(district)-set(lookup)))
pkeys=list(plz); dkeys=list(district); ptree=STRtree(list(plz.values()));dtree=STRtree(list(district.values()))
minx=min(g.bounds[0] for g in plz.values());maxx=max(g.bounds[2] for g in plz.values());miny=min(g.bounds[1] for g in plz.values());maxy=max(g.bounds[3] for g in plz.values())
weights=defaultdict(Counter)
z=zipfile.ZipFile('zensus.zip')
with z.open(next(n for n in z.namelist() if '100m-Gitter.csv' in n)) as f:
 for r in csv.DictReader(io.TextIOWrapper(f,encoding='utf-8-sig'),delimiter=';'):
  x,y=int(r['x_mp_100m']),int(r['y_mp_100m'])
  if not minx<=x<=maxx or not miny<=y<=maxy:continue
  try:w=int(r['AnzahlWohnungen'])
  except ValueError:continue
  if w<=0:continue
  point=Point(x,y)
  ps=ptree.query(point,predicate='within'); ds=dtree.query(point,predicate='within')
  if len(ps)!=1 or len(ds)!=1:continue
  key=lookup.get(dkeys[ds[0]]) if len(ds)==1 else None
  weights[pkeys[ps[0]]][key or 'unmapped']+=w
out={'state':'DE-HH','market':{'name':'Hamburger Mietwohnungsteilmärkte (HmbGVBl. 41/2026, Tabellen 3–4)','sourceId':'hamburg-market-2025','sourceUrl':'https://www.luewu.de/wp-content/uploads/2026/12/GVBL_HH_2026-41.pdf#page=14','license':'Amtliche Verordnungsbegründung (§ 5 Abs. 1 UrhG); nur dort publizierte aggregierte Zahlen, keine Inseratsdaten. Quellenangabe.','licenseUrl':'https://www.gesetze-im-internet.de/urhg/__5.html','publishedOn':'2026-12-22','periodStart':'2025-01-01','periodEnd':'2025-12-31','stock':'all','statistic':'mean','method':'2025 veröffentlichte Mittelwerte der Angebots-Nettokaltmieten ohne separate Neubau-/Bestandsabgrenzung. Quellen: empirica AG, GEWOS, Analyse & Konzepte, Statistisches Bundesamt. Keine Angebotsanzahl veröffentlicht.'},'geography':{'sourceId':'hamburg-lgv-2026','name':'Freie und Hansestadt Hamburg, LGV: PLZ- und ALKIS-Stadtteilgeometrien; Zensus 2022 Mietwohnungsraster','url':'https://suche.transparenz.hamburg.de/dataset/alkis-verwaltungsgrenzen-hamburg31','license':'Datenlizenz Deutschland – Namensnennung 2.0; Zensus 2022 mit Quellenangabe','licenseUrl':'https://www.govdata.de/dl-de/by-2-0','asOf':'2026-05-20','weightMethod':'Zensus 2022: Anzahl veröffentlichter Mietwohnungen je 100-m-Raster, Gittermittelpunkt in amtlicher PLZ und Stadtteil; kein Angebotsgewicht. Stadtteile nach amtlicher Tabelle 3 gruppiert.','weightUrl':'https://www.destatis.de/static/DE/zensus/gitterdaten/Durchschnittliche_Nettokaltmiete_und_Anzahl_der_Wohnungen.zip','postalUrl':'https://suche.transparenz.hamburg.de/dataset/postleitzahlen-hamburg3'},'markets':[{'id':'hh-'+str(i+1),'name':name,'value':value,'sampleCount':None} for i,(name,value,ds) in enumerate(rows)],'postal':[{'plz':p,'components':[{'id':k,'weight':v} for k,v in sorted(c.items()) if k!='unmapped'],'unmappedWeight':c.get('unmapped',0)} for p,c in sorted(weights.items()) if any(k!='unmapped' for k in c)],'inputSha256':{f:hashlib.sha256(open(f,'rb').read()).hexdigest() for f in ('law.pdf','plz.zip','alkis.zip','zensus.zip')}}
open('local.json','w').write(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('plz total',len(plz),'with data',len(out['postal']))
vals={a['id']:a['value'] for a in out['markets']}
for p in out['postal']:
 s=sum(c['weight'] for c in p['components']); v=sum(vals[c['id']]*c['weight'] for c in p['components'])/s
 if p['plz'] in ['20095','20249','21073','22081','22143','22587','21149','22459','22765','20457'] or p['unmappedWeight']>s*.1:print(p['plz'],round(v,2),s,p['unmappedWeight'],p['components'])
