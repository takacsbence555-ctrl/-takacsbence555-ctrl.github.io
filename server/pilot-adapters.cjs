'use strict';
// Server-only contracts. No SDK, key, model endpoint or payment route is configured.
const actions=['check_capacity','review_rebooking','review_waitlist','verify_prices'];
function count(n){if(!Number.isSafeInteger(n)||n<0)throw Error('invalid metric');return n;}
function evidence(snapshot){
 return Object.freeze(Object.fromEntries(['upcoming','overdue','cancelled','missingPrices','waitlistMatches'].map(k=>[k,count(snapshot[k]??0)])));
}
async function advise(snapshot,{provider,enabled=false,timeoutMs=2500}={}){
 const facts=evidence(snapshot);
 const allowed=actions.filter((_,i)=>[true,facts.overdue,facts.waitlistMatches,facts.missingPrices][i]);
 const fallback={source:'rules',priority:allowed.at(-1),requiresApproval:true};
 if(!enabled||!provider)return fallback;
 const controller=new AbortController();let timer;
 try{
  const result=await Promise.race([
   provider.generate({facts,choices:[...allowed],signal:controller.signal}),
   new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('timeout'));},timeoutMs);})
  ]);
  if(!result||!allowed.includes(result.priority)||Object.keys(result).length!==1)return fallback;
  return {source:'model',priority:result.priority,requiresApproval:true};
 }catch{return fallback;}finally{clearTimeout(timer);}
}
// Caller injects a verified provider adapter and transactional server-side storage.
// The pilot cannot issue charges, create checkouts or change production entitlements.
async function billingEvent(raw,signature,{adapter,store,business,customer}){
 if(adapter.mode!=='sandbox'||store.mode!=='sandbox'||!business||!customer||!signature)throw Error('disabled');
 const event=await adapter.verify(raw,signature);
 if(!event||event.live!==false||event.customer!==customer||event.business!==business||
  typeof event.id!=='string'||!event.id||event.id.length>200||event.currency!=='EUR')throw Error('untrusted event');
 const states={paid:'active',failed:'past_due',cancelled:'cancelled',refunded:'refunded'};
 if(typeof event.kind!=='string'||!Object.hasOwn(states,event.kind))throw Error('invalid event');
 const revision=count(event.revision),amount=count(event.amountCents);
 if(event.kind==='paid'&&amount===0)throw Error('invalid amount');
 return store.transaction(business,async tx=>{
  if(await tx.seen(event.id,{revision,status:states[event.kind],amountCents:amount}))return 'duplicate';
  const previous=await tx.current();
  if(previous&&revision<=previous.revision)return 'stale';
  if(previous?.status==='refunded'||(previous?.status==='cancelled'&&event.kind!=='refunded'))throw Error('terminal subscription');
  await tx.record({business,customer,id:event.id,revision,status:states[event.kind],amountCents:amount,currency:'EUR'});
  return 'recorded';
 });
}
// Keep diagnostics free of emails, tokens and appointment payloads.
function triage({uptimeOK,tenantAlert,bookingErrors,oldestPendingMinutes,restoreVerified}){
 const issues=[];
 if(tenantAlert!==false)issues.push('verify-isolation');
 if(uptimeOK!==true||count(bookingErrors)>0)issues.push('check-bookings');
 if(restoreVerified!==true)issues.push('verify-recovery');
 if(count(oldestPendingMinutes)>30)issues.push('inspect-queue');
 return {severity:issues.includes('verify-isolation')?'P0':issues.length?'P1':'OK',issues};
}
module.exports={advise,billingEvent,triage};
