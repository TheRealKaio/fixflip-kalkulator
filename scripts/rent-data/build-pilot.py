#!/usr/bin/env python3
"""Build a local-only, normalized Deutschlandatlas 2025 + Zensus 2022 pilot.

Input files are already verified, licensed aggregate extracts; no network access.
Run JS snapshot validation before any test publication. Never writes repo assets.
"""
import argparse
import csv
import hashlib
import json
from collections import defaultdict
from datetime import date
from decimal import Decimal
from pathlib import Path

STATES = dict(zip(("01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
                   "11", "12", "13", "14", "15", "16"),
                  ("DE-SH", "DE-HH", "DE-NI", "DE-HB", "DE-NW", "DE-HE", "DE-RP",
                   "DE-BW", "DE-BY", "DE-SL", "DE-BE", "DE-BB", "DE-MV", "DE-SN", "DE-ST", "DE-TH")))
# Official 31.12.2024 territorial division; Hanau was separated from Main-Kinzig
# in 2026. Preserve the old row only as a historical regional input.
KRS1224_CHANGED = {"06435"}
SOURCE = "deutschlandatlas-ha26-2025"
WEIGHTS = "zensus2022-rented-dwellings"
def load_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as file:
        return list(csv.DictReader(file))

def load_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def write_json(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def positive_decimal(value):
    v = Decimal(value)
    if not v.is_finite() or v <= 0:
        raise ValueError("Invalid source value")
    return v

def build(args):
    input_names=("rents","weights","geography","postal","geography_policy","rent_policy")
    pinned = load_json(args.input_hashes)
    if set(pinned)!=set(input_names) or any(sha(getattr(args,name))!=pinned[name] for name in input_names):
        raise ValueError("Verified pilot input SHA256 mismatch; source approval and manifest review required")
    rents, weights = load_csv(args.rents), load_csv(args.weights)
    geo, postal, geo_policy = load_json(args.geography), load_json(args.postal), load_json(args.geography_policy)
    policy = load_json(args.rent_policy)
    policy["sources"] += geo_policy["sources"]
    if len(rents) != 400 or len(weights) != 400:
        raise ValueError("Expected complete 400-district KRS1224 data and 400 weights")
    weight_map = {r["kreis_id"]: int(r["rental_dwellings_2022"]) for r in weights}
    if len(weight_map) != 400 or any(w <= 0 for w in weight_map.values()):
        raise ValueError("Missing or invalid Zensus stock weights")
    district_keys = {r["id"]:r["state"] for r in geo["kreise"]}
    rent_ids = {r["kreis_id"] for r in rents}
    if len(rent_ids)!=400 or rent_ids!=weight_map.keys() or rent_ids!=set(district_keys)-{"06415"}:
        raise ValueError("HA26/weights/current official geography join invalid")
    partition = defaultdict(list)
    groups = defaultdict(list)
    scope = {"propertyType":"apartment", "stock":"existing_stock", "area":None, "constructionYear":None}
    records = []
    for r in sorted(rents, key=lambda x:x["kreis_id"]):
        k, state = r["kreis_id"], STATES[r["state_id"]]
        if (district_keys[k]!=state or k[:2]!=r["state_id"] or r["period"]!="2025"
            or r["published"]!="2026-10-08" or r["geography_as_of"]!="2024-12-31"
            or r["metric"]!="asking_rent_reletting_net_cold_mean" or r["listing_count"]):
            raise ValueError("Unexpected HA26 source semantics")
        value = positive_decimal(r["value_eur_m2"])
        partition[state].append(k)
        record = {"id":"ha26-"+k, "sourceId":SOURCE, "dataset":"HA26-KRS1224",
                  "sourceReference":r["download_url"], "geography":{"level":"kreis", "id":k, **({"currentComparable":False} if k in KRS1224_CHANGED else {})},
                  "metric":"asking", "unit":"EUR/m2/month/net-cold", "statistic":"mean", "value":float(value), "quantiles":{},
                  "sampleCount":None, "period":{"start":"2025-01-01", "end":"2025-12-31"}, "publishedOn":"2026-10-08", "scope":scope,
                  "method":"Veröffentlichter Mittelwert der Angebotsmieten bei Wiedervermietung im Bestand, nettokalt je m², Deutschlandatlas HA26, Kreisgebietsstand 31.12.2024. Keine Angebotsanzahl veröffentlicht."}
        records.append(record)
        groups[state].append((record, value, weight_map[k]))
    if set(groups)!=set(STATES.values()):
        raise ValueError("Missing state coverage")
    for state, group in sorted(groups.items()):
        members = [r for r,_,_ in group]
        values = [v for _,v,_ in group]
        denominator = sum(w for _,_,w in group)
        weighted = sum(v*w for _,v,w in group)/denominator
        weights_rows = [{"recordId":r["id"], "count":w} for r,_,w in group]
        entry = dict(members[0])
        entry.update(id="ha26-regional-"+state, geography={"level":"state","id":state},
                     statistic="housing_stock_weighted_district_means", value=float(weighted), quantiles={}, sampleCount=None,
                     method="Mietwohnungsbestandsgewichtetes Mittel der Kreismittel (Gewichte Zensus 15.05.2022); kein Mittelwert einzelner Wohnungsangebote. Vollständiger historischer Kreisgebietsstand KRS1224; Landesgrenzen unverändert. Spanne nur zwischen Kreis-Mittelwerten.",
                     regional={"basis":"district_mean","districtsUsed":len(group),"districtsExpected":len(partition[state]),"min":float(min(values)),"max":float(max(values)),
                               "recordIds":[r["id"] for r in members],"partitionId":"KRS1224","weightSourceId":WEIGHTS,"weightPeriod":"2022-05-15","weights":weights_rows})
        # A state consisting of one historical district is identical to that
        # district; display the direct published mean, not a fictional weighted distribution.
        if len(group)==1:
            entry["statistic"]="mean"
            entry["method"]="Veröffentlichter Kreis-Mittelwert bei identischem Gebietsstand von Bundesland und Kreis (KRS1224). Keine Angebotsanzahl veröffentlicht."
            for key in ("weightSourceId","weightPeriod","weights"):
                entry["regional"].pop(key)
        records.append(entry)
    geo.update(postalSourceId=postal["sourceId"], postalAsOf=postal["asOf"], postalCodes=postal["postalCodes"])
    # The historic partition is explicit. Current geography includes 401 districts.
    # Derivation verification reads all 400 historical source rows.
    fingerprint = hashlib.sha256("".join(sha(x) for x in (args.rents,args.weights,args.geography,args.postal,args.geography_policy,args.rent_policy)).encode()).hexdigest()[:20]
    snapshot={"schemaVersion":1,"id":"HA26-KRS1224-"+fingerprint,"createdOn":args.created_on,"synthetic":False,
              "coverageStates":sorted(groups),"geography":geo,"districtPartitions":[{"id":"KRS1224","asOf":"2024-12-31","sourceId":SOURCE,"states":[{"state":s,"kreise":ks} for s,ks in sorted(partition.items())]}],"records":records}
    write_json(args.out,snapshot);write_json(args.policy_out,policy)
    print(json.dumps({"snapshotId":snapshot["id"],"districtRows":400,"stateIndicators":16,"historicalOnlyDistricts":sorted(KRS1224_CHANGED),"stateDistrictCounts":{s:len(ks) for s,ks in sorted(partition.items())},"inputSha256":{str(x):sha(x) for x in (args.rents,args.weights,args.geography,args.postal,args.geography_policy,args.rent_policy)}},ensure_ascii=False))

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ("rents","weights","geography","postal","geography-policy","rent-policy","out","policy-out"):
        parser.add_argument("--"+name,required=True)
    parser.add_argument("--created-on",default=date.today().isoformat())
    parser.add_argument("--input-hashes",default=str(Path(__file__).with_name("pilot-inputs.json")))
    build(parser.parse_args())
