"""Exercise the actual PHP API against a fresh MariaDB, with synthetic accounts only."""
import base64, fcntl, hashlib, hmac, json, os, pathlib, shutil, struct, subprocess, tempfile, time, urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
assert os.environ.get("NIC_DISPOSABLE_DB") == "1"
def fixture(*args):
    return subprocess.check_output(["php", str(ROOT/"tests/mariadb_fixture.php"), *map(str,args)], text=True)
def totp(secret):
    raw=base64.b32decode(secret)
    step=int(time.time())//30
    digest=hmac.new(raw,struct.pack(">Q",step),hashlib.sha1).digest()
    off=digest[-1]&15
    return str((struct.unpack(">I",digest[off:off+4])[0]&0x7fffffff)%1000000).zfill(6)
with tempfile.TemporaryDirectory(prefix="nic-ci-") as temp:
    temp=pathlib.Path(temp)
    shutil.copytree(ROOT/"webspace",temp/"webspace")
    private=temp/"webspace/immocheck-private"
    trace_file=temp/"sql-table-trace.jsonl"
    # Instrument only the disposable PHP COPY, never production app.php.
    shutil.copyfile(ROOT/"tests/trace_table_queries.php",private/"trace_table_queries.php")
    test_app=private/"app.php"
    source=test_app.read_text()
    hook="$s->execute($args); return $s;"
    assert source.count(hook)==1
    test_app.write_text(source.replace(hook,"$s->execute($args); require_once __DIR__.'/trace_table_queries.php'; nic_ci_trace_query($sql); return $s;"))
    keys=json.loads(fixture("seed",private))
    print("PASS: all 18 canonical fresh tables and 7 identical lazy-create paths")
    migration = temp/"webspace/immocheck-private/migrate-admin.php"
    fixture("legacy-admin-schema")
    check = subprocess.run(["php",str(migration),"--check","nic_ci"],capture_output=True)
    assert check.returncode != 0
    for operation in ("--apply","--check","--apply","--check"):
        subprocess.run(["php",str(migration),operation,"nic_ci"],check=True)
    env=dict(os.environ,NIC_TEST_WEB=str(temp/"webspace/immocheck-web"),NIC_TEST_SQL_TRACE=str(trace_file))
    with open(temp/"server.log","w+") as log:
        def start_server():
            return subprocess.Popen(["php","-S","127.0.0.1:18765",str(ROOT/"tests/mariadb_router.php")],env=env,stdout=log,stderr=log)
        proc=start_server()
        try:
            def call(route,body=None,who=None,query=None,status=200,token=None,csrf=None):
                params={"r":route,**(query or {})}
                headers={"Origin":"https://nic-ci.test","X-NIC-Request":"1"}
                if who:
                    headers["Cookie"]="__Host-nic_session="+(token or who*64)
                    headers["X-NIC-CSRF"]=csrf or keys[who]
                payload=None if body is None else json.dumps(body).encode()
                if payload is not None:headers["Content-Type"]="application/json"
                req=urllib.request.Request("http://127.0.0.1:18765/?"+urllib.parse.urlencode(params),data=payload,headers=headers)
                try: response=urllib.request.urlopen(req,timeout=10)
                except urllib.error.HTTPError as error:response=error
                with response:
                    result=json.load(response)
                    assert response.status==status,(route,response.status,status,result)
                    return result,response.headers
            for _ in range(50):
                try:
                    assert call("health")[0]["ready"];break
                except (OSError,urllib.error.URLError):time.sleep(.2)
            else:raise RuntimeError("API did not start")
            owner=lambda x:x*32
            query=lambda x:{"owner":owner(x),"namespace":"settlement-state"}
            call("user-data",query=query("a"),status=401)
            call("users",who="a",status=403)
            call("user-role",{"id":owner("a"),"role":"admin"},"a",status=403)
            call("user-edit",{"id":owner("a"),"first_name":"Changed","last_name":"Fixture"},"a",status=403)
            statistics_key="nic-settlement-statistics-v1"
            tile_order=["income","coldRent","expenses","operatingAdvance","heatingAdvance","rate","allocatable","nonAllocatable","afterFinancing"]
            def statistic_value(account):
                settings={"showEstimate":account=="a","years":{
                    "2025":{"tax":{"source":"own","rate":42 if account=="a" else 31}},
                    "2026":{"property":{"source":"own","rate":-3},"rent":{"source":"off","rate":None}}
                }}
                if account=="b": settings["tiles"]=tile_order
                return json.dumps(settings)
            heating_key="nic-settlement-heating-catalog-v1"
            heating=json.loads((ROOT/"tests/fixtures/heating-catalog-v1.json").read_text())
            def heating_value(label):
                value=json.loads(json.dumps(heating))
                value["heating"][0]["label"]=label
                return json.dumps(value,ensure_ascii=False)
            invalid_heating=json.loads(heating_value("Ungültig"))
            invalid_heating["meters"][2]["units"]=["kWh"]
            letter_key="nic-settlement-letter-format-v1"
            def letter(x):
                return '<div><strong>Brief '+x+'</strong><img data-letter-logo="logo-'+x+'" data-align="left"></div>'
            draft_key="nic-settlement-draft-v1"
            def financing_draft(x):
                obj={"id":"obj-"+x,"financing":{"2025":{"status":"financed","principalCents":15000000,
                     "monthlyRateCents":117355 if x=="a" else 87123,"monthlyInterestCents":42108,"annualDepreciationCents":280042}}}
                obj["financingProfile"]={"status":"financed","annualDepreciationCents":280042,"loans":[
                    {"id":"loan-"+x,"name":"Kauf","start":"2020-01-01","end":"","termMonths":360,"principalCents":15000000,
                    "undatedSpecialRepaymentCents":1234567 if x=="a" else 765432,"undatedSpecialRepaymentYear":2026,
                    "terms":[{"id":"term-"+x,"validFrom":"2020-01-01","monthlyRateCents":60000,"monthlyInterestCents":20000},
                             {"id":"term-new-"+x,"validFrom":"2026-07-01","monthlyRateCents":75000,"monthlyInterestCents":26000,"openingBalanceCents":6000000 if x=="a" else 7000000}],
                    "annualValues":[{"id":"annual-"+x,"year":2025,"interestCents":240000,"principalCents":480000,"specialRepaymentCents":500000}]},
                    {"id":"loan-independent-"+x,"name":"Förderdarlehen","kind":"subsidized","start":"2025-01-01","end":"2034-12-31","termMonths":120,
                     "principalCents":2000000,"specialRepaymentCents":123456 if x=="a" else 98765,"undatedSpecialRepaymentCents":None,"undatedSpecialRepaymentYear":None,
                     "terms":[{"id":"term-independent-"+x,"validFrom":"2025-01-01","monthlyRateCents":15000,"monthlyInterestCents":5000}],"annualValues":[]}
                ]}
                obj["meters"]=[{
                    "id":"meter-"+x,"kind":"meter-cold-water","number":"123","unit":"m³","label":"Kaltwasser",
                    "location":"Keller","active":True,"installed":"2024-01-01","readings":[
                        {"date":"2024-01-01","value":"1","method":"Vor Ort","note":""},
                        {"id":"47d3fea1-fda1-4f20-8ba5-b49652a949d3","date":"2025-01-01","value":"123","method":"Vor Ort","note":""}
                    ]
                }]
                unit={"id":"unit-"+x,"objectId":obj["id"],"financing":{"2026":{"status":"unfinanced","principalCents":None,
                      "monthlyRateCents":None,"monthlyInterestCents":None,"annualDepreciationCents":0}}}
                leases=[{"id":"lease-"+x,"unitId":unit["id"],"tenantId":"0","start":"2024-01-01","end":"","periods":[
                    {"validFrom":"2024-01-01","coldRent":"500","operatingCosts":"100","heatingCosts":""},
                    {"id":"a40820a8-7717-4e51-9079-c51e6c1a669b","validFrom":"2025-01-01","coldRent":"550","operatingCosts":"100","heatingCosts":""}
                ]}]
                return {"modelVersion":2,"objects":[obj],"units":[unit],"contacts":[["Mieter/in","Test",x]],"leases":leases}
            for x in ("a","b"):
                values={"test":x,letter_key:letter(x),heating_key:heating_value("Gas "+x),draft_key:json.dumps(financing_draft(x)),statistics_key:statistic_value(x)}
                assert call("me",who=x)[0]["settlementContactMigrationReady"] is True
                call("user-data",{"payload":{"values":values},"revision":0},x,query(x),status=409)
                assert call("user-data",who=x,query=query(x))[0]=={"payload":None,"revision":0}
                fixture("legacy-settlement-fixture",x,json.dumps({"values":values}))
                loaded=call("user-data",who=x,query=query(x))[0]["payload"]["values"]
                assert loaded[letter_key]==letter(x)
                assert loaded[statistics_key]==statistic_value(x)
            call("user-data",who="b",query=query("a"),status=409)
            call("user-data",{"payload":{"values":{statistics_key:json.dumps({"years":{
                "2026":{"property":{"source":"own","rate":-100}}
            }})}},"revision":1},"a",query("a"),status=400)
            for tiles in (None,{},"income",[],tile_order[:5],tile_order[:7],tile_order[:8],tile_order[:5]+["income"],tile_order[:5]+["unknown"],tile_order+["rentPerSqm"],tile_order[:5]+[1]):
                call("user-data",{"payload":{"values":{statistics_key:json.dumps({"tiles":tiles})}},"revision":1},"a",query("a"),status=400)
            call("user-data",{"payload":{"values":{heating_key:json.dumps(invalid_heating)}},"revision":1},"a",query("a"),status=400)
            invalid=financing_draft("a")
            invalid["objects"][0]["financing"]["2025"]["monthlyInterestCents"]=999999
            call("user-data",{"payload":{"values":{draft_key:json.dumps(invalid)}},"revision":1},"a",query("a"),status=400)
            invalid_extra=financing_draft("a")
            invalid_extra["objects"][0]["financingProfile"]["loans"][0]["annualValues"][0]["specialRepaymentCents"]=-1
            call("user-data",{"payload":{"values":{draft_key:json.dumps(invalid_extra)}},"revision":1},"a",query("a"),status=400)
            invalid_opening=financing_draft("a")
            invalid_opening["objects"][0]["financingProfile"]["loans"][0]["terms"][1]["openingBalanceCents"]=-1
            call("user-data",{"payload":{"values":{draft_key:json.dumps(invalid_opening)}},"revision":1},"a",query("a"),status=400)
            duplicate_reading=financing_draft("a")
            readings=duplicate_reading["objects"][0]["meters"][0]["readings"]
            readings[0]["id"]=readings[1]["id"]
            answer,_=call("user-data",{"payload":{"values":{draft_key:json.dumps(duplicate_reading)}},"revision":1},"a",query("a"),status=400)
            assert "Ablesung-ID" in json.dumps(answer)
            duplicate_term=financing_draft("a")
            terms=duplicate_term["leases"][0]["periods"]
            terms[0]["id"]=terms[1]["id"]
            answer,_=call("user-data",{"payload":{"values":{draft_key:json.dumps(duplicate_term)}},"revision":1},"a",query("a"),status=400)
            assert "Mietkondition-ID" in json.dumps(answer)
            valid_change=financing_draft("a")
            valid_change["objects"][0]["financing"]["2025"]["monthlyInterestCents"]=42000
            fixture("financing-object-access","hidden")
            try:
                call("user-data",{"payload":{"values":{draft_key:json.dumps(valid_change)}},"revision":1},"a",query("a"),status=403)
            finally:
                fixture("financing-object-access","users")
            for x in ("a","b"):
                stored=call("user-data",who=x,query=query(x))[0]
                assert stored["revision"]==1 and json.loads(stored["payload"]["values"][heating_key])["heating"][0]["label"]=="Gas "+x
                assert json.loads(stored["payload"]["values"][draft_key])==financing_draft(x)
            call("user-data",query=query("a"),status=401)
            call("user-data",who="b",query=query("a"),status=409)
            call("user-data",{"payload":{"values":{"test":"overwrite"}},"revision":0},"a",query("a"),status=409)
            assert call("user-data",who="a",query=query("a"))[0]["payload"]["values"]["test"]=="a"
            doc={"kind":"pdfs","action":"write","owner":owner("a"),"operations":[{"action":"add","key":"c17337e3-ab29-4912-8b38-5e21bd4cce73","field":"pdf","mime":"application/pdf","binary":base64.b64encode(b"%PDF-1.4 fixture").decode(),"value":{"id":"c17337e3-ab29-4912-8b38-5e21bd4cce73"}}]}
            assert call("user-documents",doc,"a")[0]["ok"]
            noncanonical_doc={**doc,"operations":[{**doc["operations"][0],"key":"unapproved-test-key","value":{"id":"unapproved-test-key"}}]}
            call("user-documents",noncanonical_doc,"a",status=400)
            call("user-documents",{"kind":"pdfs","action":"get","key":"c17337e3-ab29-4912-8b38-5e21bd4cce73","owner":owner("a")},"b",status=409)
            assert call("user-documents",{"kind":"pdfs","action":"get","key":"c17337e3-ab29-4912-8b38-5e21bd4cce73","owner":owner("b")},"b")[0]["record"] is None
            config_path=temp/"webspace"/"immocheck-private"/"config.php"
            enabled_config=config_path.read_text()
            disabled_config=enabled_config.replace("'settlement_mail_personal_reply_ready' => true","'settlement_mail_personal_reply_ready' => false")
            assert disabled_config!=enabled_config
            config_path.write_text(disabled_config)
            try:
                assert call("me",who="a")[0]["settlementMailPersonalReplyReady"] is True
                call("settlement-send",{},"a",status=400)
                call("settlement-mail-address",{"action":"test"},"a",status=409)
            finally:
                config_path.write_text(enabled_config)
            mail={"owner":owner("a"),"pdfId":"c17337e3-ab29-4912-8b38-5e21bd4cce73","savedAt":"2026-01-01T10:00:00Z",
                  "recipient":"fixture@example.test","subject":"Synthetische Abrechnung"}
            call("settlement-send",mail,status=401)
            call("settlement-send",mail,"a",csrf="invalid",status=403)
            call("settlement-send",mail,"b",status=409)
            call("settlement-send",{**mail,"owner":owner("b")},"b",status=404)
            call("settlement-send",mail,"a",status=404)  # Owned document, but no archive association.
            log_query={"owner":owner("a"),"namespace":"settlement-mail-log-"+hashlib.sha256(b"c17337e3-ab29-4912-8b38-5e21bd4cce73").hexdigest()[:40]}
            call("user-data",{"payload":{"status":"smtpAccepted"},"revision":0},"a",log_query,status=403)
            call("user-data",who="b",query=log_query,status=409)
            manifest=call("account-export",{"owner":owner("a"),"action":"manifest"},"a")[0]
            assert len(manifest["data"])==1 and len(manifest["documents"])==1
            proof={"expires":manifest["expires"],"proof":manifest["proof"]}
            call("account-export",{"owner":owner("b"),"action":"data","namespace":"settlement-state","revision":1,**proof},"b",status=403)
            assert call("account-export",{"owner":owner("a"),"action":"data","namespace":"settlement-state","revision":1,**proof},"a")[0]["record"]["payload"]["values"]["test"]=="a"
            # Actual personal encrypted backup/restore round-trip on an isolated account.
            keys.update(json.loads(fixture("personal-backup-fixture")))
            try:
                passphrase="synthetic personal backup test"
                request={"owner":owner("f"),"passphrase":passphrase}
                backup_call=lambda action,status=200,**extra:call("account-backup",{"action":action,**request,**extra},"f",status=status)[0]
                prefs_query={"owner":owner("f"),"namespace":"account-preferences"}
                original_prefs={"confirmDownloads":True,"showFullName":True}
                newer_prefs={"confirmDownloads":False,"showFullName":False}
                call("user-data",{"payload":original_prefs,"revision":0},"f",prefs_query)
                # Exercise the actual current nested master model in the encrypted
                # personal roundtrip, not merely an arbitrary payload sentinel.
                object_id="12e8b6a2-34d3-4f4a-af8b-80bd498d9bb4"
                unit_id="85397085-0c8b-4e9e-9499-c01d1f6cade2"
                lease_id="35320559-ce49-4c5c-9884-c76f7efd552d"
                tenant_id="cad8a46d-d049-4566-a4cb-04adab1859d3"
                sub_id="b32bdbc3-2246-4d61-9146-9aaeb0a90628"
                portfolio=financing_draft("f")["objects"][0]["financingProfile"]
                portfolio["loans"][0]={"id":"loan-mortgage-f","name":"Immobiliendarlehen","kind":"mortgage","start":"2020-04-01","end":"2029-03-31","termMonths":108,"principalCents":15000000,"specialRepaymentCents":500000,"undatedSpecialRepaymentCents":None,"undatedSpecialRepaymentYear":None,"terms":[{"id":"term-mortgage-f","validFrom":"2020-04-01","monthlyRateCents":60000,"monthlyInterestCents":25000}],"annualValues":[]}
                factual={"modelVersion":2,"contactVersion":1,"fields":{},"rows":[],
                         "contacts":{tenant_id:["Mieter/in","Test","Hauptmieter"],sub_id:["Untermieter","Test","Untermieter"]},
                         "objects":[{"id":object_id,"fields":{"propertyName":"Backup Test","propertyUnits":"1"},"wg":False}],
                         "units":[{"id":unit_id,"objectId":object_id,"name":"092","area":"70,00","annualPropertyTax":"125,00","wg":True,"financingProfile":portfolio}],
                         "leases":[{"id":lease_id,"unitId":unit_id,"tenantId":tenant_id,"start":"2024-01-01","end":"","deposit":"2500","costMode":"flat",
                                    "periods":[{"id":"a40820a8-7717-4e51-9079-c51e6c1a669b","validFrom":"2024-01-01","coldRent":"750","operatingCosts":"150","heatingCosts":"90"},{"id":"a40820a8-7717-4e51-9079-c51e6c1a669c","validFrom":"2025-01-01","coldRent":"800","operatingCosts":"155","heatingCosts":"95"}],
                                    "residents":[{"id":"7ba77c81-97af-4bdb-9065-176810ca86cb","contactId":sub_id,"role":"Untermieter","start":"2025-01-01","end":"","shortTerm":{"amountCents":150000,"basis":"monthly","includeSurplus":True,"deductAncillary":True,"terms":[{"id":"3cd9306c-6252-4625-ae2d-adb35aeab9c5","validFrom":"2026-01-01","amountCents":155000,"basis":"monthly","includeSurplus":True,"deductAncillary":True}]}}]}]}
                original_payload={"values":{"test":"original",draft_key:json.dumps(factual)}}
                updated_factual=json.loads(json.dumps(factual));updated_factual["leases"][0]["deposit"]="2600";updated_factual["units"][0]["financingProfile"]["loans"][0]["specialRepaymentCents"]=600000
                updated_payload={"values":{"test":"updated",draft_key:json.dumps(updated_factual)}}
                call("user-data",{"payload":original_payload,"revision":0},"f",query("f"))
                original_pdf=b"%PDF-1.4 personal backup fixture"
                key="1a1b2c3d-4e5f-4678-8abc-112233445566"
                personal_doc={"owner":owner("f"),"kind":"pdfs","action":"write","operations":[{"action":"add","key":key,"field":"pdf","mime":"application/pdf","binary":base64.b64encode(original_pdf).decode(),"value":{"id":key}}]}
                call("user-documents",personal_doc,"f")
                heating_key_fixture="206019a5-4727-46fe-93c7-cca37cb17037"
                heating_pdf=b"%PDF-1.4 personal heating attachment"
                heating_doc={"owner":owner("f"),"kind":"attachments","action":"write","operations":[{"action":"add","key":heating_key_fixture,"field":"pdf","mime":"application/pdf","binary":base64.b64encode(heating_pdf).decode(),"value":{"id":heating_key_fixture,"leaseId":lease_id,"unitId":unit_id,"tenantId":tenant_id,"year":"2025","name":"Heizung.pdf"}}]}
                call("user-documents",heating_doc,"f")
                other_before=call("user-data",who="b",query=query("b"))[0]
                backup=backup_call("export")["backup"]
                assert backup["format"]=="nic-personal-backup-v1"
                assert b"personal backup fixture" not in json.dumps(backup).encode()
                call("account-backup",{"action":"export",**request},status=401)
                call("account-backup",{"action":"export",**request},"f",csrf="invalid",status=403)
                call("account-backup",{"action":"validate","owner":owner("b"),"passphrase":passphrase,"backup":backup},"b",status=400)
                backup_call("validate",status=400,backup=backup,passphrase="wrong password synthetic")
                tampered=json.loads(json.dumps(backup));part=tampered["encrypted"]["parts"][0];part["tag"]=("A" if part["tag"][0]!="A" else "B")+part["tag"][1:]
                backup_call("validate",status=400,backup=tampered)
                call("user-data",{"payload":newer_prefs,"revision":1},"f",prefs_query)
                call("user-data",{"payload":updated_payload,"revision":1},"f",query("f"))
                changed_doc={**personal_doc,"operations":[{**personal_doc["operations"][0],"action":"put","binary":base64.b64encode(b"%PDF-1.4 changed").decode()}]}
                call("user-documents",changed_doc,"f")
                checked=backup_call("validate",backup=backup)
                assert checked["documentCount"]==2 and checked["dataCount"]==2 and checked["recovery"]["format"]=="nic-personal-backup-v1"
                proof_args={"backup":backup,"expires":checked["expires"],"proof":checked["proof"],"confirm":"RESTORE OWN DATA"}
                backup_call("restore",status=409,**{**proof_args,"confirm":"no"})
                call("user-data",{"payload":newer_prefs,"revision":2},"f",prefs_query)
                backup_call("restore",status=409,**proof_args)
                checked=backup_call("validate",backup=backup)
                assert backup_call("restore",backup=backup,expires=checked["expires"],proof=checked["proof"],confirm="RESTORE OWN DATA")["ok"]
                assert call("user-data",who="f",query=prefs_query)[0]=={"payload":original_prefs,"revision":4}
                assert call("user-data",who="f",query=query("f"))[0]=={"payload":original_payload,"revision":3}
                record=call("user-documents",{"owner":owner("f"),"kind":"pdfs","action":"get","key":key},"f")[0]["record"]
                assert base64.b64decode(record["binary"])==original_pdf
                restored_heating=call("user-documents",{"owner":owner("f"),"kind":"attachments","action":"get","key":heating_key_fixture},"f")[0]["record"]
                assert base64.b64decode(restored_heating["binary"])==heating_pdf and restored_heating["value"]["leaseId"]==lease_id
                assert call("user-data",who="b",query=query("b"))[0]==other_before
                newer_key="2a1b2c3d-4e5f-4678-8abc-112233445566"
                call("user-documents",{**personal_doc,"operations":[{**personal_doc["operations"][0],"key":newer_key,"value":{"id":newer_key}}]},"f")
                backup_call("validate",status=400,backup=backup)
                call("user-documents",{"owner":owner("f"),"kind":"pdfs","action":"write","operations":[{"action":"delete","key":newer_key}]},"f")
                backup_call("validate",status=400,backup=backup)
                print("PASS: encrypted personal backup, exact data/PDF restore, same-account proof, invalid password, tampering, conflict and deletion protection")
            finally:
                fixture("personal-backup-fixture","cleanup")
            test_mail={"action":"test","expectedReplyTo":"other@example.test"}
            call("settlement-mail-address",test_mail,status=401)
            call("settlement-mail-address",test_mail,"a",status=409)
            oauth={"provider":"microsoft"}
            call("settlement-mail-oauth",oauth,status=401)
            call("settlement-mail-oauth",oauth,"a",csrf="invalid",status=403)
            call("settlement-mail-oauth",oauth,"a",status=503)
            fixture("mail-access","hidden")
            try:
                assert "settlementMailOAuthProviders" not in call("me",who="a")[0]
                call("settlement-mail-oauth",oauth,"a",status=403)
                call("settlement-mail-oauth-return",who="a",query={"state":"microsoft."+"0"*64},status=403)
            finally:
                fixture("mail-access","users")
            fixture("mail-address")
            address={"action":"verify","email":"reply@example.test","code":"123456"}
            call("settlement-mail-address",address,"b",status=400)
            call("settlement-mail-address",{**address,"email":"expired@example.test"},"a",status=400)
            call("settlement-mail-address",{**address,"code":"654321"},"a",status=400)
            assert call("me",who="a")[0]["user"]["mailReplyTo"]=="a@example.test"
            assert call("settlement-mail-address",address,"a")[0]["replyTo"]=="reply@example.test"
            assert call("me",who="a")[0]["user"]["mailReplyTo"]=="reply@example.test"
            call("settlement-mail-address",address,"a",status=400)
            assert call("settlement-mail-address",{"action":"verify","email":"a@example.test"},"a")[0]["replyTo"]=="a@example.test"
            reset=json.loads(fixture("reset"))
            assert call("me",who="a")[0]["user"] is None
            assert call("verify-code",reset)[0]["enrollmentRequired"]
            secret=call("verify-code",{**reset,"enroll":"start"})[0]["secret"]
            signed,headers=call("verify-code",{**reset,"enroll":"confirm","secondFactor":totp(secret)})
            assert len(signed["recoveryCodes"])==10 and signed["user"]["id"]==owner("a")
            cookie=headers["Set-Cookie"].split(";",1)[0].split("=",1)[1]
            restored=call("user-data",who="a",query=query("a"),token=cookie,csrf=signed["csrf"])[0]
            assert restored["revision"]==1
            assert restored["payload"]["values"][letter_key]==letter("a")
            assert json.loads(restored["payload"]["values"][heating_key])["heating"][0]["label"]=="Gas a"
            call("user-data",who="b",query=query("a"),status=409)
            assert json.loads(restored["payload"]["values"][draft_key])==financing_draft("a")
            print("PASS: letter template and financing persisted across new login and isolated by owner; invalid amounts and disabled-write requests rejected")
            # A different valid time step avoids the intentional replay guard.
            raw=base64.b32decode(secret);step=int(time.time())//30+1
            digest=hmac.new(raw,struct.pack(">Q",step),hashlib.sha1).digest();off=digest[-1]&15
            code=str((struct.unpack(">I",digest[off:off+4])[0]&0x7fffffff)%1000000).zfill(6)
            assert call("delete-own-account",{"confirm":True,"secondFactor":code},"a",token=cookie,csrf=signed["csrf"])[0]["ok"]
            print(fixture("check-delete"))
            call("system-backup",{"action":"export","passphrase":"synthetic password fixture"},"b",status=403)
            keys.update(json.loads(fixture("backup-roundtrip")))
            for x,y in (("b","e"),("e","b")):
                restored_values=call("user-data",who=x,query=query(x))[0]["payload"]["values"]
                assert restored_values["test"]==x
                if x=="b": assert restored_values[letter_key]==letter(x)
                if x=="b": assert restored_values[statistics_key]==statistic_value(x)
                if x=="b": assert json.loads(restored_values[heating_key])["heating"][0]["label"]=="Gas b"
                if x=="b": assert json.loads(restored_values[draft_key])==financing_draft("b")
                call("user-data",who=x,query=query(y),status=409)
                own_doc={"kind":"pdfs","action":"get","key":"shared-key","owner":owner(x)}
                assert base64.b64decode(call("user-documents",own_doc,x)[0]["record"]["binary"])==b"%PDF-1.4 fixture "+x.encode()+b"\x00\xff"
                call("user-documents",{**own_doc,"owner":owner(y)},x,status=409)
            print("PASS: encrypted backup roundtrip, restored binary PDFs and owner isolation for two accounts")
            print(fixture("settlement-reset"))
            print(fixture("backup-unknown-schema"))
            print(fixture("backup-target-guard"))
            # Exercise three adjacent time steps without racing a step boundary at login.
            if time.time()%30>20:
                time.sleep(30-time.time()%30+.2)
            auth=json.loads(fixture("maintenance-auth-fixture"))
            login_code, leading_zero, failure_code, activation_code=auth["factors"]
            marker=temp/"webspace/immocheck-private/maintenance.active"
            marker.write_text("test")
            try:
                assert call("maintenance-status")[0]["maintenance"] is True
                call("user-data",who="b",query=query("b"),status=503)
                call("request-code",{"email":"b@example.test"},status=503)
                assert call("me",who="b")[0]=={"user":None,"csrf":None,"maintenance":True}
                assert call("request-code",{"email":"b@example.test","adminMaintenance":True})[0]["ok"]
                call("verify-code",{"challenge":"b"*64,"code":auth["code"],"adminMaintenance":True},status=401)
                admin_code={"challenge":"c"*64,"code":auth["code"],"adminMaintenance":True}
                assert call("verify-code",admin_code)[0]["secondFactorRequired"]
                admin,headers=call("verify-code",{**admin_code,"secondFactor":login_code})
                assert admin["user"]["role"]=="admin"
                admin_token=headers["Set-Cookie"].split(";",1)[0].split("=",1)[1]
                keys["c"]=admin["csrf"]
                assert call("me",who="c",token=admin_token)[0]["user"]["role"]=="admin"
                call("settings",who="c",token=admin_token,status=200)
                accounts=call("users",who="c",token=admin_token,
                              query={"q":"Admin Test","role":"admin","status":"active","totp":"1"})[0]["users"]
                assert [account["id"] for account in accounts]==[owner("c")]
                assert accounts[0]["totpEnabled"] is True and accounts[0]["recoveryRemaining"]==0
                assert "recovery_hashes" not in accounts[0]
                assert call("users",who="c",token=admin_token,query={"q":"%_"})[0]["users"]==[]
                assert call("users",who="c",token=admin_token,query={"role":"user","totp":"0"})[0]["users"]
                call("users",who="c",token=admin_token,query={"totp":"unknown"},status=400)
                journal=marker.with_name("restore-pending.json")
                journal.write_text("{}")
                try:
                    call("me",who="c",token=admin_token,status=503)
                    call("verify-code",admin_code,status=503)
                    call("maintenance-control",{"active":False,"secondFactor":"000000"},"c",token=admin_token,status=409)
                finally:journal.unlink()
                def change(active, code, status=200, **kwargs):
                    return call("maintenance-control",{"active":active,"secondFactor":code},
                                "c",token=admin_token,status=status,**kwargs)[0]
                call("maintenance-control",{"active":False,"secondFactor":leading_zero},"b",status=403)
                call("user-data",{"payload":{"values":{}},"revision":1},"b",query("b"),status=503)
                change(False,leading_zero,403,csrf="invalid")
                change("false",leading_zero,400)
                assert change(True,leading_zero,409)["code"]=="maintenance_unchanged"
                with marker.with_name("maintenance.lock").open("a") as lock:
                    fcntl.flock(lock,fcntl.LOCK_SH)
                    change(False,leading_zero,503)
                assert change(False,"000000",403)["code"]=="fresh_totp_required"
                assert change(False,login_code,403)["code"]=="fresh_totp_required"
                assert leading_zero.startswith("0")
                assert change(False," "+leading_zero+" ")["maintenance"] is False
                assert change(False,leading_zero,409)["code"]=="maintenance_unchanged"
                assert change(True,leading_zero,403)["code"]=="fresh_totp_required"

                # A directory at the marker path forces an error after the factor commit.
                marker.mkdir()
                try:
                    assert change(True,failure_code,500)["code"]=="maintenance_action_failed"
                    assert call("maintenance-status")[0]["maintenance"] is False
                finally:
                    marker.rmdir()
                assert change(True,failure_code,403)["code"]=="fresh_totp_required"
                time.sleep(max(0,(auth["step"]+1)*30+.2-time.time()))
                assert change(True,activation_code)["maintenance"] is True
                assert change(True,activation_code,409)["code"]=="maintenance_unchanged"
                print("PASS: maintenance on/off, invalid state and CSRF, lock contention, leading zero, replay and post-authentication failure")
            finally:marker.unlink(missing_ok=True)
            assert call("maintenance-status")[0]["maintenance"] is False
            # Guest feedback, explicit consent, encrypted attachment, admin-only access, actual deletion.
            feedback={"action":"submit","description":"Synthetic import feedback","consent":True,"version":"8.431","recognized":3}
            pdf=b"%PDF-1.4\n%%EOF\n"
            call("import-feedback",{**feedback,"consent":False},status=400)
            call("import-feedback",{**feedback,"attachment":base64.b64encode(b"not a document").decode()},status=400)
            result=call("import-feedback",{**feedback,"attachment":base64.b64encode(pdf).decode()},status=201)[0]
            key=result["id"]
            storage=private/"import-feedback"
            assert result["ok"] and len(key)==32
            assert b"Synthetic import feedback" not in (storage/(key+".meta")).read_bytes()
            assert pdf not in (storage/(key+".file")).read_bytes()
            call("import-feedback",status=401)
            call("import-feedback",who="a",status=401) # Account a was deleted above.
            assert call("me",who="b")[0]["user"]["role"]=="user"
            call("import-feedback",who="b",status=403)
            call("import-feedback",{"action":"attachment","id":key},who="b",status=403)
            call("import-feedback",{"action":"resolve","id":key},who="b",status=403)
            reports=call("import-feedback",who="c",token=admin_token)[0]["reports"]
            assert len(reports)==1 and reports[0]["description"]==feedback["description"]
            assert reports[0]["attachment"]["extension"]=="pdf" and reports[0]["recognized"]==3
            call("import-feedback",{"action":"attachment","id":key},who="c",token=admin_token,csrf="invalid",status=403)
            assert base64.b64decode(call("import-feedback",{"action":"attachment","id":key},who="c",token=admin_token)[0]["attachment"])==pdf
            assert call("import-feedback",{"action":"resolve","id":key},who="c",token=admin_token)[0]["ok"]
            assert not (storage/(key+".file")).exists()
            closed=call("import-feedback",who="c",token=admin_token)[0]["reports"][0]
            assert closed["status"]=="closed" and "description" not in closed and "attachment" not in closed
            call("import-feedback",{"action":"attachment","id":key},who="c",token=admin_token,status=400)
            expired=call("import-feedback",{**feedback,"attachment":base64.b64encode(pdf).decode()},status=201)[0]["id"]
            for ext in (".meta",".file"):
                os.utime(storage/(expired+ext),(time.time()-7*86400-10,)*2)
            assert all(item["id"]!=expired for item in call("import-feedback",who="c",token=admin_token)[0]["reports"])
            assert not any((storage/(expired+ext)).exists() for ext in (".meta",".file"))
            print("PASS: voluntary guest import feedback, encrypted storage, administrator access, immediate and expiry deletion")
            # Prove statistics and CMS media tables via actual API traffic
            # (not setup, dummy SQL, or the generic backup reader).
            statistic_before=call("statistics",who="c",token=admin_token)[0]["events"]["page_view"]
            assert call("statistics-event",{"event":"page_view","section":"website","device":"Test","system":"Test","source":"Test"})[0]["ok"]
            assert call("statistics",who="c",token=admin_token)[0]["events"]["page_view"]==statistic_before+1
            # Real HTTP budget collection: legacy/no consent, invalid payload, anonymous valid values, admin only.
            values={"income":4600,"expenses":2100,"loan":320000,"adults":2,"children":1}
            event={"event":"calculate","section":"budget","calculator":"budget","budget":values,"budgetConsent":True,"budgetWindow":"a"*32,"budgetSequence":1}
            call("statistics-event",{**event,"budgetConsent":False},status=400)
            call("statistics-event",{**event,"budget":{**values,"income":4653}},status=400)
            call("statistics-event",{**event,"budget":{**values,"userId":"not-allowed"}},status=400)
            call("statistics-event",{**event,"calculator":"rent"},status=400)
            call("statistics",status=401)
            call("statistics",who="b",status=403)
            baseline=call("statistics",who="c",token=admin_token)[0]["budget"]["count"]
            # Cached clients still count usage but cannot add undeduplicated financial rows.
            legacy={key:value for key,value in event.items() if key not in {"budgetWindow","budgetSequence"}}
            assert call("statistics-event",legacy)[0]["ok"]
            assert call("statistics",who="c",token=admin_token)[0]["budget"]["count"]==baseline
            call("statistics-event",{**event,"budgetWindow":"invalid"},status=400)
            call("statistics-event",{**event,"budgetSequence":0},status=400)
            assert call("statistics-event",event)[0]["ok"]
            assert call("statistics-event",{**event,"budgetSequence":2,"budget":{"income":5400,"expenses":2300,"loan":360000,"adults":1,"children":0}})[0]["ok"]
            # A delayed/repeated request from another tab must not overwrite
            # the last accepted calculation, and a rejected reset cannot do so.
            assert call("statistics-event",event)[0]["ok"]
            call("statistics-event",{**event,"budgetSequence":3,"budget":{**values,"income":4653}},status=400)
            result=call("statistics",who="c",token=admin_token)[0]["budget"]
            assert result["count"]==baseline+1 and result["rows"][0]["income"]==5400
            first_id=result["rows"][0]["id"]
            assert call("statistics-event",{**event,"budgetWindow":"b"*32})[0]["ok"]
            fixture("budget-window-expire","a"*32)
            assert call("statistics-event",{**event,"budgetSequence":1,"budget":{**values,"income":5900}})[0]["ok"]
            result=call("statistics",who="c",token=admin_token)[0]["budget"]
            assert result["count"]==baseline+3 and result["rows"][0]["income"]==5900
            assert next(row for row in result["rows"] if row["id"]==first_id)["income"]==5400
            assert set(result["rows"][0])=={"id","date","income","expenses","loan","adults","children"}
            assert baseline in (0,1)
            for key in values:
                expected=sum(row[key] for row in result["rows"])/result["count"]
                assert abs(result["averages"][key]-expected)<0.001,(key,result["averages"],expected)
            older=call("statistics",who="c",token=admin_token,query={"days":30,"budgetBefore":result["rows"][0]["id"]})[0]["budget"]
            assert len(older["rows"])==baseline+2 and older["rows"][0]["income"]==4600
            call("statistics",who="c",token=admin_token,query={"budgetBefore":"invalid"},status=400)
            call("statistics-reset",{},who="b",status=403)
            assert call("statistics-reset",{},who="c",token=admin_token)[0]["ok"]
            empty=call("statistics",who="c",token=admin_token)[0]["budget"]
            assert empty["count"]==0 and empty["rows"]==[] and all(x is None for x in empty["averages"].values())
            assert json.loads(fixture("budget-window-count"))==0
            # Retain one synthetic row for the full/website backup restore assertions.
            assert call("statistics-event",event)[0]["ok"]
            print("PASS: consented rounded budget rows, 24-hour last-result deduplication and expiry, averages, admin-only list and complete reset")
            media_id="1c8b507a-2328-4167-8ea4-659dfb299d0d"
            # Small synthetic PDF. The media endpoint verifies MIME/signature.
            media_bytes=b"%PDF-1.4\n%%EOF\n"
            boundary="nic_ci_media_fixture"
            multipart=(
                f"--{boundary}\r\nContent-Disposition: form-data; name=\"id\"\r\n\r\n{media_id}\r\n"
                f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"fixture.pdf\"\r\n"
                "Content-Type: application/pdf\r\n\r\n"
            ).encode()+media_bytes+f"\r\n--{boundary}--\r\n".encode()
            def upload_media(target,status=200):
                media_request=urllib.request.Request("http://127.0.0.1:18765/?r=media-upload",
                    data=multipart.replace(media_id.encode(),target.encode()),headers={
                        "Origin":"https://nic-ci.test","X-NIC-Request":"1","X-NIC-CSRF":keys["c"],
                        "Cookie":"__Host-nic_session="+admin_token,"Content-Type":"multipart/form-data; boundary="+boundary})
                try: response=urllib.request.urlopen(media_request,timeout=10)
                except urllib.error.HTTPError as error:response=error
                with response:
                    result=json.load(response)
                    assert response.status==status,(response.status,status,result)
                    return result
            fixture("media-audit-guard","enable")
            try:
                upload_media("1c8b507a-2328-4167-8ea4-659dfb299d0e",503)
            finally:fixture("media-audit-guard","disable")
            assert upload_media(media_id)["media"]["id"]==media_id
            fixture("media-audit-guard","check")
            # Unpublished file is inaccessible. Publish via actual Admin settings.
            call("media",query={"id":media_id},status=404)
            settings=call("settings")[0]
            modified=json.loads(json.dumps(settings["settings"]))
            modified["mediaLibrary"]={media_id:{"name":"fixture.pdf","type":"pdf"}}
            saved=call("settings",{"settings":modified,"revision":settings["revision"]},"c",token=admin_token)[0]
            media_url="http://127.0.0.1:18765/?"+urllib.parse.urlencode({"r":"media","id":media_id})
            with urllib.request.urlopen(media_url,timeout=10) as response:
                assert response.read()==media_bytes
            call("settings",{"settings":settings["settings"],"revision":saved["revision"]},"c",token=admin_token)
            call("media",query={"id":media_id},status=404)
            fixture("media-audit-guard","deleted")
            # Real image fixtures: binary upload, private admin preview, public
            # publication, correct MIME/extension, exact bytes and deletion.
            images={
                "webp":("image/webp","UklGRjQAAABXRUJQVlA4ICgAAABwAQCdASoQABAAAUAmJaACdAF1AAD+7/24Hxcv/5Bj/Q1/gruwAAAA"),
                "png":("image/png","iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGPUqAhgIAUwkaR6VMOohiGlAQARNQEQYzCppQAAAABJRU5ErkJggg=="),
                "jpg":("image/jpeg","/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDm6KKKxPnj/9k=")
            }
            for index,(extension,(mime,encoded)) in enumerate(images.items(),1):
                target=f"1c8b507a-2328-4167-8ea4-659dfb299d{index:02d}"
                image_bytes=base64.b64decode(encoded)
                multipart=(
                    f"--{boundary}\r\nContent-Disposition: form-data; name=\"id\"\r\n\r\n{media_id}\r\n"
                    f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"fixture.{extension}\"\r\n"
                    f"Content-Type: {mime}\r\n\r\n"
                ).encode()+image_bytes+f"\r\n--{boundary}--\r\n".encode()
                item=upload_media(target)["media"]
                assert item["type"]=="image" and item["size"]==len(image_bytes)
                call("media",query={"id":target},status=404)
                url="http://127.0.0.1:18765/?"+urllib.parse.urlencode({"r":"media","id":target})
                request=urllib.request.Request(url,headers={"Cookie":"__Host-nic_session="+admin_token})
                with urllib.request.urlopen(request,timeout=10) as response:
                    assert response.read()==image_bytes
                    assert response.headers.get_content_type()==mime
                    assert response.headers["Cache-Control"]=="private, no-store"
                baseline=call("settings")[0]
                modified=json.loads(json.dumps(baseline["settings"]))
                if modified.get("mediaLibrary")==[]: modified["mediaLibrary"]={}
                modified.setdefault("mediaLibrary",{})[target]={"name":f"fixture.{extension}","type":"image"}
                saved=call("settings",{"settings":modified,"revision":baseline["revision"]},"c",token=admin_token)[0]
                with urllib.request.urlopen(url,timeout=10) as response:
                    assert response.read()==image_bytes
                    assert response.headers.get_content_type()==mime
                    assert response.headers["Content-Disposition"].endswith(f'.{extension}"')
                    assert response.headers["Cache-Control"].startswith("public")
                call("settings",{"settings":baseline["settings"],"revision":saved["revision"]},"c",token=admin_token)
                call("media",query={"id":target},status=404)
                print(f"PASS: {extension} upload, private preview, public MIME and byte roundtrip")

            # Finish an approved address change for a spare synthetic account.
            # No real mail is sent; verify code, changed address and old-session revocation.
            keys.update(json.loads(fixture("email-change-fixture")))
            assert call("email-change-status",who="9")[0]["change"]["stage"]=="approved"
            call("email-change-finish",{"code":"87654321"},"9",status=400)
            assert call("email-change-finish",{"code":"12345678"},"9")[0]["email"]=="email-new@example.test"
            call("email-change-status",who="9",status=401)
            fixture("cleanup-email-fixture")
            print("PASS: website statistics, published media byte roundtrip and approved email-change API")
            # Public demo template uses its own revision and only contains the
            # explicitly published synthetic snapshot. Existing settings and
            # account state are unaffected.
            assert call("me",who="c",token=admin_token)[0]["demoTemplateVersion"]==1
            assert call("demo-template")[0]=={"revision":0,"values":None,"updatedAt":None}
            ordinary_settings=call("settings")[0]
            personal_before=call("user-data",who="b",query=query("b"))[0]
            demo_draft={"modelVersion":2,"contactVersion":1,"contacts":{"demo-owner":["Vermieter/in","Fiktiv","Test"],
                "demo-tenant":["Mieter/in","Demo","Test"]},"objects":[{"id":"demo-object"}],
                "units":[{"id":"demo-unit","objectId":"demo-object"}],"leases":[{"id":"demo-lease","unitId":"demo-unit","tenantId":"demo-tenant"}],
                "fields":{},"rows":[],"ocrImportAudit":None}
            demo_archive=[{"id":"demo-report","objectId":"demo-object","unitId":"demo-unit","leaseId":"demo-lease",
                "pdfId":"demo-file-published-demo-report","report":["section","tenant-doc",None,[["p","",None,["Demo"]]]],
                "letter":[["div","<p>Fiktives Anschreiben</p>","letter-body","formatted"]],"demoPreview":True,
                "sentBy":"demo","sentAt":"2026-02-02T10:00:00Z"}]
            values={draft_key:json.dumps(demo_draft),"nic-settlement-archive-v1":json.dumps(demo_archive)}
            # Administrators can publish isolated demo settings, but cannot create
            # productive personal settlement data or files through the API itself.
            admin_before=call("user-data",who="c",query=query("c"),token=admin_token)[0]
            call("user-data",{"payload":{"values":values},"revision":admin_before["revision"]},"c",query("c"),token=admin_token,status=403)
            # Even an ordinary-shaped empty or independently created admin
            # test workspace is local; it cannot reach a personal account.
            local_test={"modelVersion":2,"contactVersion":1,"contacts":{"f5a6c1ca-d954-4ff4-87a2-966ea81c9f13":["Vermieter/in","Lokaler","Testbestand"]},
                "objects":[],"units":[],"leases":[],"fields":{},"rows":[]}
            local_values={draft_key:json.dumps(local_test),"nic-settlement-archive-v1":"[]"}
            call("user-data",{"payload":{"values":local_values},"revision":admin_before["revision"]},"c",query("c"),token=admin_token,status=403)
            call("user-data",{"payload":{"values":local_values},"revision":personal_before["revision"]},"c",query("b"),token=admin_token,status=409)
            assert call("user-data",who="b",query=query("b"))[0]==personal_before
            for kind in ("logos","attachments","pdfs","contactdocs","objectdocs"):
                call("user-documents",{"owner":owner("c"),"kind":kind,"action":"write","operations":[]},"c",token=admin_token,status=403)
            call("user-documents",{"owner":owner("c"),"kind":"migration","action":"migrate","values":values,"documents":[]},"c",token=admin_token,status=403)
            call("settlement-contact-migration",{"owner":owner("c"),"action":"apply","revision":admin_before["revision"]},"c",token=admin_token,status=403)
            call("settlement-pdf-download",{"pdfId":"demo-report"},"c",token=admin_token,status=403)
            call("settlement-send",{},"c",token=admin_token,status=403)
            call("settlement-mail-address",{"action":"test"},"c",token=admin_token,status=403)
            # Config-only admin exception: exact session owner + CSRF + global rules.
            # Never call the real provider or SMTP in this test.
            call("settlement-mail-oauth",{"action":"disconnect"},"c",token=admin_token,status=409)
            own_admin={"adminSettingsOwner":owner("c")}
            call("settlement-mail-oauth",{"action":"disconnect",**own_admin},"c",token=admin_token,csrf="invalid",status=403)
            call("settlement-mail-oauth",{"action":"disconnect","adminSettingsOwner":owner("b")},"c",token=admin_token,status=409)
            call("settlement-mail-address",{"action":"verify","email":"c@example.test","adminSettingsOwner":owner("b")},"c",token=admin_token,status=409)
            admin_address=call("me",who="c",token=admin_token)[0]["user"]["email"]
            verify={"action":"verify","email":admin_address,**own_admin}
            call("settlement-mail-address",verify,status=401)
            call("settlement-mail-address",verify,"c",token=admin_token,csrf="invalid",status=403)
            assert call("settlement-mail-address",verify,"c",token=admin_token)[0]["replyTo"]==admin_address
            assert call("settlement-mail-oauth",{"action":"disconnect",**own_admin},"c",token=admin_token)[0]["ok"]
            fixture("mail-access","hidden")
            try:
                call("settlement-mail-oauth",{"action":"disconnect",**own_admin},"c",token=admin_token,status=403)
            finally:
                fixture("mail-access","users")
            call("settlement-mail-address",{"action":"test",**own_admin},"c",token=admin_token,status=403)
            assert call("user-data",who="c",query=query("c"),token=admin_token)[0]==admin_before
            publication={"owner":owner("c"),"revision":0,"values":values,"confirmPublic":True}
            call("demo-template",publication,status=401)
            call("demo-template",publication,"b",status=403)
            call("demo-template",publication,"c",token=admin_token,csrf="invalid",status=403)
            call("demo-template",{**publication,"owner":owner("b")},"c",token=admin_token,status=409)
            call("demo-template",{**publication,"confirmPublic":False},"c",token=admin_token,status=400)
            call("demo-template",{**publication,"values":{**values,"private-key":"not allowed"}},"c",token=admin_token,status=400)
            invalid={**demo_archive[0],"sentTo":"private@example.test"}
            call("demo-template",{**publication,"values":{**values,"nic-settlement-archive-v1":json.dumps([invalid])}},"c",token=admin_token,status=400)
            published=call("demo-template",publication,"c",token=admin_token)[0]
            assert published["ok"] and published["revision"]==1
            public=call("demo-template")[0]
            assert public["values"]==values and public["revision"]==1 and public["updatedAt"] and set(public)=={"revision","values","updatedAt"}
            call("demo-template",publication,"c",token=admin_token,status=409)
            assert call("demo-template",{**publication,"revision":1},"c",token=admin_token)[0]["revision"]==2
            assert call("settings")[0]==ordinary_settings
            assert call("user-data",who="b",query=query("b"))[0]==personal_before
            print("PASS: administrator demo publication, public read, version conflict, isolated user/settings data")
            call("user-role",{"id":owner("c"),"role":"user"},"c",token=admin_token,status=409)
            call("user-role",{"id":owner("e"),"role":"employee"},"c",token=admin_token,status=403)
            edit_user={"id":owner("e"),"first_name":"Edited","last_name":"Fixture"}
            call("user-edit",edit_user,"c",token=admin_token,csrf="invalid",status=403)
            assert call("user-edit",edit_user,"c",token=admin_token)[0]["ok"]
            edited=call("users",who="c",token=admin_token,query={"q":"Edited Fixture"})[0]["users"]
            assert [(account["id"],account["role"]) for account in edited]==[(owner("e"),"user")]
            call("system-backup",{"action":"restore","passphrase":"synthetic password fixture","confirm":"RESTORE EMPTY DATABASE"},"b",status=403)
            keys["f"]=fixture("employee-policy","seed")
            call("users",who="f",status=403)
            call("employee-policy",who="f",status=403)
            call("employee-policy",{"rights":{"users.read":"allow"}},"f",status=403)
            assert call("employee-policy",who="c",token=admin_token)[0]["policy"]["rights"]==[]
            call("employee-policy",{"rights":{"users.read":"allow"}},"c",token=admin_token,status=403)
            fixture("employee-policy","allow")
            accounts=call("users",who="f")[0]["users"]
            assert accounts and all(account["role"]=="user" for account in accounts)
            assert call("user-edit",edit_user,"f")[0]["ok"]
            call("user-edit",{**edit_user,"id":owner("c")},"f",status=403)
            call("user-action",{"id":owner("c"),"action":"block"},"f",status=403)
            call("user-action",{"id":owner("e"),"action":"delete"},"f",status=403)
            call("user-action",{"id":owner("e"),"action":"unblock"},"f",status=403)
            fixture("employee-policy","deny")
            call("users",who="f",status=403)
            assert call("employee-workspace",who="f")[0]["rights"]["users.read"] is False
            call("employee-workspace",who="b",status=403)
            grant={"action":"create","owner":owner("e"),"product":"settlement","reason":"Kulanz","days":90,"quantity":3}
            call("product-grants",grant,"f",status=403)
            call("product-grants",{**grant,"product":"unknown"},"c",token=admin_token,status=400)
            grant_id=call("product-grants",grant,"c",token=admin_token)[0]["id"]
            assert call("product-access",who="b")[0]["grants"]==[]
            assert call("product-access",who="e")[0]["grants"][0]["status"]=="Aktiv"
            call("product-grants",{"action":"revoke","id":grant_id},"c",token=admin_token)
            assert call("product-access",who="e")[0]["grants"][0]["status"]=="Widerrufen"
            coupon={"action":"create","product":"own-report","label":"Supportaktion","code":"SUPPORT-2026",
                    "kind":"access","days":30,"maxUses":2,"validDays":7}
            coupon_id=call("coupons",coupon,"c",token=admin_token)[0]["id"]
            call("coupons",coupon,"c",token=admin_token,status=409)
            call("coupon-redeem",{"code":"SUPPORT-2026"},"b",status=409)
            call("coupons",{"action":"enable","id":coupon_id},"c",token=admin_token)
            from concurrent.futures import ThreadPoolExecutor
            def redeem():
                try:
                    call("coupon-redeem",{"code":"support-2026"},"b")
                    return True
                except AssertionError as error:
                    assert error.args[0][1]==409,error
                    return False
            with ThreadPoolExecutor(max_workers=2) as pool:
                wins=list(pool.map(lambda _:redeem(),range(2)))
            assert wins.count(True)==1
            call("coupons",{"action":"disable","id":coupon_id},"c",token=admin_token)
            call("coupon-redeem",{"code":"SUPPORT-2026"},"e",status=409)
            assert call("product-access",who="b")[0]["grants"][0]["status"]=="Aktiv"
            call("coupons",{**coupon,"kind":"percent","code":"SAVE-2026","value":101},"c",token=admin_token,status=400)
            fixture("employee-policy","commerce")
            delegate=call("employee-workspace",who="f")[0]["rights"]
            assert delegate["grants.create"] and delegate["coupons.create"] and not delegate["grants.permanent"]
            shorter={**grant,"days":30,"quantity":2}
            call("product-grants",grant,"f",status=403)
            call("product-grants",{**shorter,"days":None},"f",status=403)
            call("product-grants",{**shorter,"quantity":None},"f",status=403)
            call("product-grants",{**shorter,"owner":owner("c")},"f",status=403)
            assert call("product-grants",shorter,"f")[0]["ok"]
            call("product-grants",shorter,"f",status=409)
            call("product-grants",who="f",status=403)
            discount={**coupon,"kind":"percent","code":"STAFF-2026","value":21}
            call("coupons",discount,"f",status=403)
            call("coupons",{**discount,"kind":"fixed","value":501},"f",status=403)
            call("coupons",{**discount,"value":20,"maxUses":3},"f",status=403)
            draft=call("coupons",{**discount,"value":20},"f")[0]["id"]
            call("coupons",{"action":"enable","id":draft},"f",status=403)
            staff_coupon={**coupon,"product":"settlement","code":"STAFF-FREE","quantity":2}
            staff_id=call("coupons",staff_coupon,"f")[0]["id"]
            call("coupons",{"action":"enable","id":staff_id},"c",token=admin_token)
            call("coupon-redeem",{"code":"STAFF-FREE"},"e",status=409)
            assert call("coupon-redeem",{"code":"STAFF-FREE"},"b")[0]["ok"]
            call("coupons",{"action":"enable","id":draft},"c",token=admin_token,status=409)
            call("coupon-quote",{"code":"STAFF-2026","product":"own-report"},"b",status=409)
            call("settlement-pdf-download",{"pdfId":"c17337e3-ab29-4912-8b38-5e21bd4cce73"},"b",status=409)
            print(fixture("product-fulfillment"))
            download_doc={**doc,"owner":owner("b")}
            assert call("user-documents",download_doc,"b")[0]["ok"]
            state=call("user-data",who="b",query=query("b"))[0]
            record={"pdfId":"c17337e3-ab29-4912-8b38-5e21bd4cce73","unitId":"unit-1","year":"2026","periodStart":"2026-01-01","periodEnd":"2026-12-31"}
            state["payload"]["values"]["nic-settlement-archive-v1"]=json.dumps([record])
            call("user-data",state,"b",query("b"))
            grant_before=[g["remaining"] for g in call("product-access",who="b")[0]["grants"] if g["product"]=="settlement"]
            proc.terminate()
            proc.wait(timeout=10)
            config_path.write_text(enabled_config.replace("<?php return ","<?php $settings = ",1)
                                   + "\n$settings['pdf_quota_enabled'] = true; return $settings;")
            try:
                subprocess.run(["php","-r","$settings = require $argv[1]; exit(($settings['pdf_quota_enabled'] ?? false) === true ? 0 : 1);",str(config_path)],check=True)
                proc=start_server()
                for _ in range(50):
                    try:
                        assert call("health")[0]["ready"]
                        break
                    except (OSError,urllib.error.URLError):
                        time.sleep(.2)
                call("settlement-pdf-download",{"pdfId":"c17337e3-ab29-4912-8b38-5e21bd4cce73"},"e",status=404)
                assert call("settlement-pdf-download",{"pdfId":"c17337e3-ab29-4912-8b38-5e21bd4cce73"},"b")[0]["ok"]
                assert call("settlement-pdf-download",{"pdfId":"c17337e3-ab29-4912-8b38-5e21bd4cce73"},"b")[0]["ok"]
                grant_after=[g["remaining"] for g in call("product-access",who="b")[0]["grants"] if g["product"]=="settlement"]
                assert grant_before==[2] and grant_after==[1]
            finally:
                config_path.write_text(enabled_config)
            batch={k:v for k,v in shorter.items() if k!="product"}
            before=call("product-access",who="e")[0]["grants"]
            for invalid in [[],["own-report","unknown"],["own-report","own-report"]]:
                call("product-grants",{**batch,"products":invalid},"c",token=admin_token,status=400)
            call("product-grants",{**batch,"quantity":None,"products":["own-report","settlement"]},"f",status=403)
            assert len(call("product-access",who="e")[0]["grants"])==len(before)
            catalog=list(call("product-grants",who="c",token=admin_token)[0]["products"])
            created=call("product-grants",{**batch,"products":catalog},"c",token=admin_token)[0]["ids"]
            assert len(set(created))==len(catalog)
            rows=call("product-grants",who="c",token=admin_token)[0]["rows"]
            assert {g["product"] for g in rows if g["id"] in created and int(g["remaining"])==2}==set(catalog)

            copy_payload=lambda payload:json.loads(json.dumps(payload))
            before=call("user-data",who="b",query=query("b"))[0]
            other_before=call("user-data",who="e",query=query("e"))[0]
            check_migration={"owner":owner("b"),"action":"check","revision":before["revision"]}
            apply_migration={**check_migration,"action":"apply"}
            call("settlement-contact-migration",check_migration,status=401)
            call("settlement-contact-migration",check_migration,"e",status=409)
            call("settlement-contact-migration",check_migration,"b",csrf="invalid",status=403)
            assert call("settlement-contact-migration",check_migration,"b")[0]=={
                "ok":True,"changeRequired":True,"applied":False,"revision":before["revision"]
            }
            assert call("user-data",who="b",query=query("b"))[0]==before

            object_id=json.loads(before["payload"]["values"][draft_key])["objects"][0]["id"]
            def object_doc(key,owner_id,object_id):
                return {"owner":owner_id,"kind":"objectdocs","action":"write","operations":[{
                    "action":"add","key":key,"field":"blob","mime":"text/plain",
                    "binary":base64.b64encode(b"object fixture").decode(),
                    "value":{"id":key,"name":"fixture.txt","objectId":object_id}
                }]}
            assert call("user-documents",object_doc("f922385c-f1c9-4f7a-9c21-617e884a55e8",owner("b"),object_id),"b")[0]["ok"]
            call("user-documents",object_doc("9c8446aa-5f42-4e7a-a8ef-203b4c3d7836",owner("b"),"nonexistent-object"),"b",status=400)
            scoped={"owner":owner("b"),"kind":"objectdocs","action":"list","objectId":object_id}
            assert [r["id"] for r in call("user-documents",scoped,"b")[0]["records"]]==["f922385c-f1c9-4f7a-9c21-617e884a55e8"]
            call("user-documents",scoped,"e",status=409)
            get_object={"owner":owner("b"),"kind":"objectdocs","action":"get","key":"f922385c-f1c9-4f7a-9c21-617e884a55e8"}
            assert call("user-documents",get_object,"b")[0]["record"]["value"]["objectId"]==object_id
            assert call("user-documents",{**get_object,"owner":owner("e")},"e")[0]["record"] is None
            assert call("user-documents",{**get_object,"action":"write","operations":[{"action":"delete","key":"f922385c-f1c9-4f7a-9c21-617e884a55e8"}]},"b")[0]["ok"]

            def contact_doc(key,contact_id,mode="add"):
                return {"owner":owner("b"),"kind":"contactdocs","action":"write","operations":[{
                    "action":mode,"key":key,"field":"blob","mime":"text/plain",
                    "binary":base64.b64encode(b"contact fixture").decode(),
                    "value":{"id":key,"name":"fixture.txt","contactId":contact_id}
                }]}

            assert call("user-documents",contact_doc("fecc7ae6-710f-4248-a86b-7f630f16fbb6","0"),"b")[0]["ok"]
            assert call("user-documents",contact_doc("7ac8c497-14c2-45a0-a98d-b8a5a559891c","999"),"b")[0]["ok"]
            get_contact={"owner":owner("b"),"kind":"contactdocs","action":"get","key":"fecc7ae6-710f-4248-a86b-7f630f16fbb6"}
            original_document=call("user-documents",get_contact,"b")[0]["record"]
            original_config=config_path.read_text()
            try:
                call("settlement-contact-migration",{**apply_migration,"revision":0},"b",status=409)
                call("settlement-contact-migration",apply_migration,"b",status=400)
                assert call("user-data",who="b",query=query("b"))[0]==before
                assert call("user-documents",get_contact,"b")[0]["record"]==original_document
                delete_orphan={**get_contact,"action":"write","operations":[{"action":"delete","key":"7ac8c497-14c2-45a0-a98d-b8a5a559891c"}]}
                assert call("user-documents",delete_orphan,"b")[0]["ok"]
                result=call("settlement-contact-migration",apply_migration,"b")[0]
                assert result=={"ok":True,"changeRequired":True,"applied":True,"revision":before["revision"]+1}
                saved=call("user-data",who="b",query=query("b"))[0]
                contact_draft=json.loads(saved["payload"]["values"][draft_key])
                assert contact_draft["contactVersion"]==1
                contact_id=contact_draft["leases"][0]["tenantId"]
                assert contact_draft["contacts"]=={contact_id:["Mieter/in","Test","b"]}
                migrated_document=call("user-documents",get_contact,"b")[0]["record"]
                assert migrated_document["value"]["contactId"]==contact_id
                assert migrated_document["binary"]==original_document["binary"]
                listing={"owner":owner("b"),"kind":"contactdocs","action":"list","contactId":contact_id}
                assert call("user-documents",listing,"b")[0]=={"records":[migrated_document["value"]]}
                assert call("user-documents",{**listing,"contactId":"other-contact"},"b")[0]=={"records":[]}
                call("user-documents",listing,"e",status=409)
                assert call("user-documents",{**listing,"owner":owner("e")},"e")[0]=={"records":[]}
                call("user-documents",contact_doc("fecc7ae6-710f-4248-a86b-7f630f16fbb6","0","put"),"b",status=400)
                call("user-documents",contact_doc("fecc7ae6-710f-4248-a86b-7f630f16fbb6","nonexistent-id","put"),"b",status=400)
                assert call("user-documents",contact_doc("fecc7ae6-710f-4248-a86b-7f630f16fbb6",contact_id,"put"),"b")[0]["ok"]
                single_key="2f3ec47d-9888-4c4c-b228-4c2f39409384"
                assert call("user-documents",contact_doc(single_key,contact_id),"b")[0]["ok"]
                delete_single={"owner":owner("b"),"kind":"contactdocs","action":"write",
                    "operations":[{"action":"delete","key":single_key}]}
                candidate=contact_doc(single_key,contact_id,"put")["operations"][0]
                call("user-documents",{**delete_single,"operations":[*delete_single["operations"],candidate]},"b",status=400)
                assert call("user-documents",{**get_contact,"key":single_key},"b")[0]["record"] is not None
                assert call("user-documents",delete_single,"b")[0]["ok"]
                assert call("user-documents",delete_single,"b")[0]["ok"]
                assert call("user-documents",{**get_contact,"key":single_key},"b")[0]["record"] is None
                deleted_probe={"owner":owner("b"),"kind":"contactdocs","action":"check-deleted",
                    "keys":[single_key,"never-stored"]}
                assert call("user-documents",deleted_probe,"b")[0]=={"keys":[single_key]}
                call("user-documents",deleted_probe,"e",status=409)
                assert call("user-documents",{**deleted_probe,"owner":owner("e")},"e")[0]=={"keys":[]}
                for operation in ["put","add"]:
                    call("user-documents",contact_doc(single_key,contact_id,operation),"b",status=400)
                assert call("user-documents",contact_doc("76859a6c-45d3-4cd4-8425-cb0f1c32b100",contact_id),"b")[0]["ok"]
                assert call("user-documents",{**get_contact,"key":"76859a6c-45d3-4cd4-8425-cb0f1c32b100"},"b")[0]["record"] is not None
                protected={**query("b"),"namespace":"settlement-document-deletions"}
                call("user-data",{"payload":{},"revision":0},"b",protected,status=403)

                call("user-data",{"payload":before["payload"],"revision":saved["revision"]},"b",query("b"),status=409)
                assert call("settlement-contact-migration",{**apply_migration,"revision":saved["revision"]},"b")[0]=={
                    "ok":True,"changeRequired":False,"applied":False,"revision":saved["revision"]
                }
                archive_key="nic-settlement-archive-v1"
                archived=copy_payload(saved["payload"])
                archived["values"][archive_key]=json.dumps([*json.loads(archived["values"].get(archive_key,"[]")),{
                    "id":"be6fc36e-6ccf-4d9d-87d1-f19ac603b90a","history":[{"id":"previous-invoice","tenantId":contact_id}]
                }])
                archived_revision=call("user-data",{"payload":archived,"revision":saved["revision"]},"b",query("b"))[0]["revision"]
                removed=copy_payload(saved["payload"])
                draft_without_contact={**contact_draft,"contacts":{},"leases":[]}
                removed["values"][draft_key]=json.dumps(draft_without_contact)
                call("user-data",{"payload":removed,"revision":archived_revision},"b",query("b"),status=400)
                assert call("user-documents",get_contact,"b")[0]["record"] is not None
                cleared=call("user-data",{"payload":saved["payload"],"revision":archived_revision},"b",query("b"))[0]
                call("user-data",{"payload":removed,"revision":archived_revision},"b",query("b"),status=409)
                assert call("user-documents",get_contact,"b")[0]["record"] is not None
                removed["deletedContacts"]=["forged-contact"]
                deleted=call("user-data",{"payload":removed,"revision":cleared["revision"]},"b",query("b"))[0]
                assert deleted["deletedContacts"]==[contact_id]
                assert call("user-documents",get_contact,"b")[0]["record"] is None
                restored_attempt={"payload":saved["payload"],"revision":deleted["revision"]}
                call("user-data",restored_attempt,"b",query("b"),status=400)
                confirmed=call("user-data",who="b",query=query("b"))[0]
                assert confirmed["payload"]["deletedContacts"]==[contact_id]
                assert json.loads(confirmed["payload"]["values"][draft_key])==draft_without_contact
                replacement="866fbf22-3a0c-475e-9dc1-e298944a9804"
                new_payload=copy_payload(confirmed["payload"])
                new_payload["values"][draft_key]=json.dumps({**draft_without_contact,"contacts":{replacement:contact_draft["contacts"][contact_id]}})
                recreated=call("user-data",{"payload":new_payload,"revision":confirmed["revision"]},"b",query("b"))[0]
                assert recreated["deletedContacts"]==[contact_id]
                master_registry=recreated["deletedMasterRecords"]
                assert master_registry["leases"]==["lease-b"] and master_registry["terms"]==["a40820a8-7717-4e51-9079-c51e6c1a669b"]
                protected_master=copy_payload(new_payload)
                protected_master["values"][archive_key]=json.dumps([*json.loads(protected_master["values"].get(archive_key,"[]")),{"id":"065712e0-8eb2-4c98-9c2c-f6af1bd29484","objectId":"obj-b","unitId":"unit-b"}])
                protected=call("user-data",{"payload":protected_master,"revision":recreated["revision"]},"b",query("b"))[0]
                clear_master=copy_payload(new_payload)
                current=json.loads(clear_master["values"][draft_key])
                clear_master["values"][draft_key]=json.dumps({**current,"objects":[],"units":[]})
                call("user-data",{"payload":clear_master,"revision":protected["revision"]},"b",query("b"),status=400)
                cleared_archive=call("user-data",{"payload":new_payload,"revision":protected["revision"]},"b",query("b"))[0]
                assert call("user-documents",object_doc("423f382c-0b00-4ca4-9f03-838d9b615c2a",owner("b"),"obj-b"),"b")[0]["ok"]
                cleared_master=call("user-data",{"payload":clear_master,"revision":cleared_archive["revision"]},"b",query("b"))[0]
                assert call("user-documents",{**get_object,"key":"423f382c-0b00-4ca4-9f03-838d9b615c2a"},"b")[0]["record"] is None
                call("user-documents",object_doc("423f382c-0b00-4ca4-9f03-838d9b615c2a",owner("b"),"obj-b"),"b",status=400)
                assert cleared_master["deletedMasterRecords"]=={
                    **master_registry,"objects":["obj-b"],"units":["unit-b"],
                    "meters":["meter-b"],"readings":["47d3fea1-fda1-4f20-8ba5-b49652a949d3"],
                    "settlements":[*master_registry["settlements"],"065712e0-8eb2-4c98-9c2c-f6af1bd29484"]
                }
                call("user-data",{"payload":new_payload,"revision":cleared_master["revision"]},"b",query("b"),status=400)
                pdf_key="b022fc81-7604-413d-b9c4-4fe168a20f09"
                invoice_id="06987216-d708-47c6-81d0-722bcce434c1"
                stored_pdf={"kind":"pdfs","action":"write","owner":owner("b"),"operations":[{"action":"add","key":pdf_key,"field":"pdf","mime":"application/pdf",
                    "binary":base64.b64encode(b"%PDF-1.4 archive deletion fixture").decode(),"value":{"id":pdf_key}}]}
                assert call("user-documents",stored_pdf,"b")[0]["ok"]
                with_invoice=copy_payload(clear_master)
                with_invoice["values"][archive_key]=json.dumps([{"id":invoice_id,"pdfId":pdf_key,"year":"2025"}])
                invoice=call("user-data",{"payload":with_invoice,"revision":cleared_master["revision"]},"b",query("b"))[0]
                guard_pdf={**stored_pdf,"operations":[{"action":"delete","key":pdf_key}]}
                call("user-documents",guard_pdf,"b",status=400)
                assert call("user-documents",{"kind":"pdfs","action":"get","key":pdf_key,"owner":owner("b")},"b")[0]["record"] is not None
                without_invoice=copy_payload(clear_master)
                without_invoice["values"][archive_key]="[]"
                removed_invoice=call("user-data",{"payload":without_invoice,"revision":invoice["revision"]},"b",query("b"))[0]
                assert invoice_id in removed_invoice["deletedMasterRecords"]["settlements"]
                assert call("user-documents",{"kind":"pdfs","action":"get","key":pdf_key,"owner":owner("b")},"b")[0]["record"] is None
                call("user-documents",stored_pdf,"b",status=400)
                stale_pdf=copy_payload(with_invoice)
                stale_pdf["values"][archive_key]=json.dumps([{"id":"5b46d5d7-4b3b-4e56-92c7-d36e966845f4","year":"2025","history":[{"pdfId":pdf_key}]}])
                call("user-data",{"payload":stale_pdf,"revision":removed_invoice["revision"]},"b",query("b"),status=400)

                call("user-data",{"payload":with_invoice,"revision":removed_invoice["revision"]},"b",query("b"),status=400)
                assert call("user-data",who="e",query=query("e"))[0]==other_before
                keys.update(json.loads(fixture("guest-transfer-account")))
                temporary_id="cad8a46d-d049-4566-a4cb-04adab1859d3"
                guest_draft={"modelVersion":2,"contactVersion":1,"contacts":{temporary_id:["Mieter/in","Test","Gast"]},
                             "units":[{"id":"85397085-0c8b-4e9e-9499-c01d1f6cade2","objectId":"d6b3a955-97f6-4f4a-af8b-80bd498d9bb4"}],
                             "objects":[{"id":"d6b3a955-97f6-4f4a-af8b-80bd498d9bb4","fields":{"propertyName":"Guest fixture"}}],
                             "leases":[{"id":"35320559-ce49-4c5c-9884-c76f7efd552d","unitId":"85397085-0c8b-4e9e-9499-c01d1f6cade2","tenantId":temporary_id,"start":"2025-01-01","end":"","periods":[]}]}
                logo={"kind":"logos","action":"add","key":"current","value":"guest-logo"}
                attachment={"kind":"attachments","action":"add","key":"206019a5-4727-46fe-93c7-cca37cb17037","field":"pdf","mime":"application/pdf",
                            "binary":base64.b64encode(b"%PDF-1.4 guest fixture").decode(),
                            "value":{"id":"206019a5-4727-46fe-93c7-cca37cb17037","leaseId":"35320559-ce49-4c5c-9884-c76f7efd552d","unitId":"85397085-0c8b-4e9e-9499-c01d1f6cade2","tenantId":temporary_id}}
                request={"owner":owner("d"),"kind":"migration","action":"migrate","values":{draft_key:json.dumps(guest_draft)},
                         "documents":[logo,attachment]}
                call("user-documents",request,status=401)
                # Fresh registered account, direct API: reject noncanonical new ID
                # and accept a real UUID in the normal personal save route.
                bad_draft={**guest_draft,"contacts":{"custom-contact":["Mieter/in","Test","Gast"]},"leases":[]}
                call("user-data",{"payload":{"values":{draft_key:json.dumps(bad_draft)}},"revision":0},"d",query("d"),status=400)
                assert call("user-data",who="d",query=query("d"))[0]=={"payload":None,"revision":0}
                invalid_attachment={**attachment,"value":{**attachment["value"],"tenantId":contact_id}}
                call("user-documents",{**request,"documents":[logo,invalid_attachment]},"d",status=400)
                assert call("user-data",who="d",query=query("d"))[0]=={"payload":None,"revision":0}
                assert call("user-documents",{"owner":owner("d"),"kind":"logos","action":"list"},"d")[0]=={"keys":[]}
                assert call("user-documents",request,"d")[0]=={"ok":True,"revision":1}
                guest_saved=call("user-data",who="d",query=query("d"))[0]
                assert json.loads(guest_saved["payload"]["values"][draft_key])==guest_draft
                noncanonical={**guest_draft,"objects":[*guest_draft["objects"],{"id":"other-object","fields":{"propertyName":"Other"}}]}
                call("user-data",{"payload":{"values":{draft_key:json.dumps(noncanonical)}},"revision":guest_saved["revision"]},"d",query("d"),status=400)
                unchanged=copy_payload(guest_saved)
                updated=call("user-data",unchanged,"d",query("d"))[0]
                guest_saved=call("user-data",who="d",query=query("d"))[0]
                assert updated["revision"]==guest_saved["revision"] and json.loads(guest_saved["payload"]["values"][draft_key])==guest_draft
                guest_file=call("user-documents",{"owner":owner("d"),"kind":"attachments","action":"get","key":"206019a5-4727-46fe-93c7-cca37cb17037"},"d")[0]["record"]
                assert guest_file["value"]["tenantId"]==temporary_id and guest_file["binary"]==attachment["binary"]
                call("user-documents",request,"d",status=409)
                call("user-documents",{**request,"owner":owner("b")},"d",status=409)
                assert call("user-data",who="d",query=query("d"))[0]==guest_saved
                short_contact="b32bdbc3-2246-4d61-9146-9aaeb0a90628"
                short_draft=json.loads(json.dumps(guest_draft))
                short_draft["contacts"][short_contact]=["Untermieter","Short","Fixture"]
                short_draft["leases"][0]["residents"]=[{"id":"7ba77c81-97af-4bdb-9065-176810ca86cb","contactId":short_contact,"role":"Untermieter","start":"2025-03-01","end":"2025-03-31","shortTerm":{"amountCents":150000,"basis":"total","includeSurplus":True}}]
                short_payload=copy_payload(guest_saved["payload"])
                short_payload["values"][draft_key]=json.dumps(short_draft)
                invalid_short=json.loads(json.dumps(short_draft));invalid_short["leases"][0]["residents"][0]["shortTerm"]["amountCents"]=-1
                bad_payload=copy_payload(guest_saved["payload"]);bad_payload["values"][draft_key]=json.dumps(invalid_short)
                call("user-data",{"payload":bad_payload,"revision":guest_saved["revision"]},"d",query("d"),status=400)
                call("user-data",{"payload":short_payload,"revision":guest_saved["revision"]},"d",query("d"))
                assert json.loads(call("user-data",who="d",query=query("d"))[0]["payload"]["values"][draft_key])==short_draft
                call("user-data",who="b",query=query("d"),status=409)
                for basis in ("total","monthly"):
                    current=call("user-data",who="d",query=query("d"))[0]
                    short_draft["leases"][0]["residents"][0]["end"]=""
                    short_draft["leases"][0]["residents"][0]["shortTerm"]["basis"]=basis
                    payload=copy_payload(current["payload"])
                    payload["values"][draft_key]=json.dumps(short_draft)
                    call("user-data",{"payload":payload,"revision":current["revision"]},"d",query("d"))
                    assert json.loads(call("user-data",who="d",query=query("d"))[0]["payload"]["values"][draft_key])==short_draft
                current=call("user-data",who="d",query=query("d"))[0]
                short_draft["leases"][0]["residents"][0]["shortTerm"]["deductAncillary"]=True
                payload=copy_payload(current["payload"])
                payload["values"][draft_key]=json.dumps(short_draft)
                invalid=json.loads(json.dumps(short_draft))
                invalid["leases"][0]["residents"][0]["shortTerm"]["deductAncillary"]="true"
                invalid_payload=copy_payload(current["payload"]);invalid_payload["values"][draft_key]=json.dumps(invalid)
                call("user-data",{"payload":invalid_payload,"revision":current["revision"]},"d",query("d"),status=400)
                call("user-data",{"payload":payload,"revision":current["revision"]},"d",query("d"))
                round_trip=json.loads(call("user-data",who="d",query=query("d"))[0]["payload"]["values"][draft_key])
                assert round_trip==short_draft and round_trip["leases"][0]["periods"]==guest_draft["leases"][0]["periods"]
                # Dated conditions live on the existing resident; initial values and
                # main tenancy must not be overwritten. Validate through real API.
                current=call("user-data",who="d",query=query("d"))[0]
                resident=short_draft["leases"][0]["residents"][0]
                resident["shortTerm"]["terms"]=[
                    {"id":"22468b86-df99-4211-8c77-bbb987c84a81","validFrom":"2026-01-01","amountCents":155000,"basis":"monthly","includeSurplus":True,"deductAncillary":True},
                    {"id":"c2ccf55b-2a7f-4d94-8ab8-01ccf68d8a21","validFrom":"2027-01-01","amountCents":160000,"basis":"monthly","includeSurplus":False}
                ]
                def dated_short_payload(data):
                    payload=copy_payload(current["payload"]);payload["values"][draft_key]=json.dumps(data)
                    return {"payload":payload,"revision":current["revision"]}
                for field,value in (("id","invalid"),("id",resident["shortTerm"]["terms"][0]["id"]),("validFrom","2026-01-01"),("validFrom","2025-03-01"),("validFrom","2027-02-30"),("amountCents",-1),("basis","week"),("includeSurplus","true"),("deductAncillary","true")):
                    invalid=json.loads(json.dumps(short_draft))
                    invalid["leases"][0]["residents"][0]["shortTerm"]["terms"][1][field]=value
                    call("user-data",dated_short_payload(invalid),"d",query("d"),status=400)
                invalid=json.loads(json.dumps(short_draft));invalid["leases"][0]["residents"][0]["end"]="2026-12-31"
                call("user-data",dated_short_payload(invalid),"d",query("d"),status=400)
                invalid=json.loads(json.dumps(short_draft));invalid["leases"][0]["end"]="2026-12-31"
                call("user-data",dated_short_payload(invalid),"d",query("d"),status=400)
                assert call("user-data",who="d",query=query("d"))[0]==current
                call("user-data",dated_short_payload(short_draft),"d",query("d"))
                dated=call("user-data",who="d",query=query("d"))[0]
                assert json.loads(dated["payload"]["values"][draft_key])==short_draft
                assert json.loads(dated["payload"]["values"][draft_key])["leases"][0]["periods"]==guest_draft["leases"][0]["periods"]
                call("user-data",who="b",query=query("d"),status=409)
                selected_statistics={"showEstimate":False,"years":{},"tiles":list(reversed(tile_order))}
                tile_payload=copy_payload(dated["payload"])
                tile_payload["values"][statistics_key]=json.dumps(selected_statistics)
                call("user-data",{"payload":tile_payload,"revision":dated["revision"]},"d",query("d"))
                tile_saved=call("user-data",who="d",query=query("d"))[0]
                assert json.loads(tile_saved["payload"]["values"][statistics_key])==selected_statistics
                assert json.loads(call("user-data",who="b",query=query("b"))[0]["payload"]["values"][statistics_key])["tiles"]==tile_order
                call("user-data",who="b",query=query("d"),status=409)
                print("PASS: personal statistics tile order persisted by account, backwards-compatible preferences, invalid keys and duplicate orders rejected, encrypted backup roundtrip")
                # Deleting an actual subtenant assignment must honor archived
                # positive, included conditions without protecting unpaid ones.
                import uuid
                deletion_draft=json.loads(json.dumps(short_draft))
                principal=deletion_draft["leases"][0]
                protected_resident=principal["residents"][0]["id"]
                def create_resident(start,end,config=None):
                    contact=str(uuid.uuid4());rid=str(uuid.uuid4())
                    deletion_draft["contacts"][contact]=["Untermieter","Delete","Fixture"]
                    item={"id":rid,"contactId":contact,"role":"Untermieter","start":start,"end":end}
                    if config is not None:item["shortTerm"]=config
                    principal["residents"].append(item)
                    return rid
                unpaid=create_resident("2026-03-01","2026-03-31")
                zero=create_resident("2026-04-01","2026-04-30",{"amountCents":0,"basis":"monthly","includeSurplus":True})
                excluded=create_resident("2026-05-01","2026-05-31",{"amountCents":100000,"basis":"monthly","includeSurplus":False})
                unbilled=create_resident("2027-03-01","2027-03-31",{"amountCents":100000,"basis":"monthly","includeSurplus":True})
                no_archive=create_resident("2026-06-01","2026-06-30",{"amountCents":100000,"basis":"monthly","includeSurplus":True})
                def save_delete_case(data,records,status=200):
                    current=call("user-data",who="d",query=query("d"))[0]
                    payload=copy_payload(current["payload"])
                    payload["values"][draft_key]=json.dumps(data)
                    payload["values"][archive_key]=json.dumps(records)
                    return call("user-data",{"payload":payload,"revision":current["revision"]},"d",query("d"),status=status)
                save_delete_case(deletion_draft,[])
                principal["residents"]=[r for r in principal["residents"] if r["id"]!=no_archive]
                save_delete_case(deletion_draft,[])
                archived_record={"id":str(uuid.uuid4()),"unitId":principal["unitId"],"year":"2026","periodStart":"2026-01-01","periodEnd":"2026-12-31"}
                save_delete_case(deletion_draft,[archived_record])
                before_delete=call("user-data",who="d",query=query("d"))[0]
                blocked=json.loads(json.dumps(deletion_draft))
                blocked["leases"][0]["residents"]=[r for r in blocked["leases"][0]["residents"] if r["id"]!=protected_resident]
                save_delete_case(blocked,[archived_record],400)
                save_delete_case(blocked,[],400)
                assert call("user-data",who="d",query=query("d"))[0]==before_delete
                principal["residents"]=[r for r in principal["residents"] if r["id"] not in (unpaid,zero,excluded,unbilled)]
                save_delete_case(deletion_draft,[archived_record])
                after_delete=call("user-data",who="d",query=query("d"))[0]
                assert json.loads(after_delete["payload"]["values"][draft_key])==deletion_draft
                assert json.loads(after_delete["payload"]["values"][archive_key])==[archived_record]
                assert principal["periods"]==guest_draft["leases"][0]["periods"]
                print("PASS: subtenant deletion direct API allows unbilled, unpaid, zero and excluded assignments; blocks archived paid terms and preserves archive")
                print("PASS: dated short-term condition API roundtrip, rejected duplicate IDs and dates, bounds, invalid values and foreign ownership")
                print("PASS: short-term metadata validated, saved and retrieved through tenant-isolated API including open end dates for both bases and ancillary deduction")
            finally:
                config_path.write_text(original_config)
            print("PASS: contact migration preflight, owner isolation, revision locking, transaction rollback and document relationships")
            print("PASS: contact deletion registry, archive protection, document cleanup, stale writes and rejected ID reuse")
            print("PASS: authenticated guest transfer, attachment rollback, ownership and existing-account protection")
            print(fixture("backup-contact-guard"))
            print(fixture("backup-current"))
            print(fixture("backup-scoped"))
            last_backup_factor={}
            def backup_call(scope, action, status=200, **extra):
                auth=json.loads(fixture("backup-api-factor"))
                last_backup_factor.update(auth)
                keys["c"]=auth["csrf"]
                return call("system-backup", {"scope":scope,"action":action,"passphrase":"synthetic API test password","secondFactor":auth["factor"],**extra},"c",status=status)[0]
            # Exercise each scope through the actual one-request restore path.
            # User/full restore clears temporary sessions and rate limits; test
            # the read-only/failed cases before the successful restore.
            for scope,other in (("users","website"),("website","users"),("full",None)):
                before=json.loads(fixture("backup-api-hashes"))
                exported=backup_call(scope,"export")
                assert exported["scope"]==scope
                backup=exported["backup"]
                if other:
                    backup_call(other,"check",status=400,backup=backup)
                    fixture("backup-api-mutate",scope)
                else:
                    fixture("backup-api-mutate","users")
                    fixture("backup-api-mutate","website")
                changed=json.loads(fixture("backup-api-hashes"))
                if other:
                    assert before[scope]!=changed[scope] and before[other]==changed[other]
                else:
                    assert all(before[key]!=changed[key] for key in before)
                checked=backup_call(scope,"check",backup=backup)
                assert checked["scope"]==scope and checked["ok"] and "proof" not in checked and "expires" not in checked
                assert json.loads(fixture("backup-api-hashes"))==changed
                assert call("maintenance-status")[0]["maintenance"] is False
                if scope=="users":
                    # Confirm and freshly authenticate every restore; a code
                    # consumed by the check cannot authorize a second action.
                    result=call("system-backup",{"scope":scope,"action":"restore-confirmed","passphrase":"synthetic API test password","backup":backup,"confirm":"RESTORE CURRENT DATABASE"},"c",status=403)[0]
                    assert result["code"]=="fresh_totp_required"
                    result=call("system-backup",{"scope":scope,"action":"restore-confirmed","passphrase":"synthetic API test password","secondFactor":last_backup_factor["factor"],"backup":backup,"confirm":"RESTORE CURRENT DATABASE"},"c",status=403)[0]
                    assert result["code"]=="fresh_totp_required"
                    backup_call(scope,"restore-confirmed",status=403,backup=backup)
                    backup_call(other,"restore-confirmed",status=400,backup=backup,confirm="RESTORE CURRENT DATABASE")
                    backup_call(scope,"restore-confirmed",status=400,backup=backup,confirm="RESTORE CURRENT DATABASE",passphrase="wrong synthetic password")
                    assert json.loads(fixture("backup-api-hashes"))==changed
                    assert call("maintenance-status")[0]["maintenance"] is False
                restored=backup_call(scope,"restore-confirmed",backup=backup,confirm="RESTORE CURRENT DATABASE")
                assert restored["scope"]==scope and restored["restoredCurrent"] and restored["recovery"]
                assert json.loads(fixture("backup-api-hashes"))==before
                assert call("maintenance-status")[0]["maintenance"] is False
            print("PASS: actual authenticated API three scoped exports, read-only check, one-factor confirmed restore, invalid factor/confirmation/passphrase, recovery and byte-exact scope isolation")
            print(fixture("backup-v2"))
            print("PASS: maintenance blocks read/write/login; MariaDB, real PHP API, owner isolation, revisions, document export, recovery reenrollment and deletion")
            evidence={}
            for line in trace_file.read_text().splitlines():
                route,operation,table=json.loads(line)
                if route in {"system-backup","health","setup"}:
                    continue # Do not let generic backup reads or initialization prove usage.
                evidence.setdefault(table,{}).setdefault(operation,set()).add(route)
            canonical=set(__import__("re").findall(r"CREATE TABLE IF NOT EXISTS (nic_[a-z_]+)",(private/"schema.sql").read_text()))
            assert set(evidence)==canonical,("Runtime functional SQL missing or unexpected",sorted(canonical-set(evidence)),sorted(set(evidence)-canonical))
            print(f"PASS: all {len(canonical)} tables had successful functional SQL in real API paths (not setup/health/backup)")
            for table,operations in sorted(evidence.items()):
                print("TABLE-USE",table, json.dumps({op:sorted(routes) for op,routes in sorted(operations.items())}))
        finally:
            proc.terminate();proc.wait(timeout=10)
