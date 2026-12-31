#!/usr/bin/env python3
"""Normalize licensed BBSR 31.12.2025 municipal region types for source targeting."""
import collections,csv,gzip,hashlib,io,json,sys
from pathlib import Path
import openpyxl
f,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
w=openpyxl.load_workbook(f,read_only=True,data_only=True)
assert any('Datenlizenz Deutschland – Namensnennung – Version 2.0' in str(r[0]) for r in w['Nutzungshinweise'].values)
rows=iter(w['Gemeindereferenz (inkl. Kreise)'].values);h=next(rows);next(rows)
idx={k:h.index(k) for k in ('GEM2025','GEM_NAME','bev25','GTD2025','GEB2025','GGR2025','GGR_NAME','FUA2025','FUA_NAME')}
def value(r,k):return r[idx[k]]
items=[];regions=collections.defaultdict(lambda:dict(population=0,zones=collections.Counter(),centers=[]))
for r in rows:
 ags=str(value(r,'GEM2025')).zfill(8);pop=int(value(r,'bev25') or 0);zone=int(value(r,'GEB2025'));typ=int(value(r,'GTD2025'))
 rid=str(value(r,'GGR2025')).zfill(9) if zone else ''
 assert len(ags)==8 and ags.isdigit() and zone in range(5) and typ in (11,12,21,22,30,40,50)
 items.append([ags,pop,typ,zone,rid,str(value(r,'FUA2025') or '')])
 if rid:
  a=regions[rid];a['name']=value(r,'GGR_NAME');a['population']+=pop;a['zones'][str(zone)]+=1
  if zone==1:a['centers'].append({'ags':ags,'name':value(r,'GEM_NAME'),'population':pop})
assert len({r[0] for r in items})==len(items)==10949 and len(regions)==48
items.sort();buf=io.StringIO();writer=csv.writer(buf,lineterminator='\n');writer.writerow(['ags','population','municipality_type','urban_region_zone','urban_region_id','functional_urban_area']);writer.writerows(items)
with (out/'municipalities-2025.csv.gz').open('wb') as file:
 with gzip.GzipFile(filename='',fileobj=file,mode='wb',mtime=0) as g:g.write(buf.getvalue().encode())
summary={'source':'Bundesinstitut für Bau-, Stadt- und Raumforschung: Laufende Raumbeobachtung des BBSR','sourceUrl':'https://www.bbsr.bund.de/BBSR/DE/forschung/raumbeobachtung/Raumabgrenzungen/downloads/download-referenzen.html','download':'https://www.bbsr.bund.de/BBSR/DE/forschung/raumbeobachtung/Raumabgrenzungen/downloads/raumgliederungen-referenzen-2025.xlsx?__blob=publicationFile&v=3','asOf':'2025-12-31','publishedOn':'2026-09-11','license':'Datenlizenz Deutschland – Namensnennung – Version 2.0','licenseUrl':'https://www.govdata.de/dl-de/by-2-0','inputSha256':hashlib.sha256(f.read_bytes()).hexdigest(),'normalizedSha256':hashlib.sha256((out/'municipalities-2025.csv.gz').read_bytes()).hexdigest(),'municipalities':len(items),'zones':dict(collections.Counter(str(r[3]) for r in items)),'citiesPopulationAtLeast50000':sum(r[1]>=50000 for r in items),'citiesPopulationAtLeast100000':sum(r[1]>=100000 for r in items),'regionCount':len(regions),'regions':[{'id':k,**v} for k,v in sorted(regions.items(),key=lambda x:-x[1]['population'])],'zoneDefinitions':{'0':'außerhalb Großstadtregion','1':'Zentrum','2':'Ergänzungsgebiet','3':'engerer Pendlerverflechtungsbereich','4':'weiterer Pendlerverflechtungsbereich'}}
(out/'summary-2025.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
print(summary['municipalities'],summary['zones'],summary['citiesPopulationAtLeast50000'],summary['citiesPopulationAtLeast100000'],summary['regionCount'])
print([(x['name'],x['population'],sum(x['zones'].values())) for x in summary['regions'][:16]])
