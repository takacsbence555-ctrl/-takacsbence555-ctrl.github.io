'use strict';
// Deliberately offline. Inputs are synthetic and never include payment instruments.
function check(ok){if(!ok)throw Error('INVALID_SANDBOX_EVENT')}
const int=(n,max=100000000)=>Number.isSafeInteger(n)&&n>0&&n<=max;
const label=s=>typeof s==='string'&&/^[\p{L}\d][\p{L}\d .,'/-]{0,99}$/u.test(s);
function party(p){
 check(p&&label(p.name)&&label(p.address)&&(!p.uid||/^ATU\d{8}$/.test(p.uid)));
 return {name:p.name,address:p.address,uid:p.uid||null};
}
function draft({issuer,recipient,sequence,issued,performed,lines,rates,original}){
 check(int(sequence,99999999)&&[issued,performed].every(x=>/^\d{4}-\d\d-\d\d$/.test(x)&&new Date(x).toISOString().slice(0,10)===x));
 check(!original||/^TEST-\d{4}-\d{8}$/.test(original));
 check(Array.isArray(lines)&&lines.length&&lines.length<=100&&Array.isArray(rates));
 const groups=new Map(),direction=original?-1:1;
 const items=lines.map(({name,count,unitCents,bps,exemption})=>{
  check(label(name)&&int(count,1000)&&int(unitCents)&&Number.isInteger(bps)&&bps>=0&&bps<=10000&&rates.includes(bps)&&(bps||label(exemption)));
  const gross=count*unitCents*direction;
  check(int(Math.abs(gross)));
  groups.set(bps,(groups.get(bps)||0)+gross);
  return {name,count,unitCents,bps,exemption:bps?null:exemption,gross};
 });
 const totals=[...groups].map(([bps,gross])=>{
  const tax=direction*Math.round(Math.abs(gross)*bps/(10000+bps));return {bps,gross,tax,net:gross-tax};
 });
 const gross=totals.reduce((n,x)=>n+x.gross,0);check(int(Math.abs(gross)));
 return {sandbox:true,fiscalized:false,legalInvoice:false,currency:'EUR',issuer:party(issuer),recipient:party(recipient),
 number:'TEST-'+issued.slice(0,4)+'-'+String(sequence).padStart(8,'0'),issued,performed,original:original||null,items,totals,gross};
}
function processor(tenant,adapter='approved'){
 check(typeof tenant==="string"&&/^test_[a-z0-9]{1,30}$/.test(tenant)&&['approved','declined','offline'].includes(adapter));
 const journal=new Map(),balances=new Map();
 return ({business,key,kind,cents,reference})=>{
  check(business===tenant&&typeof key==="string"&&/^sim_[a-z0-9]{1,32}$/.test(key)&&int(cents)&&['deposit','no_show','balance','refund'].includes(kind));
  const signature=JSON.stringify([kind,cents,reference??null]);
  if(journal.has(key)){const prior=journal.get(key);check(prior.signature===signature);return prior.result;}
  if(kind==='refund')check(balances.has(reference)&&balances.get(reference)>=cents);
  else check(reference==null);
  if(adapter==='offline')throw Error('SIMULATED_UNAVAILABLE');
  if(adapter==='approved'){
   if(kind==='refund')balances.set(reference,balances.get(reference)-cents);
   else balances.set(key,cents);
  }
  const result=Object.freeze({key,kind,cents,reference,status:adapter,sandbox:true,settled:false});
  journal.set(key,{signature,result});return result;
 };
}
module.exports={draft,processor};

// One disposable journal per synthetic tenant. No storage or network adapters.
function register(tenant,adapter='approved'){
 const processEvent=processor(tenant,adapter), entries=new Map(),credits=new Set();
 function post({business,key,kind,invoice,reference,issued}){
  check(business===tenant&&typeof key==='string'&&/^sim_[a-z0-9]{1,32}$/.test(key));
  const credit=kind==='refund',source=entries.get(reference)?.result.document;
  if(credit){
   check(invoice===undefined&&source&&!source.original&&issued>=source.issued);
  }else check(reference===undefined&&issued===undefined&&invoice&&!invoice.original);
  const old=entries.get(key);
  const sequence=old?.sequence??entries.size+1;
  const document=draft(credit?{...source,issued,sequence,original:source.number,
   lines:source.items,rates:source.totals.map(t=>t.bps)}:{...invoice,sequence});
  const signature=JSON.stringify([kind,reference,document]);
  if(old){check(old.signature===signature);return structuredClone(old.result);}
  check(!credit||!credits.has(reference));
  const event=processEvent({business,key,kind,reference,cents:Math.abs(document.gross)});
  const result={event,document:event.status==='approved'?document:null};
  entries.set(key,{signature,result,sequence});
  if(credit&&result.document)credits.add(reference);
  return structuredClone(result);
 }
 function reconcile(business,statement){
  check(business===tenant&&Array.isArray(statement));
  const expected=new Map(),unexpected=[],mismatched=[],seen=new Set();
  const lines=['key;number;original;issued;kind;bps;gross_cents;tax_cents;net_cents;currency'];
  let gross=0,tax=0;
  for(const [key,{result:{event,document:d}}] of entries){
   if(!d)continue;
   expected.set(key,d.gross);
   for(const t of d.totals){
    gross+=t.gross;tax+=t.tax;
    lines.push([key,d.number,d.original||'',d.issued,event.kind,t.bps,t.gross,t.tax,t.net,'EUR'].join(';'));
   }
  }
  for(const {key,cents,business:owner} of statement){
   check(owner===tenant&&typeof key==='string'&&!seen.has(key)&&Number.isSafeInteger(cents));
   seen.add(key);
   if(!expected.has(key))unexpected.push(key);
   else if(expected.get(key)!==cents)mismatched.push(key);
   expected.delete(key);
  }
  return {sandbox:true,settled:false,gross,tax,net:gross-tax,missing:[...expected.keys()],unexpected,mismatched,
   matched:!expected.size&&!unexpected.length&&!mismatched.length,csv:lines.join('\r\n')};
 }
 return {post,reconcile};
}
module.exports.register=register;
