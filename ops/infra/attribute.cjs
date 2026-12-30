'use strict';
// Reconcile service-only daily readings with account totals before internal attribution.
// No network or fees charged. Use integer micro-EUR, not a financial ledger.
const metrics=['edge_requests','edge_cpu_ms','egress_bytes','stored_bytes','provider_mail','ai_neurons','auth_mail'];
const count=n=>Number.isSafeInteger(n)&&n>=0;
function check(ok){if(!ok)throw Error('invalid or ambiguous usage')}
function exact(obj,keys){
 check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)));
}
function distribute(value,weights){
 const sum=weights.reduce((a,b)=>a+BigInt(b),0n);
 if(sum===0n)return weights.map(()=>0);
 const parts=weights.map((w,i)=>({i,amount:Number(BigInt(value)*BigInt(w)/sum),rem:BigInt(value)*BigInt(w)%sum}));
 let left=value-parts.reduce((a,b)=>a+b.amount,0);
 for(const p of [...parts].sort((a,b)=>a.rem===b.rem?a.i-b.i:a.rem>b.rem?-1:1)){
  if(left===0)break;
  p.amount++;left--;
 }
 return parts.map(p=>p.amount);
}
function reconcile(day,roster,records,statement){
 check(/^\d{4}-\d\d-\d\d$/.test(day)&&new Date(day).toISOString().slice(0,10)===day);
 check(Array.isArray(roster)&&roster.length>0&&roster.length<=50000&&new Set(roster).size===roster.length);
 const ids=[...roster].sort(),allowed=new Set(ids);
 check(ids.every(k=>typeof k==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(k)));
 exact(statement,['day','fixedMicro','cost','usage']);
 check(statement.day===day&&count(statement.fixedMicro));
 exact(statement.cost,metrics);exact(statement.usage,metrics);
 const inputs=new Map();
 for(const r of records){
  exact(r,['day','business','measures','documents']);
  check(r.day===day&&allowed.has(r.business)&&!inputs.has(r.business));
  check(r.measures&&typeof r.measures==='object'&&!Array.isArray(r.measures));
  for(const [k,v] of Object.entries(r.measures))check([...metrics,'model_slots','calendar_windows','calendar_json_bytes','email_attempts','booking_rows'].includes(k)&&count(v));
  inputs.set(r.business,r.measures);
 }
 const rows=ids.map((business,i)=>({business,costMicro:0,allocation:{},missing:[]}));
 let totalMicro=0,unassignedMicro=0;
 const gaps={};
 for(const k of metrics){
  const n=statement.usage[k],fee=statement.cost[k];
  check(count(n)&&count(fee));
  const weights=rows.map(row=>{
   const value=inputs.get(row.business)?.[k];
   if(value===undefined)row.missing.push(k);
   return value??0;
  });
  const sum=weights.reduce((x,y)=>x+y,0);
  check(count(sum)&&sum<=n);
  gaps[k]=n-sum;
  const shares=distribute(fee,[...weights,n-sum]);
  for(const [i,row] of rows.entries()){row.allocation[k]=shares[i];row.costMicro+=shares[i]}
  unassignedMicro+=n?shares.at(-1):fee;
  totalMicro+=fee;
 }
 totalMicro+=statement.fixedMicro;
 check(count(totalMicro));
 const fixed=distribute(statement.fixedMicro,ids.map(()=>1));
 for(const [i,row] of rows.entries()){
  row.allocation.shared=fixed[i];row.costMicro+=fixed[i];
  row.signals=[];
  const m=inputs.get(row.business);
  if(m?.email_attempts>m?.provider_mail)row.signals.push('check-delivery');
  if(m?.booking_rows)row.costPerBookingMicro=Math.round(row.costMicro/m.booking_rows);
 }
 check(rows.reduce((s,r)=>s+r.costMicro,unassignedMicro)===totalMicro);
 const complete=rows.every(r=>!r.missing.length)&&!unassignedMicro&&Object.values(gaps).every(n=>!n);
 return {day,complete,totalMicro,unassignedMicro,gaps,rows};
}
module.exports={reconcile,metrics};
