import {onRequest} from './pages-owner.mjs';
import edge from './edge-runtime.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const app='https://demo.pages.dev',ops='https://ops-qa.unit.workers.dev',db='https://lpnewhfsbpwyjgdpoxqj.supabase.co';
const e={NELA_ENV:'production',NELA_EDGE:'approved',NELA_CLOCK:'edge',SITE_ID:ops,NELA_SITE_ID:ops,URL:ops,APP_ORIGIN:app,OPS_ORIGIN:ops,
 SUPABASE_URL:db,SUPABASE_SERVICE_ROLE_KEY:'s'.repeat(48),NELA_GUEST:'approved',GUEST_SCOPE_KEY:'x'.repeat(48)};
const calls=[];
globalThis.fetch=async (url,opt)=>{
 calls.push(url);
 if(url===db+'/rest/v1/rpc/nela_admit'||url===db+'/rest/v1/rpc/nela_offers')return Response.json(true);
 if(url===db+'/rest/v1/rpc/nela_metered_window')return Response.json([]);
 if(url==='https://hc-ping.com/'+e.OFFERS_PULSE&&opt.body==='')return new Response('');
 throw Error('offline');
};
test('Pages owner rejects unexpected origin, preview, service key and unauthenticated caller',async()=>{
 const env={APP_ORIGIN:app,NELA_ENV:'production',OWNER_PRIORITY:'approved',NELA_SUPABASE_URL:db,NELA_PUBLISHABLE_KEY:'sb_publishable_fake'};
 const request=new Request(app+'/api/owner-priority',{method:'POST'});
 for(const patch of [{APP_ORIGIN:ops},{NELA_ENV:'preview'},{SUPABASE_SERVICE_ROLE_KEY:'forbidden'}])
  assert.equal((await onRequest({request,env:{...env,...patch}})).status,503);
 assert.equal((await onRequest({request,env})).status,401);
 assert.equal(calls.length,0);
});
test('Worker receives only trusted runtime envelopes and meters calendar after quota',async()=>{
 const req=new Request(ops+'/api/guest',{method:'POST',headers:{origin:app,'content-type':'application/json','cf-connecting-ip':'192.0.2.11'},body:JSON.stringify({fn:'calendar_window',params:{}})});
 assert.equal((await edge.fetch(req,e)).status,503);
 req.cf={};
 for(const patch of [{NELA_ENV:'preview'},{OPS_ORIGIN:app},{SITE_ID:'wrong'}])assert.equal((await edge.fetch(req,{...e,...patch})).status,503);
 assert.equal((await edge.fetch(req,{...e,NELA_USAGE:'approved'})).status,200);
 assert.deepEqual(calls.splice(0),[db+'/rest/v1/rpc/nela_admit',db+'/rest/v1/rpc/nela_metered_window']);
 for(const path of ['brevo-events','resend-webhook']){
  const r=new Request(ops+'/api/'+path,{method:'POST'});r.cf={};
  assert.equal((await edge.fetch(r,e)).status,503);
 }
});
test('same scheduled functions, disabled by default, stale event denied, no extra sends',async()=>{
 const event={cron:'*/5 * * * *',scheduledTime:Date.now()};
 await edge.scheduled(event,e);assert.equal(calls.length,0);
 e.OFFERS_PULSE=crypto.randomUUID();
 const env={...e,NELA_OFFERS:'approved'};
 await edge.scheduled(event,{...env,NELA_CLOCK:'netlify'});assert.equal(calls.length,0);
 await assert.rejects(edge.scheduled({...event,scheduledTime:0},env),/CLOCK_REFUSED/);
 await edge.scheduled(event,env);
 assert.deepEqual(calls,[db+'/rest/v1/rpc/nela_offers','https://hc-ping.com/'+e.OFFERS_PULSE]);
});
