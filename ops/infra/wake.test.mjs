// Loop-free synthetic producer/consumer test, no provider account, network or live customer.
import assert from 'node:assert/strict';
import {dispatch,consumeWake} from './scheduler.mjs';
globalThis.fetch=()=>{throw Error('offline')};
const log=console.info;console.info=()=>{};
const ops='https://ops.unit.workers.dev',hints=[];
const env={APP_ORIGIN:'https://demo.pages.dev',SITE_ID:ops,NELA_SITE_ID:ops,URL:ops,OPS_ORIGIN:ops,
 SUPABASE_URL:'https://lpnewhfsbpwyjgdpoxqj.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'s'.repeat(48),
 NELA_SCHEDULE:'approved',NELA_ENV:'production',NELA_CLOCK:'edge',NELA_EDGE:'approved',
 NOTIFICATIONS_ENABLED:'true',NOTIFICATIONS_PROVIDER_VERIFIED:'true',NOTIFICATIONS_WEBHOOK_ENABLED:'true',
 NOTIFICATION_WORKER_SECRET:'k'.repeat(48),RESEND_WEBHOOK_SECRET:'dummy',RESEND_API_KEY:'fake',
 NOTIFICATION_APPROVED_RECIPIENTS:'["qa@example.invalid"]',RESEND_FROM:'qa@example.invalid',DISPATCH_PULSE:crypto.randomUUID(),
 NELA_DELIVERY_MODE:'queue',NELA_DISPATCH_LIMIT:'10',NELA_WAKE_NAME:'qa',
 NELA_WAKE:{sendBatch:async entries=>{
  assert.ok(entries.length>0&&entries.length<=100);
  for(const entry of entries){
   assert.deepEqual(Object.keys(entry).sort(),['body','delaySeconds']);
   assert.ok(Number.isSafeInteger(entry.body)&&entry.delaySeconds>=0&&entry.delaySeconds<600);
   hints.push(entry.body);
  }
 }}};
const ids=new Set();
let pending=0,claimed=0,finished=0,ack=0,retries=0,alerts=0,down=false;
const net=async(url,opt)=>{
 const name=url.split('/').pop();
 if(name==='nela_dispatch_slot')return Response.json(true);
 if(name==='nela_dispatch_depth')return Response.json(Math.min(pending,1001));
 if(name===env.DISPATCH_PULSE)return new Response('ok');
 if(name==='fail'){alerts++;return new Response('ok')}
 if(name==='claim_due_email_notifications'){
  if(down)throw Error('outage');
  if(!pending)return Response.json([]);
  pending--;
  return Response.json([{id:'qa-'+(++claimed),destination:'qa@example.invalid',attempt_count:1,
   template:'booking_cancelled',payload:{starts_at:'2032-01-01T10:00:00Z',timezone:'Europe/Vienna'}}]);
 }
 if(name==='notification_claim_current')return Response.json(true);
 if(name==='emails'){
  const k=opt.headers['Idempotency-Key'];assert.ok(k&&!ids.has(k));ids.add(k);return Response.json({id:k});
 }
 if(name==='notification_finish_claim'){finished++;return Response.json(true)}
 throw Error('unexpected');
};
function take(body){
 return consumeWake({queue:'qa',messages:[{body,ack:()=>ack++,retry:({delaySeconds})=>{assert.equal(delaySeconds,60);retries++}}]},env,net);
}
await assert.rejects(take({email:'invalid'}));
await assert.rejects(dispatch({...env,NELA_WAKE:null},net));
await take(Date.now()-1300000);assert.equal(ack,1);
down=true;await take(Date.now());down=false;
assert.equal(retries,1);assert.equal(alerts,1);
await dispatch(env,net);assert.equal(hints.length,0);
const days=Number(process.argv[2]??1);
assert.ok(Number.isInteger(days)&&days>0&&days<=7);
for(let day=0;day<days;day++){
 for(let i=0;i<96;i++){
  pending+=Math.floor((i+1)*40000/96)-Math.floor(i*40000/96);
  await dispatch(env,net);
  while(hints.length)await Promise.all(hints.splice(0,4).map(take));
  assert.equal(pending,0);
 }
}
assert.equal(claimed,days*40000);assert.equal(finished,claimed);assert.equal(ids.size,claimed);
await take(Date.now());assert.equal(claimed,finished);
pending=1001;
await assert.rejects(dispatch(env,net));
assert.equal(hints.length,100);assert.equal(alerts,2);
assert.equal(retries,1);
console.info=log;
console.log('PASS synthetic queue',finished,'unique acknowledgements, empty, stale, outage, invalid body, bounded saturation. No real-time capacity claim.');
