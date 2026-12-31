import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {receive} from './functions/brevo.mjs';
import {dashboard,receipt} from './reports.mjs';
const key=()=>randomBytes(32).toString('hex');
const env={NELA_BREVO:'approved',URL:'https://ops.invalid',APP_ORIGIN:'https://app.invalid',SUPABASE_URL:'https://lpnewhfsbpwyjgdpoxqj.supabase.co',
 BREVO_INGRESS_TOKEN:key(),BREVO_EVENT_KEY:key(),SUPABASE_SERVICE_ROLE_KEY:key()};
const event={'message-id':'mail@relay.invalid',event:'delivered',ts_event:Math.floor(Date.now()/1000),email:'private@example.invalid'};
const req=(data=event,t=env.BREVO_INGRESS_TOKEN)=>new Request(env.URL+'/api/brevo-events',{method:'POST',headers:{authorization:'Bearer '+t,'content-type':'application/json'},body:JSON.stringify(data)});
test('Brevo closed default, bad token, body, age and unsupported events do not reach DB',async()=>{
 let n=0;const net=()=>{n++;throw Error()};
 for(const [request,config,code] of [[req(),{},503],[req(event,key()),env,401],[req({...event,email:'x'.repeat(17000)}),env,400],
 [req({...event,ts_event:1}),env,422],[req({...event,event:'click'}),env,422],[req({...event,ts_event:event.ts_event+300}),env,422]]){
  assert.equal((await receive(request,config,net)).status,code);
 }
 assert.equal(n,0);
});
test('pseudonymous delivery and replay, independent evidence, DB failure',async()=>{
 const saved=new Set();let data;
 const net=async(url,opt)=>{
  assert.equal(url,env.SUPABASE_URL+'/rest/v1/rpc/nela_brevo_event');
  assert.equal(opt.redirect,'error');
  data=JSON.parse(opt.body);assert.deepEqual(Object.keys(data),['p_ref','p_kind','p_stamp']);
  assert.match(data.p_ref,/^[a-f0-9]{64}$/);assert.ok(!opt.body.includes('@'));
  const fresh=!saved.has(opt.body);saved.add(opt.body);return Response.json(fresh)
 };
 for(const v of [event,event,{...event,event:'deferred'}])assert.equal((await receive(req(v),env,net)).status,204);
 assert.equal(saved.size,2);
 assert.equal((await receive(req(),env,async()=>Response.json(null))).status,503);
});
test('offline dashboard rejects stale, missing and sensitive output',()=>{
 const snapshot=new Date().toISOString();
 const s={snapshot,health:{isolation:true,stale:false,unacknowledged:false},dead_email:0,reviews:2,brevo_overdue:false,brevo_pending:1,
 lanes:['offers','campaigns','retention','renewals'].map(task=>({task,succeeded:snapshot,failures:0,error_code:'private@example.invalid'}))};
 assert.match(dashboard(s),/P0/);
 s.gateway_locked=true;
 assert.match(dashboard(s),/Beavatkozás szükséges/);
 s.documents_ready=0;s.documents_action=0;
 assert.match(dashboard(s),/Belső ellenőrzés rendben/);assert.doesNotMatch(dashboard(s),/@example/);
 s.lanes[0].failures=5;assert.match(dashboard(s),/Karantén/);
 assert.throws(()=>dashboard(s,Date.now()+700000));assert.throws(()=>dashboard({...s,lanes:[]}));
});
test('German durable confirmation includes original text and UTC, hash detects revision',()=>{
 const r={type:'withdrawal',declaration:'Ich widerrufe.',consumer:'Test',provider:'Salon Test',contact:'qa@example.invalid',reference:'QA-01',utc:new Date().toISOString()};
 assert.ok(receipt(r).content.includes(r.utc));assert.ok(receipt(r).content.includes(r.declaration));
 assert.notEqual(receipt(r).sha256,receipt({...r,consumer:'Other'}).sha256);
 assert.throws(()=>receipt({...r,type:'contract'}));
 const c={...r,type:'contract',service:'Test',appointment:'11:00 Europe/Vienna',total:'0 EUR',payment:'Test',terms:'AGB Test',notice:'Widerruf Test',form:'Muster Test'};
 assert.ok(receipt(c).content.includes('Muster Test'));assert.throws(()=>receipt({...c,terms:''}));
});
import {compare} from './reconcile.mjs';
test('independent evidence detects missing, altered and replayed records',async()=>{
 let row;
 await receive(req(),env,async(url,opt)=>{
 const d=JSON.parse(opt.body);row={ref:d.p_ref,kind:d.p_kind,stamp:d.p_stamp};return Response.json(true)});
 const run=(a,b)=>compare(a,b,env.BREVO_EVENT_KEY);
 assert.deepEqual(run([row],[event]),{matched:1,unverified:0,missing:0});
 assert.deepEqual(run([row,row],[event]),{matched:1,unverified:1,missing:0});
 assert.deepEqual(run([row],[{...event,event:'deferred'}]),{matched:0,unverified:1,missing:1});
});
