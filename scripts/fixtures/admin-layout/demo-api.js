const demoUsers=[
 {id:'demo-admin',first_name:'Admin',last_name:'ImmoCheck',email:'admin@example.test',role:'admin',totpEnabled:true},
 {id:'demo-user',first_name:'Max',last_name:'Mustermann',email:'max@example.test',role:'user',totpEnabled:false},
 {id:'demo-employee',first_name:'Anna',last_name:'Musterfrau',email:'anna@example.test',role:'employee',totpEnabled:true},
 {id:'demo-extra',first_name:'Lea',last_name:'Beispiel',email:'lea@example.test',role:'user',totpEnabled:false},
].map(row=>({...row,status:'active',verified_at:'2026-12-01 10:00:00',created_at:'2026-12-01 10:00:00',recoveryRemaining:0}));
const demoProducts={
 settlement:'Nebenkostenabrechnung','finance-report':'Finanzierungsbericht','budget-report':'Bericht zur Immobilienleistbarkeit',
 'own-report':'Eigenheim-Bericht','rent-report':'Kapitalanlage-Bericht','flip-report':'Fix-&-Flip-Bericht',
};
async function api(route,body,query=''){
 if(body!==undefined)throw Error('Diese Vorschau verwendet Beispieldaten und speichert keine Änderungen.');
 const params=new URLSearchParams(query);
 if(route==='users'){
  const term=(params.get('q')??'').trim().toLowerCase();
  const role=params.get('role');
  const status=params.get('status');
  const totp=params.get('totp');
  const users=demoUsers.filter(row=>(!role||role===row.role)&&(!status||status===row.status)&&
   (!totp||totp===String(Number(row.totpEnabled)))&&[row.first_name,row.last_name,row.email].join(' ').toLowerCase().includes(term));
  const offset=Number(params.get('page')??0)*3;
  return {users:users.slice(offset,offset+3),more:users.length>offset+3};
 }
 if(route==='employee-policy'){
  const employee=params.has('id');
  return {
   policy:{rights:employee?{'users.edit':'deny'}:{'users.read':'allow'},limits:employee?{accessDays:90,settlements:3,discountPercent:20,discountCents:500,redemptions:15}:{}},
   rights:{'users.read':'Benutzer einsehen','users.edit':'Benutzernamen bearbeiten','users.block':'Benutzer sperren','users.unblock':'Benutzer entsperren',
    'grants.create':'Kostenlose Freischaltungen vergeben','grants.permanent':'Unbefristete Freischaltungen vergeben','coupons.create':'Gutscheinentwürfe erstellen'},
   limits:{accessDays:['Maximale Zugangsdauer in Tagen',36500],settlements:['Maximale kostenlose Abrechnungen pro Benutzer',1000000],
    discountPercent:['Maximaler Gutscheinrabatt in Prozent',100],discountCents:['Maximaler Gutscheinwert in Cent',100000000],
    redemptions:['Maximale Einlösungen pro Gutschein',1000000]},
  };
 }
 if(route==='product-grants')return {products:demoProducts,rows:[
  {id:'demo-grant',email:'max@example.test',product:'settlement',status:'Aktiv',ends_at:'2027-03-15 12:00:00',remaining:3,revoked_at:null},
 ]};
 if(route==='coupons')return {products:demoProducts,rows:[
  {id:'demo-coupon',label:'Beratung',code:'BEISPIEL2026',product:'own-report',enabled:1,used:1,max_uses:10},
 ]};
 if(route==='maintenance-status')return {maintenance:false};
 throw Error('Diese Ansicht ist in der Layout-Vorschau nicht verfügbar.');
}
