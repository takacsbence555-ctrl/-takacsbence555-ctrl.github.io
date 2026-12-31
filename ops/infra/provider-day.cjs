'use strict';
// Private adapter. The caller verifies provider statements and account ownership.
// Each meter uses one UTC daily high-water reading per registered opaque resource.
// Never infer a tenant from a provider-supplied business id, name or address.
const {metrics,reconcile}=require('./attribute.cjs');
function requireValid(value){if(!value)throw Error('invalid provider evidence')}
function exact(obj,fields){
 requireValid(obj&&typeof obj==='object'&&Object.keys(obj).length===fields.length&&fields.every(k=>Object.hasOwn(obj,k)));
}
const opaque=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function providerDay({day,roster,bindings,readings,statement}){
 const owners=new Map(),values=new Map(),assigned=new Map(roster.map(b=>[b,{}]));
 const missing=new Set();
 for(const x of bindings){
  exact(x,['day','source','resource','metric','business']);
  requireValid(x.day===day&&opaque(x.source)&&opaque(x.resource)&&metrics.includes(x.metric)&&assigned.has(x.business));
  const key=[x.source,x.resource,x.metric].join('/');
  requireValid(!owners.has(key));
  owners.set(key,x);
 }
 for(const x of readings){
  exact(x,['day','source','resource','metric','amount']);
  requireValid(x.day===day&&opaque(x.source)&&opaque(x.resource)&&metrics.includes(x.metric)&&
    Number.isSafeInteger(x.amount)&&x.amount>=0);
  const key=[x.source,x.resource,x.metric].join('/');
  requireValid(owners.has(key)&&(!values.has(key)||values.get(key)===x.amount));
  values.set(key,x.amount);
 }
 for(const [key,{business,metric}] of owners){
  if(!values.has(key)){missing.add(business+'/'+metric);continue}
  const out=assigned.get(business);
  out[metric]=(out[metric]??0)+values.get(key);
  requireValid(Number.isSafeInteger(out[metric]));
 }
 const records=roster.map(business=>{
  const measures=assigned.get(business);
  for(const k of metrics)if(missing.has(business+'/'+k))delete measures[k];
  return {business,measures,day,documents:{}};
 });
 const report=reconcile(day,roster,records,statement);
 const alerts=[];
 if(!report.complete)alerts.push('COVERAGE');
 if(report.unassignedMicro)alerts.push('UNASSIGNED');
 return {input:{roster,records,statement},report,alerts};
}
// Discretionary work only. The caller obtains the tenant, approved upper bound
// and stable request ID from a trusted internal job. Never charge for fallback.
async function discretionary({rpc,business,request,upperMicro,work,fallback,alert}){
 let decision='deny';
 if(Number.isSafeInteger(upperMicro)&&upperMicro>0){
  try{decision=await rpc('nela_reserve_cost',{b:business,r:request,maximum_micro:upperMicro})}catch{}
 }
 if(decision==='duplicate')return {status:'duplicate'};
 if(decision!=='allow'){
  const warning=decision==='allow_warn';
  await alert(warning?'TENANT_80':'TENANT_DENY');
  if(!warning)return {status:'fallback',value:await fallback()};
 }
 // Work failures and ambiguous acknowledgements must not reissue the ticket.
 return {status:'reserved',value:await work(request)};
}
module.exports={providerDay,discretionary};
