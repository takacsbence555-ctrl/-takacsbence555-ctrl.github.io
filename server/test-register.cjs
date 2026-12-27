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
 check(int(sequence)&&[issued,performed].every(x=>/^\d{4}-\d\d-\d\d$/.test(x)&&new Date(x).toISOString().slice(0,10)===x));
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
 check(/^test_[a-z0-9]{1,30}$/.test(tenant)&&['approved','declined','offline'].includes(adapter));
 const journal=new Map(),balances=new Map();
 return ({business,key,kind,cents,reference})=>{
  check(business===tenant&&/^sim_[a-z0-9]{1,32}$/.test(key)&&int(cents)&&['deposit','no_show','balance','refund'].includes(kind));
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
