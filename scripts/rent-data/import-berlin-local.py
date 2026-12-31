import json,openpyxl,re,collections,hashlib,pathlib
root=pathlib.Path('.'); a=json.loads((root/'aggregate.json').read_text()); w=openpyxl.load_workbook(root/'ibb.xlsx',read_only=True,data_only=True)
markets=[]; districts={}; plrs={}; allplrs=set(); missing={};
for row in list(w['Bezirksdaten_2025'].values)[10:]:
 n,name,median,count,mean=row[1],row[2],row[4],row[6],row[8]
 if not isinstance(n,int):continue
 assert isinstance(count,int) and count>=21 and isinstance(mean,(int,float)) and mean>0
 key=f'{n:02d}'; ident=f'BE-BEZ-{key}'; districts[key]=ident
 markets.append(dict(id=ident,name=f'Bezirk {name} (Rückfallwert)',value=mean,sampleCount=count))
assert len(districts)==12
for r in list(w['Planungsräume_2025'].values)[10:]:
 plr,name,median,count,mean=r[1],r[2],r[4],r[6],r[8]
 if not isinstance(plr,str) or not re.fullmatch(r'\d{8}',plr): continue
 assert plr not in allplrs and plr[:2] in districts; allplrs.add(plr)
 if not isinstance(count,int) or count<21:
  missing[plr]=count;continue
 assert isinstance(mean,(int,float)) and mean>0
 ident=f'BE-PLR-{plr}'; plrs[plr]=ident
 markets.append(dict(id=ident,name=f'Planungsraum {name}',value=mean,sampleCount=count))
assert len(allplrs)==542 and len(plrs)==434,(len(allplrs),len(plrs))
components=collections.defaultdict(collections.Counter); unmapped=collections.Counter(); fallback=0; unknownLOR=collections.Counter(); valid=0
for zip,plr,bez,count in a['counts']:
 valid+=count
 if plr in plrs and plr[:2]==bez: components[zip][plrs[plr]]+=count
 elif bez in districts:
  components[zip][districts[bez]]+=count;fallback+=count
  if plr not in allplrs:unknownLOR[plr or 'missing']+=count
 else:unmapped[zip]+=count
assert sum(sum(x.values()) for x in components.values())+sum(unmapped.values())==valid
postal=[dict(plz=p,components=[dict(id=i,weight=n) for i,n in sorted(components[p].items())],unmappedWeight=unmapped[p]) for p in sorted(set(components)|set(unmapped))]
assert all(p['components'] for p in postal)
markt={m['id']:m for m in markets}; samples=[]
for p in postal:
 if p['plz'] in ['10115','10117','10178','10405','12043','12679','13585','14163']:
  num=sum(markt[c['id']]['value']*c['weight'] for c in p['components']);den=sum(c['weight'] for c in p['components']);samples.append([p['plz'],round(num/den,2),den,[(markt[c['id']]['name'],c['weight']) for c in sorted(p['components'],key=lambda x:-x['weight'])][:3]])
market={'name':'Investitionsbank Berlin / IBB Wohnungsmarktbericht 2025; VALUE Marktdatenbank; Berechnungen RegioKontext GmbH','sourceId':'ibb-berlin-wmb-2025','sourceUrl':'https://www.ibb.de/de/ueber-uns/publikationen/wohnungsmarktbericht/2025.html','license':'CC BY 4.0 International (IBB, ausgewiesene Lizenz der veröffentlichten Werke; Quellenangabe und Kennzeichnung eigener Verarbeitung)','licenseUrl':'https://creativecommons.org/licenses/by/4.0/','publishedOn':'2026-03-06','periodStart':'2025-01-01','periodEnd':'2025-12-31','stock':'all','statistic':'mean','method':'Arithmetische Mittel der veröffentlichten Angebots-Nettokaltmieten (alle inserierten Mietwohnungen, keine getrennte Bestands-/Neubauauswertung dieser Tabelle), EUR je m² Wohnfläche monatlich, IBB Wohnungsmarktbericht 2025. Planungsräume mit mindestens 21 Inseraten; für geringere oder fehlende Fallzahl wird das Mittel des zugehörigen Bezirks verwendet.'}
geography={'sourceId':'berlin-afs-rbs-adressen-20260630','name':'Amt für Statistik Berlin-Brandenburg – Adressen Berlin (RBS) WFS','url':'https://daten.berlin.de/datensaetze/adressen-berlin-wfs-634ab8ba','license':'Datenlizenz Deutschland – Zero – Version 2.0','licenseUrl':'https://www.govdata.de/dl-de/zero-2-0','asOf':'2026-06-30','weightMethod':'PLZ und Planungsraum/Bezirk direkt aus amtlichem Adresspunktbestand, nur Typ Adresse; Anteil der adressierten Hausnummern, nicht Mietwohnungs- oder Inseratzahl. Wo Planungsraumwerte fehlen/zu wenige Inserate, zählt dessen Adressgewicht zum Bezirk. Keine Geokoordinaten oder Adressen publiziert; nur summarische Gewichte.'}
out={'state':'DE-BE','market':market,'geography':geography,'markets':sorted(markets,key=lambda m:m['id']),'postal':postal}
out['inputSha256']={'ibb.xlsx':hashlib.sha256((root/'ibb.xlsx').read_bytes()).hexdigest(),**{f'address-WFS-page-{a}':h for a,n,h in a['sourcePageSha256']}}
path=pathlib.Path('berlin-local.json');path.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
evidence={'sourceWorkbook':'https://www.ibb.de/media/dokumente/publikationen/berliner-wohnungsmarkt/wohnungsmarktbericht/2025/ibb-wohnungsmarktbericht-angebotsmieten_2012-2025.xlsx','sourceWorkbookSha256':hashlib.sha256((root/'ibb.xlsx').read_bytes()).hexdigest(),'publicationDateEvidence':'https://www.ibb.de/de/ueber-uns/presse/ibb-wohnungsmarktbericht-2025-stagnierende-angebotsmieten-moderate-bestandsmieten-und-ansehnliche-neubaubilanz.html','sourceAddressWFS':'https://gdi.berlin.de/services/wfs/adressen_berlin','sourcePageSha256':a['sourcePageSha256'],'totalFeatures':a['totalFeatures'],'featureTypes':a['types'],'noValidPostal':a['noValidPostal'],'validAddresses':valid,'fallbackAddresses':fallback,'unmappedAddresses':sum(unmapped.values()),'unknownLOR':dict(unknownLOR),'LORCount':len(allplrs),'eligibleLORCount':len(plrs),'marketCount':len(markets),'postalCount':len(postal),'samples':samples,'outputSha256':hashlib.sha256(path.read_bytes()).hexdigest()}
(root/'evidence.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)); pathlib.Path('berlin-evidence.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:v for k,v in evidence.items() if k!='sourcePageSha256'},ensure_ascii=False,indent=2))
