import urllib.request,urllib.parse,time,json,hashlib,concurrent.futures as cf,collections, pathlib, re
u='https://gdi.berlin.de/services/wfs/adressen_berlin'; base={'service':'WFS','version':'2.0.0','request':'GetFeature','typenames':'adressen_berlin:adressen_berlin','propertyName':'plz,plr_nr,bez_nr,typ','outputFormat':'application/json','sortBy':'adressid'}; total=403303; chunk=25000

def fetch(start):
 p=dict(base,count=min(chunk,total-start),startIndex=start)
 for retry in range(3):
  try:
   t=time.time()
   r=urllib.request.urlopen(u+'?'+urllib.parse.urlencode(p),timeout=150); raw=r.read(); d=json.loads(raw); h=hashlib.sha256(raw).hexdigest(); del raw
   features=d['features']; assert d['numberMatched']==total and len(features)==int(p['count']),(d['numberMatched'],len(features),p)
   counts=collections.Counter(); types=collections.Counter(); bad=0; ids=[]
   for each in features:
    props=each['properties']; x=props['adressid']; ids.append(x)
    t_=props.get('typ'); types[t_]+=1
    if t_!='Adresse': continue
    plz=props.get('plz'); plr=props.get('plr_nr'); bez=props.get('bez_nr')
    if not plz or not re.fullmatch(r'\d{5}',plz): bad+=1; continue
    counts[(plz,plr,bez)] += 1
   assert len(set(ids))==len(ids) and all(ids[i]<ids[i+1] for i in range(len(ids)-1)),(start,ids[:3],ids[-3:])
   print('ok',start,len(features),round(time.time()-t,1),flush=True)
   return start,h,counts,types,bad,ids[0],ids[-1],len(ids)
  except Exception as e:
   print('retry',start,retry,repr(e),flush=True);time.sleep(2**retry)
 raise RuntimeError(start)

c=collections.Counter(); types=collections.Counter(); hashes=[]; bad=0; end=None; n=0
with cf.ThreadPoolExecutor(max_workers=5) as pool:
 for start,h,counts,typ,b,a,z,k in pool.map(fetch,range(0,total,chunk)):
  if end is not None:assert end<a,(end,a,start)
  end=z; c.update(counts);types.update(typ);bad+=b;n+=k;hashes.append([start,k,h])
assert n==total and sum(types.values())==total
out={'totalFeatures':total,'types':list(types.items()),'noValidPostal':bad,'counts':[[k[0],k[1],k[2],v] for k,v in sorted(c.items(),key=lambda x:tuple(y or '' for y in x[0]))],'sourcePageSha256':hashes}
pathlib.Path('aggregate.json').write_text(json.dumps(out,ensure_ascii=False))
print('Complete',types,bad,len(c),len(set(k[0] for k in c)),sum(c.values()),flush=True)
