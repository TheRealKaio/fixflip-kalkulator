(() => {
  'use strict';
  const prefix = 'nic-settlement-demo-v1:';
  const selection = prefix + 'active';
  const guest = 'guest';
  const assetBase = new URL('import-samples/demo/',document.currentScript?.src||location.href);
  const documents = [
    ['Hausgeldabrechnung','hausgeldabrechnung.pdf'],
    ['Hausgeldabrechnung mit fehlenden Angaben','hausgeldabrechnung-unvollstaendig.pdf'],
    ['Hausgeldabrechnung mit Heizkostenanlage','hausgeldabrechnung-mit-heizkostenanlage.pdf'],
    ['Wohnraummietvertrag','mietvertrag.pdf'],
    ['Finanzierungsunterlagen','finanzierung.pdf'],
    ['Zählerdokumentation','zaehler.pdf'],
    ['Kontakte, Objekte und Einheiten (Excel)','stammdaten.xlsx'],
    ['Kontakte, Objekte und Einheiten (CSV)','stammdaten.csv']
  ];
  const archivedExamples = {
    'demo-file-eimsbuettel':documents[0][1],
    'demo-file-norderstedt':documents[2][1]
  };
  let owner, initialized = false, initialization, handleChange, accessCheck;
  let activeStore, changing = false;
  const account = () => window.NICAccess?.user?.id == null ? guest : String(window.NICAccess.user.id);
  const scopeKey = id => prefix + (id === guest ? guest : 'account:' + encodeURIComponent(id));
  const selected = id => id === guest || sessionStorage.getItem(selection) === id;

  function openStore(id, seed, storage = localStorage) {
    const key = scopeKey(id);
    const fresh = () => JSON.stringify({generation: crypto.randomUUID(), values: seed()});
    let snapshot = storage.getItem(key);
    if (snapshot === null) {
      snapshot = fresh();
      storage.setItem(key, snapshot);
    }
    let data = JSON.parse(snapshot);
    function assertCurrent() {
      if (storage.getItem(key) !== snapshot) throw Error('Die Demo-Daten wurden in einem anderen Tab geändert. Bitte neu laden.');
    }
    function write(serialized) {
      assertCurrent();
      storage.setItem(key, serialized);
      snapshot = serialized;
      data = JSON.parse(serialized);
    }
    return {
      key,
      get database() { return 'nic-settlement-demo-files-v1-' + data.generation; },
      getItem(name) { return Object.hasOwn(data.values, name) ? data.values[name] : null; },
      setItems(entries) { write(JSON.stringify({...data, values: {...data.values, ...entries}})); },
      assertCurrent,
      reset() { write(fresh()); }
    };
  }

  function seed() {
    const year = 2025;
    const examples = [
      ['Hamburg-Eimsbüttel', '20255', '78', '3', 28500000, 850, 21000000],
      ['Hamburg-Schnelsen', '22457', '62', '2', 19500000, 670, 0],
      ['Norderstedt', '22846', '105', '4', 34500000, 950, 25500000]
    ];
    const contacts = {
      'demo-owner':['Vermieter/in','Elin','Beispiel'],
      'demo-manager':['Verwalter/in','Taro','Muster'],
      'demo-a':['Mieter/in','Jona','Beispielfeld'],
      'demo-b':['Mieter/in','Kira','Musterhain'],
      'demo-c':['Mieter/in','Rika','Beispielbach'],
      'demo-d':['Mieter/in','Mika','Musterufer'],
      'demo-resident':['Mitbewohner','Nola','Demoberg'],
      'demo-subtenant':['Untermieter','Juri','Beispielrain']
    };
    // The existing contact tuple stores the optional contract partner at index 16.
    contacts['demo-b'][16]={firstName:'Levin',lastName:'Musterhain'};
    const meters = (id,multiplier,missing = false) => [{
      id:'demo-meter-'+id,kind:'meter-cold-water',label:'Kaltwasser',number:'DEMO-'+id,location:'Hausanschluss',
      unit:'m³',installed:'2022-01-01',active:true,
      readings:[2023,2024,2025].filter(y=>!missing||y!==2025).map((y,i)=>({
        id:'demo-reading-'+id+'-'+y,date:y+'-12-31',value:String(multiplier*(i+1)),method:'Vor Ort',note:'Beispielwert'
      }))
    }];
    const objects = examples.map(([place, postal, area, , valueCents, , principalCents], i) => ({
      id:'demo-object-' + i, wg:i === 2, meters:meters('O'+i,245),
      heatingMaster:{supply:i===1?'floor':'central',energy:i===2?'heat-district':'heat-gas',
        water:i===1?'water-gas':'water-heating',technology:'',note:''},
      fields:{propertyName:'WEG Beispielhof ' + place, propertyPostal:postal, propertyCity:place,
        propertyStreet:'Demo-Hof ' + (i + 1), propertyArea:String(Number(area) * 5), propertyUnits:'5',
        propertyOwnershipShare:'1000', objectLandlord:'demo-owner', objectManager:'demo-manager', propertyBuildYear:String(1989 + i * 7)},
      financingProfile:{status:principalCents?'financed':'unfinanced',startYear:principalCents?2022:null,
        termMonths:principalCents?360:null,principalCents:principalCents||null,monthlyRateCents:principalCents?105000:null,
        monthlyInterestCents:principalCents?52500:null,annualDepreciationCents:Math.round(valueCents*.016)}
    }));
    const units = objects.map((object,i) => ({
      id:'demo-unit-' + i, objectId:object.id, name:'WE ' + (i + 1), floor:'1. OG',
      area:examples[i][2], objectArea:examples[i][2], rooms:examples[i][3], share:'200/1000',
      meters:meters('E'+i,49,i===1)
    }));
    const leases = [['a',0,850,120,70],['b',1,670,95,0],['c',2,480,65,45],['d',2,470,65,45]]
      .map(([letter,i,rent,operatingCosts,heatingCosts]) => ({
        id:'demo-lease-' + letter, tenantId:'demo-' + letter, unitId:units[i].id, start:'2023-01-01', end:'',
        periods:[2023, 2025].map(y => ({id:'demo-terms-' + letter + '-' + y, validFrom:y+'-01-01',
          coldRent:String(rent-(y===2023?25:0)),operatingCosts:String(operatingCosts),heatingCosts:String(heatingCosts)}))
      }));
    leases[0].residents=[{id:'demo-resident-1',contactId:'demo-resident',role:'Mitbewohner',start:'2025-02-01',end:''}];
    leases[2].residents=[{id:'demo-resident-2',contactId:'demo-subtenant',role:'Untermieter',start:'2025-03-01',end:''}];
    const position = (block,label,amount) => [block,[label,'Direktzuordnung','','','',amount],[],{directImported:true}];
    const rows = i => [
      position('umlagefaehig','Wasser und Abwasser','480,00'),
      position('umlagefaehig','Hausmeister','720,00'),
      position('umlagefaehig','Heizung und Warmwasser',i===2?'1.020,00':'780,00'),
      position('nicht_umlagefaehig','Verwaltungskosten','360,00'),
      position('ruecklage','Zuführung zur Erhaltungsrücklage','600,00')
    ];
    const fields = (i,y) => {
      const o=objects[i].fields,u=units[i];
      return {objectName:o.propertyName,objectStreet:o.propertyStreet,objectPostal:o.propertyPostal,
        objectCity:o.propertyCity,billingObjectArea:o.propertyArea,billingObjectUnits:o.propertyUnits,
        billingObjectShare:o.propertyOwnershipShare,billingBuildYear:o.propertyBuildYear,billingObjectLandlord:o.objectLandlord,
        billingObjectManager:o.objectManager,billingLandlord:o.objectLandlord,reviewUnit:u.name,unitLocation:u.floor,
        billingUnitArea:u.area,billingUnitObjectArea:u.objectArea,billingUnitShare:u.share,
        wizardYear:String(y),wizardFrom:y+'-01-01',wizardTo:y+'-12-31'};
    };
    const positionRows = (i,y) => rows(i).map(([block,values,flags,timing])=>{
      if(i!==2||block!=='umlagefaehig')return [block,values,flags,timing];
      const tenants=leases.filter(lease=>lease.unitId===units[i].id);
      const day=date=>Date.parse(date)/86400000;
      const weights=tenants.map(lease=>[
        JSON.stringify([units[i].id,lease.id,day(y+'-01-01'),day(y+'-12-31')]),50
      ]);
      return [block,values,flags,{...timing,wgWeights:Object.fromEntries(weights)}];
    });
    const archive = [2023,2024,year].flatMap(y => [0,2].map(i => ({
      id:'demo-archive-'+i+'-'+y, objectId:objects[i].id, unitId:units[i].id,
      year:String(y),objectName:objects[i].fields.propertyName,unit:units[i].name,periodStart:y+'-01-01',periodEnd:y+'-12-31',savedAt:(y+1)+'-02-01T12:00:00Z',
      ...(y===year?{pdfId:i===0?'demo-file-eimsbuettel':'demo-file-norderstedt'}:{}),
      editData:{fields:fields(i,y),rows:positionRows(i,y),
        master:JSON.stringify([objects[i],units[i],leases.filter(l=>l.unitId===units[i].id)]),
        payments:Object.fromEntries(leases.filter(l=>l.unitId===units[i].id).map(l=>{
          const terms=l.periods.findLast(p=>p.validFrom<=y+'-01-01');
          return [JSON.stringify([l.id,y+'-01-01',y+'-12-31']),String(12*(Number(terms.operatingCosts)+Number(terms.heatingCosts)))];
        }))}
    })));
    return {
      'nic-settlement-draft-v1':JSON.stringify({
        contactVersion:1,modelVersion:2,objects,units,leases,contacts,fields:fields(1,year),
        rows:[rows(1)[0],['umlagefaehig',['Hausmeister','','720,00','','',''],['key','result'],{}]],
        ocrImportAudit:{phase:'Vorbereiteter Beispielimport',imported:2,reviewRequired:true,periodFrom:year+'-01-01',periodTo:year+'-12-31'}
      }),
      'nic-settlement-archive-v1':JSON.stringify(archive)
    };
  }

  function makeButton(text, handler, className = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.onclick = handler;
    return button;
  }

  function dialog(title, text, actions, hint) {
    const modal = document.createElement('dialog');
    modal.className = 'nic-auth-dialog nic-demo-dialog';
    modal.setAttribute('aria-label', title);
    const heading = document.createElement('h2');
    heading.textContent = title;
    const description = document.createElement('p');
    description.textContent = text;
    const buttons = document.createElement('div');
    buttons.className = 'nic-auth-actions';
    for (const [label, action, primary] of actions) {
      const button = makeButton(label, async () => {
        for (const item of buttons.children) item.disabled = true;
        try { await action(modal); }
        catch (error) {
          status.textContent = error.message;
          for (const item of buttons.children) item.disabled = false;
        }
      }, primary ? 'nic-demo-primary' : '');
      buttons.append(button);
    }
    const status = document.createElement('p');
    status.setAttribute('role','status');
    const header = document.createElement('header');
    header.className = 'nic-demo-dialog-head';
    header.append(heading,makeButton('Schließen',()=>modal.close(),'nic-demo-close'));
    modal.append(header,description,buttons);
    if (hint) {
      const note = document.createElement('p');
      note.textContent = hint;
      modal.append(note);
    }
    modal.append(status);
    modal.addEventListener('close',()=>modal.remove(),{once:true});
    modal.addEventListener('click',event=>{if(event.target===modal)modal.close();});
    document.body.append(modal);
    modal.showModal();
    return modal;
  }

  async function change(enable) {
    const id = account();
    if (id === guest || changing || !initialized || id !== owner) return;
    changing = true;
    try {
      await handleChange?.();
      if (account() !== id) throw Error('Das Benutzerkonto wurde gewechselt.');
      if (enable) {
        sessionStorage.setItem(selection,id);
        const workspace=new URL('../../nebenkostenabrechnung/?modus=manuell',assetBase);
        if (!/\/nebenkostenabrechnung(?:\/index\.html|\/)?$/.test(location.pathname)||!location.search.includes('modus=')) {
          location.assign(workspace);
          return;
        }
      } else sessionStorage.removeItem(selection);
      location.reload();
    } finally { changing = false; }
  }

  function store() {
    if (!initialized || owner !== account() || !selected(owner)) throw Error('Der Demo-Datenspeicher ist nicht verfügbar.');
    return activeStore ??= openStore(owner, seed);
  }

  async function confirmReset() {
    const title = 'Demo-Daten wiederherstellen?';
    const message = 'Alle Änderungen an den Demo-Daten werden zurückgesetzt. Ihre persönlichen Daten bleiben unverändert.';
    const confirmed = window.NICConfirm ? await window.NICConfirm(message,{title,action:'Wiederherstellen'}) :
      window.confirm(title + '\n\n' + message);
    if (!confirmed) return;
    const current = store();
    const database = current.database;
    current.reset();
    indexedDB.deleteDatabase(database);
    location.reload();
  }

  async function openPdfPreview(label, url, trigger) {
    if (accessCheck?.('download') !== 'all') return;
    const modal = document.createElement('dialog');
    modal.className = 'nic-auth-dialog nic-demo-pdf';
    modal.setAttribute('aria-label',label);
    const header = document.createElement('header');
    header.className = 'nic-demo-dialog-head';
    const title = document.createElement('h2');
    title.textContent = label;
    const close = makeButton('Schließen',()=>modal.close(),'nic-demo-close');
    close.autofocus = true;
    header.append(title,close);
    const pages = document.createElement('div');
    pages.className = 'nic-demo-pdf-pages';
    pages.setAttribute('role','region');
    pages.setAttribute('aria-label','PDF-Seiten');
    pages.tabIndex = 0;
    const status = document.createElement('p');
    status.setAttribute('role','status');
    status.textContent = 'PDF wird geladen …';
    pages.append(status);
    const download = document.createElement('a');
    download.href = url.href;
    download.download = url.pathname.split('/').pop();
    download.textContent = 'PDF herunterladen';
    download.addEventListener('click',event=>{
      if (accessCheck?.('download') !== 'all') event.preventDefault();
    });
    const footer = document.createElement('footer');
    footer.append(download);
    modal.append(header,pages,footer);
    const controller = new AbortController();
    let task;
    modal.addEventListener('close',()=>{
      controller.abort();
      void task?.destroy().catch(()=>{});
      modal.remove();
      if (trigger.isConnected) trigger.focus();
    },{once:true});
    document.body.append(modal);
    modal.showModal();
    try {
      const library = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
      const [renderer,response] = await Promise.all([
        import(library+'pdf.mjs'),fetch(url,{credentials:'omit',signal:controller.signal})
      ]);
      if (!response.ok) throw Error('PDF nicht verfügbar');
      const data = await response.arrayBuffer();
      if (!modal.open) return;
      renderer.GlobalWorkerOptions.workerSrc = library+'pdf.worker.mjs';
      task = renderer.getDocument({data,isEvalSupported:false});
      const pdf = await task.promise;
      for (let index=1;index<=pdf.numPages&&modal.open;index++) {
        const page = await pdf.getPage(index);
        if (!modal.open) return;
        const viewport = page.getViewport({scale:1.75});
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute('role','img');
        canvas.setAttribute('aria-label','PDF-Seite '+index+' von '+pdf.numPages);
        await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        if (modal.open) pages.append(canvas);
        page.cleanup();
      }
      status.remove();
    } catch {
      if (modal.open) status.textContent = 'Die Vorschau konnte nicht geladen werden. Die PDF-Datei steht zum Download bereit.';
    }
  }

  function openDialog() {
    if (!window.NICDemo.active) return;
    const anonymous = owner === guest;
    const modal = dialog('Demo-Modus',anonymous ?
      'Sie befinden sich in einer Beispielumgebung. Testen Sie die Funktionen und verändern oder löschen Sie Daten nach Belieben.' :
      'Sie befinden sich in der Demo-Umgebung. Ihre persönlichen Daten bleiben unverändert.', [
        ['↻ Demo-Daten wiederherstellen', async modal=>{
          modal.close();
          try { await confirmReset(); }
          catch(error) { window.NICNotice?.(error.message); }
        }],
        anonymous ? ['Kostenlos registrieren', modal=>{modal.close();return window.NICAccess.login(false,true);},true] :
          ['Demo-Modus beenden', ()=>change(false),true]
      ],anonymous?'Nach der Registrierung starten Sie mit Ihrem eigenen, leeren Benutzerkonto.':'');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Beispieldateien';
    details.append(summary);
    const list = document.createElement('ul');
    for (const [label,file] of documents) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.textContent = label;
      link.href = new URL(file,assetBase).href;
      if (file.endsWith('.pdf')) {
        const url = new URL(link.href);
        link.setAttribute('aria-haspopup','dialog');
        link.addEventListener('click',event=>{
          event.preventDefault();
          void openPdfPreview(label,url,link);
        });
      } else link.download = file;
      row.append(link);
      list.append(row);
    }
    details.append(list);
    if (accessCheck?.('download') === 'all') modal.append(details);
    details.addEventListener('click',event=>{
      if(event.target.closest('a') && accessCheck?.('download')!=='all') event.preventDefault();
    });
  }

  function init() {
    if (!initialization) initialization = (async () => {
      if (!window.NICAccess || document.body.hasAttribute('data-nic-admin-entry')) return;
      await window.NICAccess.init();
      owner = account();
      initialized = true;
      if (owner !== guest && !selected(owner)) sessionStorage.removeItem(selection);
      const reloadForAccountChange = () => {
        sessionStorage.removeItem(selection);
        document.documentElement.inert = true;
        location.reload();
      };
      const authSignal = prefix + 'auth-change';
      window.addEventListener('nic-auth-changed', () => {
        if (owner === account()) return;
        try { localStorage.setItem(authSignal,crypto.randomUUID()); } catch {}
        reloadForAccountChange();
      });
      window.addEventListener('storage',event=>{
        if(event.key===authSignal)reloadForAccountChange();
      });
      if (!selected(owner)) return;
      const button = makeButton('Demo-Modus',openDialog,'nic-demo-indicator');
      const home = new URL('../../',assetBase).pathname;
      const syncIndicator = () => {
        const path = location.pathname;
        const visible = path === home || path === home+'index.html' ||
          /\/nebenkostenabrechnung(?:\/index\.html|\/)?$/.test(path);
        button.hidden = !visible;
        document.documentElement.classList.toggle('nic-demo-active',visible);
      };
      syncIndicator();
      document.body.append(button);
      window.addEventListener('nic-route-changed',syncIndicator);
      window.addEventListener('popstate',syncIndicator);
      window.addEventListener('storage',event=>{
        if(event.key === activeStore?.key && event.newValue !== event.oldValue){
          document.documentElement.inert = true;
          location.reload();
        }
      });
    })();
    return initialization;
  }

  window.NICDemo = {
    init, store, change,
    async archivedExample(id) {
      if (!initialized || owner !== account() || !selected(owner) || !Object.hasOwn(archivedExamples,id)) return null;
      const response=await fetch(new URL(archivedExamples[id],assetBase),{credentials:'omit'});
      if (!response.ok) throw Error('Beispiel-PDF konnte nicht geladen werden.');
      return new Blob([await response.blob()],{type:'application/pdf'});
    },
    setAccessCheck(check) { accessCheck = check; },
    beforeChange(callback) { handleChange = callback; },
    get active() { return initialized && owner === account() && selected(owner); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',()=>init().catch(()=>{}),{once:true});
  else init().catch(()=>{});
})();
