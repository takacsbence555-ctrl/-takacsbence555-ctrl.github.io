const {test}=require('node:test'),a=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {operator,localModel,sandbox,deliveryLoop}=require('../server/product-runtime.cjs');
test('local structured model only sees aggregate fields, respects quota',async()=>{
 let calls=0;
 const generate=localModel(async(url,config)=>{
  a.equal(url,'http://127.0.0.1:11434/api/generate');a.equal(config.redirect,'error');
  a.ok(!config.body.includes('private'));calls++;
  return Response.json({done:true,response:'{"priority":"review_rebooking"}'});
 });
 const run=operator({enabled:true,generate,limit:1});
 a.equal((await run({overdue:4,email:'private'})).source,'model');
 a.equal((await run({overdue:4})).source,'rules');a.equal(calls,1);
});
test('operator circuit breaker and offline fallback',async()=>{
 let time=0,calls=0;
 const run=operator({enabled:true,now:()=>time,generate:async()=>{calls++;return {priority:'send'}}});
 for(let i=0;i<5;i++)a.equal((await run({})).source,'rules');
 a.equal(calls,3);time=61000;await run({});a.equal(calls,4);
});
test('sandbox serializes duplicates, isolates tenants and checks settlement',async()=>{
 const database=new DatabaseSync(':memory:');
 try{
 const open=business=>sandbox({database,business,customer:'fixture',priceCents:1900});
 const x=open('one'),y=open('two');
 await a.rejects(x.apply('{}','bad'));
 await a.rejects(x.simulate('refunded',1,'r'));
 const results=await Promise.all(Array.from({length:10},()=>x.simulate('paid',1,'a')));
 a.equal(results.filter(x=>x==='recorded').length,1);a.equal(y.history().length,0);
 a.equal(await y.simulate('paid',1,'a'),'recorded');
 await x.simulate('failed',2,'b');await x.simulate('paid',3,'c');
 await x.simulate('cancelled',4,'d');await x.simulate('refunded',5,'e');
 await a.rejects(x.simulate('paid',6,'f'));
 a.equal(open('one').history().at(-1).status,'refunded');
 }finally{database.close();}
});
test('delivery scheduler coalesces overlapping ticks and backs off on lost acknowledgement',async()=>{
 let t=0,sends=0,keys=[];
 const job={id:'abc',template:'booking_confirmation',destination:'test@example.invalid',payload:{timezone:'Europe/Vienna',starts_at:'2030-01-01T10:00Z',manage_token:'11111111-1111-4111-8111-111111111111'}};
 const tick=deliveryLoop({enabled:true,providerVerified:true,from:'test@example.invalid',appOrigin:'https://example.invalid',approvedRecipients:[job.destination],
 queue:{claim:async()=>[job],isCurrent:async()=>true,accept:async()=>{if(sends===1)throw Error();}},
 provider:{send:async(m,key)=>{a.ok(m.text.includes('/#manage='));keys.push(key);sends++;return {id:'local'};}}},()=>t);
 const first=await Promise.all([tick(),tick()]);a.equal(first[0].unacknowledged,1);a.equal(sends,1);
 t=16000;a.equal((await tick()).deferred,true);t=30000;a.equal((await tick()).accepted,1);a.equal(keys[0],keys[1]);
 a.equal((await deliveryLoop()()).disabled,true);
});

test('timer cannot start without explicit verification and is stoppable',()=>{
 const {startDelivery}=require('../server/product-runtime.cjs');
 a.throws(()=>startDelivery({},()=>{}),/disabled/);
 const stop=startDelivery({enabled:true,providerVerified:true},()=>a.fail('stopped'));
 stop();
});
