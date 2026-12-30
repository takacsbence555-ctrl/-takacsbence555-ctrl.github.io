import test from 'node:test';
import a from 'node:assert/strict';
import {dispatch,health,webhook} from './scheduler.mjs';
const APP_ORIGIN='https://unit-test.netlify.app';
const env={SITE_ID:'test',NELA_SITE_ID:'test',SITE_NAME:'unit-ops',NELA_APP_NAME:'unit-test',URL:'https://unit-ops.netlify.app',APP_ORIGIN,SUPABASE_URL:'https://lpnewhfsbpwyjgdpoxqj.supabase.co',
 SUPABASE_SERVICE_ROLE_KEY:'s'.repeat(48),NELA_SCHEDULE:'approved',NELA_HEALTH:'approved',RESEND_WEBHOOK_SECRET:'dummy',RESEND_API_KEY:'fake',
 NOTIFICATION_WORKER_SECRET:'k'.repeat(48),NOTIFICATIONS_ENABLED:'true',NOTIFICATIONS_PROVIDER_VERIFIED:'true',NOTIFICATIONS_WEBHOOK_ENABLED:'true',
 NOTIFICATION_APPROVED_RECIPIENTS:'["qa@example.invalid"]',RESEND_FROM:'qa@example.invalid',HEALTH_PULSE:crypto.randomUUID(),DISPATCH_PULSE:crypto.randomUUID()};
const closed=()=>{throw Error('offline')};
const good={isolation:true,stale:false,unacknowledged:false};
function mock(opts={}){
 const calls=[];
 async function net(url,config){
  a.equal(config.redirect,'error');
  const u=new URL(url),name=u.pathname.split('/').pop();
  calls.push(name);
  if(u.host==='hc-ping.com'){a.equal(config.body,'');a.equal(config.headers,undefined);return new Response('OK')}
  if(url===APP_ORIGIN+'/')return new Response('data-invite-only',{headers:opts.bad?{}:{'Cache-Control':'no-store','Content-Security-Policy':"frame-ancestors 'none'",'X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});
  a.equal(u.origin,env.SUPABASE_URL);
  const data={nela_prune:opts.removed??0,nela_dashboard:{gateway_locked:opts.locked??true,snapshot:new Date().toISOString(),documents_ready:0,documents_action:opts.action??0,health:opts.health??good,brevo_overdue:false,lanes:(opts.tasks??['offers','campaigns','retention','renewals']).map(task=>({task,failures:0,succeeded:opts.last})),dead_email:0},nela_dispatch_slot:opts.slot??true,claim_due_email_notifications:[]};
  if(opts.deny===name)return new Response(null,{status:403});
  a.ok(name in data);return Response.json(data[name]);
 }
 return {net,calls};
}
test('functions load, defaults never send',async()=>{
 for(const f of ['dispatch','health','webhook','owner-priority'])a.equal(typeof(await import('./functions/'+f+'.mjs')).default,'function');
 for(const f of [dispatch,health])a.equal((await f({},closed)).status,204);
 a.equal((await webhook(new Request(APP_ORIGIN),{},closed)).status,503);
});
test('preview, changed project and bad pulses stop before work',async()=>{
 for(const patch of [{NELA_SITE_ID:'other'},{SUPABASE_URL:'https://wrong.invalid'},{DISPATCH_PULSE:'bad'}]){
 const {net,calls}=mock();await a.rejects(dispatch({...env,...patch},net));a.deepEqual(calls,[])}
});
test('duplicate schedule slot cannot re-claim or send success',async()=>{
 const {net,calls}=mock({slot:false});await dispatch(env,net);a.deepEqual(calls,['nela_dispatch_slot'])
});
test('approved empty queue health receipt only after claim',async()=>{
 const {net,calls}=mock();await dispatch(env,net);a.deepEqual(calls,['nela_dispatch_slot','claim_due_email_notifications',env.DISPATCH_PULSE])
});
test('database failure emits failure pulse only',async()=>{
 const {net,calls}=mock({deny:'claim_due_email_notifications'});await a.rejects(dispatch(env,net));a.equal(calls.at(-1),'fail')
});
test('healthy metadata and page issue empty heartbeat',async()=>{
 const {net,calls}=mock();await health(env,net);a.equal(calls.at(-1),env.HEALTH_PULSE)
});
test('stale mail, unconfirmed withdrawal, missing metadata and invalid headers fail',async()=>{
 for(const cfg of [{health:{...good,stale:true}},{health:{...good,unacknowledged:true}},{health:{}},{bad:true}]){
 const {net,calls}=mock(cfg);await a.rejects(health(env,net),/P1/);a.equal(calls.at(-1),'fail')}
});
test('isolation failure has priority',async()=>{const {net,calls}=mock({health:{...good,isolation:false}});await a.rejects(health(env,net),/P0/);a.equal(calls.at(-1),'fail')});
import {runtime} from './deployment.mjs';
test('runtime requires current published production and pinned origin, independent of build variables',()=>{
 const ctx={deploy:{context:'production',published:true}};
 const request=new Request(env.URL+'/api/resend-webhook');
 a.equal(runtime(ctx,env,request),env);
 a.equal(runtime(ctx,env),env);
 for(const deploy of [undefined,{}, {context:'production',published:false},{context:'deploy-preview',published:true}]){
  a.deepEqual(runtime({deploy},{...env,CONTEXT:'production',NETLIFY:'true'},request),{});
 }
 a.deepEqual(runtime(ctx,env,new Request('https://old--unit-test.netlify.app/')),{});
 for(const patch of [{SITE_NAME:'other'},{NELA_SITE_ID:''},{URL:'https://other.invalid'},{APP_ORIGIN:null}]){
  a.deepEqual(runtime(ctx,{...env,...patch},request),{});
 }
});
test('all entrypoints fail closed without handler metadata',async()=>{
 for(const f of ['dispatch','health','webhook','owner-priority']){
  const fn=(await import('./functions/'+f+'.mjs')).default;
  const r=await fn(new Request(APP_ORIGIN+'/'));
  a.equal(r.status, ['dispatch','health'].includes(f)?204:503);
 }
});
test('privileged scheduler rejects same project as owner UI',async()=>{
 const {net,calls}=mock();
 await a.rejects(dispatch({...env,URL:APP_ORIGIN},net));
 a.deepEqual(calls,[]);
});
import {recurring} from './scheduler.mjs';
test('four independent lanes gate, deduplicate and report sanitized results',async()=>{
 for(const lane of ['offers','campaigns','retention','renewals']){
  const key=lane.toUpperCase(),id=crypto.randomUUID(),cfg={...env,['NELA_'+key]:'approved',[key+'_PULSE']:id};
  await recurring(lane,env,closed);
  for(const result of [true,false,null]){
   const seen=[];
   const net=async(url,opt)=>{
    seen.push(url);
    if(url.includes('hc-ping')){a.equal(opt.body,'');a.equal(opt.headers,undefined);return new Response('OK')}
    a.equal(opt.body,'{}');return Response.json(result);
   };
   const run=recurring(lane,cfg,net);
   if(result===null)await a.rejects(run);else await run;
   a.deepEqual(seen,[env.SUPABASE_URL+'/rest/v1/rpc/nela_'+lane,...(result===false?[]:['https://hc-ping.com/'+id+(result?'':'/fail')])]);
  }
 }
 await a.rejects(recurring('unknown',env,closed));
});
import {guarded} from './fixture.mjs';
import {handle} from '../../server/owner-priority.mjs';
test('fixture enforces shared quota and reconstructs body without personal fields',async()=>{
 const cfg={NELA_SUPABASE_URL:env.SUPABASE_URL,NELA_PUBLISHABLE_KEY:'test',CF_ACCOUNT:'a'.repeat(32),CF_AI_TOKEN:'dummy',NELA_MODEL:'fixture',CF_FREE_FIXTURE:'yes'};
 const req=new Request(APP_ORIGIN,{method:'POST',headers:{Authorization:'Bearer fake-identity-123'}});
 for(const slot of [true,false,'true',null]){
  const calls=[];
  const net=async(url,opt)=>{
   if(url.endsWith('/user'))return Response.json({id:'synthetic'});
   if(url.endsWith('owner_priority'))return Response.json({provider:'fixture',facts:{upcoming:987,email:'sensitive',missingPrices:1}});
   if(url.endsWith('fixture_slot'))return Response.json(slot);
   calls.push([url,opt]);return Response.json({output:[{type:'message',content:[{type:'output_text',text:'{"priority":"verify_prices"}'}]}]});
  };
  const proxy=guarded(cfg,req,net);
  const r=await handle(req,cfg,proxy);
  a.equal(r.status,200);a.equal((await r.json()).source,'rules');
  a.equal(calls.length,Number(slot===true));a.doesNotMatch(JSON.stringify(calls),/987|sensitive|fake-identity/);
  await a.rejects(proxy('https://api.cloudflare.com/client/v4/accounts/'+cfg.CF_ACCOUNT+'/ai/v1/responses',{body:'sensitive'}));
 }
});

test('monitoring rejects duplicate, stale and blocked work and alarms on saturated cleanup',async()=>{
 for(const cfg of [{action:1},{tasks:Array(4).fill('offers')},{removed:5000},{removed:-1},{last:'2020-01-01'},{last:undefined}]){
  const {net,calls}=mock({last:new Date().toISOString(),...cfg});
  await a.rejects(health({...env,NELA_PRUNE:'approved',NELA_OFFERS:'approved'},net),/P1/);
  a.equal(calls.at(-1),'fail');
 }
 const {net,calls}=mock({last:new Date().toISOString(),removed:4999});
 await health({...env,NELA_PRUNE:'approved',NELA_OFFERS:'approved'},net);
 a.equal(calls[1],'nela_prune');
 a.equal(calls.at(-1),env.HEALTH_PULSE);
});

test('direct guest grants block health and maintenance',async()=>{
 const {net,calls}=mock({locked:false});
 await a.rejects(health({...env,NELA_PRUNE:'approved'},net),/P0/);
 a.deepEqual(calls,['nela_dashboard','fail']);
});

test('opt-in batch reuses one clock slot and only claims the next after acknowledgement',async()=>{
 const calls=[];let outstanding=false,attempt=0;
 const net=async(url,opt)=>{
  const name=url.split('/').pop();calls.push(name);
  if(name==='nela_dispatch_slot'||name==='notification_claim_current')return Response.json(true);
  if(name==='claim_due_email_notifications'){
   a.ok(!outstanding);a.equal(JSON.parse(opt.body).p_limit,1);
   if(++attempt===3)return Response.json([]);
   outstanding=true;return Response.json([{id:'job-'+attempt,attempt_count:1,destination:'qa@example.invalid',template:'booking_confirmation',payload:{manage_token:crypto.randomUUID(),starts_at:'2032-01-01T10:00:00Z',timezone:'Europe/Vienna'}}]);
  }
  if(name==='emails')return Response.json({id:'msg-'+attempt});
  if(name==='notification_finish_claim'){outstanding=false;return Response.json(true)}
  if(name===env.DISPATCH_PULSE)return new Response('ok');
  throw Error('unexpected');
 };
 for(const v of ['0','11','1.5',2])await a.rejects(dispatch({...env,NELA_DISPATCH_LIMIT:v},net));
 a.equal(calls.length,0);
 await dispatch({...env,NELA_DISPATCH_LIMIT:'4'},net);
 a.equal(attempt,3);a.equal(calls.filter(n=>n==='emails').length,2);
 a.equal(calls.filter(n=>n==='nela_dispatch_slot').length,1);a.equal(calls.at(-1),env.DISPATCH_PULSE);
});
