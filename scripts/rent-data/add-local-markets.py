#!/usr/bin/env python3
"""Attach independently sourced, pinned city market aggregates and offline postal weights."""
import json, hashlib, sys
from pathlib import Path
def read(p): return json.loads(p.read_text(encoding="utf-8"))
def write(p,x): p.write_text(json.dumps(x,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
candidate, policy, root = map(Path,sys.argv[1:4])
s,p=read(candidate),read(policy)
config=read(root/"approved-inputs.json")
datasets=[]
for filename, entry in sorted(config.items()):
    f=root/filename
    if sha(f)!=entry["sha256"]: raise ValueError(f"Unverified local market input: {filename}")
    local=read(f)
    for role,meta in (("rent",local["market"]),("geography",local["geography"])):
        source=entry[role]
        assert source["id"]==meta["sourceId"] and source["role"]==role
        p["sources"].append(source)
    datasets.append(local)
s["localMarkets"]=datasets
s["createdOn"]="2026-12-31"
s["id"] += "-local-"+sha(root/"approved-inputs.json")[:12]
write(candidate,s);write(policy,p)
