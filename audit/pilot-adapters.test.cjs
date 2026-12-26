const {test}=require('node:test'),assert=require('node:assert/strict');
const {advise,billingEvent,triage}=require('../server/pilot-adapters.cjs');
test('advice defaults off and accepts only grounded codes without customer data',async()=>{
 let calls=0;
 const provider={async generate({facts}){calls++;assert(!('email' in facts));return {priority:'review_rebooking'}}};
 const snapshot={overdue:2,email:'example@example.invalid'};
 assert.equal((await advise(snapshot,{provider})).source,'rules');assert.equal(calls,0);
 assert.deepEqual(await advise(snapshot,{provider,enabled:true}),{source:'model',priority:'review_rebooking',requiresApproval:true});
 assert.equal((await advise({},{provider,enabled:true})).source,'rules');
});
test('timeout, malformed output and prompt-like actions fail closed',async()=>{
 for(const generate of [()=>new Promise(()=>{}),()=>({priority:'check_capacity',send:true}),()=>{throw Error('offline')}])
  assert.equal((await advise({},{enabled:true,provider:{generate},timeoutMs:10})).source,'rules');
});
function sandbox(){
 const rows=[];
 return {rows,customer:'customer',business:'shop',adapter:{mode:'sandbox',verify:(raw,sig)=>sig==='fixture'?raw:null},
 store:{mode:'sandbox',transaction:(_,fn)=>fn({seen:id=>rows.some(r=>r.id===id),current:()=>rows.at(-1),record:r=>rows.push(r)})}};
}
const event={live:false,customer:'customer',business:'shop',id:'1',revision:2,kind:'paid',amountCents:1900,currency:'EUR'};
test('sandbox billing rejects invalid signatures, live events and cross-tenant input',async()=>{
 const ctx=sandbox();
 await assert.rejects(billingEvent(event,'bad',ctx));
 for(const patch of [{live:true},{business:'other'},{amountCents:-1},{currency:'USD'},{kind:'unknown'}])
  await assert.rejects(billingEvent({...event,...patch},'fixture',ctx));
 ctx.adapter.mode='live';await assert.rejects(billingEvent(event,'fixture',ctx));assert.equal(ctx.rows.length,0);
});
test('subscription projections handle duplicates, stale events, failed renewal and cancellation',async()=>{
 const ctx=sandbox(),apply=p=>billingEvent({...event,...p},'fixture',ctx);
 assert.equal(await apply({}),'recorded');assert.equal(await apply({}),'duplicate');
 assert.equal(await apply({id:'2',revision:1}),'stale');
 for(const [kind,revision] of [['failed',3],['cancelled',4],['refunded',5]])await apply({kind,revision,id:String(revision)});
 await assert.rejects(apply({id:'6',revision:6,kind:'paid'}),/terminal subscription/);
 assert.deepEqual(ctx.rows.map(r=>r.status),['active','past_due','cancelled','refunded']);
});
test('triage emits codes only',()=>{
 const ok={uptimeOK:true,tenantAlert:false,bookingErrors:0,restoreVerified:true,oldestPendingMinutes:0};
 assert.equal(triage(ok).severity,'OK');assert.equal(triage({...ok,bookingErrors:1}).severity,'P1');
 assert.deepEqual(triage({...ok,tenantAlert:true,token:'private'}),{severity:'P0',issues:['verify-isolation']});
});

test('monitor rejects sensitive fields and stale samples',()=>{
 const {check}=require('./pilot-monitor.cjs');
 assert.throws(()=>check({email:'private'}));
 assert.equal(check({sampleTime:1,tenantAlert:true},900002).severity,'P0');
 assert.equal(check({sampleTime:1},900002).severity,'P1');
 assert.equal(check({sampleTime:5,uptimeOK:true,tenantAlert:false,bookingErrors:0,restoreVerified:true,oldestPendingMinutes:0},6).severity,'OK');
});
