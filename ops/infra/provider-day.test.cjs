const a=require('node:assert/strict'),test=require('node:test');
const {providerDay,discretionary}=require('./provider-day.cjs');
const {metrics}=require('./attribute.cjs');
function make(n=2){
 const day='2026-12-30',source='a'.repeat(64);
 const roster=Array.from({length:n},(_,i)=>'12345678-1000-4000-8000-'+String(i).padStart(12,'0'));
 const bindings=roster.flatMap((business,i)=>metrics.map(metric=>({day,business,source,resource:String(i).padStart(64,'0'),metric})));
 const readings=bindings.map(({business,...x})=>({...x,amount:1}));
 const totals=Object.fromEntries(metrics.map(k=>[k,n]));
 return {day,roster,bindings,readings,statement:{day,cost:totals,usage:totals,fixedMicro:n}};
}
test('35000 synthetic readings, duplicate export and exact account conservation',()=>{
 const x=make(5000);x.readings.push(x.readings[0]);
 const {report,alerts}=providerDay(x);
 a.equal(report.complete,true);a.equal(report.totalMicro,40000);
 a.ok(report.rows.every(x=>x.costMicro===8));a.deepEqual(alerts,[]);
});
test('unknown, remapped, conflicting and client-labelled resources rejected',()=>{
 const x=make(),r=x.readings[0];
 for(const patch of [{amount:2},{resource:'f'.repeat(64)},{business:x.roster[0]},{day:'2026-12-31'}])
  a.throws(()=>providerDay({...x,readings:[...x.readings,{...r,...patch}]}));
 x.bindings.push({...x.bindings[0],business:x.roster[1]});
 a.throws(()=>providerDay(x));
});
test('missing resource blocks even a partially measured tenant',()=>{
 const x=make();x.bindings.push({...x.bindings[0],resource:'e'.repeat(64)});
 const result=providerDay(x);
 a.deepEqual(result.alerts,['COVERAGE','UNASSIGNED']);
 a.equal(result.report.unassignedMicro,1);
});
test('optional work requires unique permit, warning and local fallback',async()=>{
 const events=[],alert=v=>events.push(v),work=()=>events.push('work'),fallback=()=>events.push('local');
 for(const decision of ['allow_warn','deny','duplicate',null,'outage']){
  const rpc=async()=>{if(decision==='outage')throw Error();return decision};
  await discretionary({rpc,work,alert,fallback,upperMicro:10});
 }
 a.deepEqual(events,['TENANT_80','work','TENANT_DENY','local','TENANT_DENY','local','TENANT_DENY','local']);
});
