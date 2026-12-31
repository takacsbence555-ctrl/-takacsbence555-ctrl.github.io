import {test} from 'node:test';
import a from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {resolveReview,drain} from './delivery.mjs';
import {status} from './gateway.mjs';
import smoke from './worker-smoke.mjs';
test('edge gate with synthetic bindings',()=>smoke.test());
test('operator only, missing or broken lockdown cannot show green',async()=>{
 const token='z'.repeat(48),env={NELA_DASHBOARD:'approved',OPERATOR_TOKEN:token,APP_ORIGIN:'https://demo.pages.dev',
 SUPABASE_URL:'https://lpnewhfsbpwyjgdpoxqj.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'a'.repeat(48)};
 const req=(auth,suffix='')=>new Request('https://ops.invalid/api/ops-status'+suffix,{headers:{authorization:'Bearer '+auth}});
 for(const r of [req('bad'),req(token,'?x=1')])a.equal((await status(r,env,()=>a.fail())).status,401);
 const snapshot=new Date().toISOString();
 for(const gateway_locked of [true,false,undefined]){
  const r=await status(req(token),env,async()=>Response.json({gateway_locked,snapshot,
   health:{isolation:true,stale:false,unacknowledged:false},documents_action:0,documents_ready:0,
   lanes:['offers','retention','renewals','campaigns'].map(task=>({task,succeeded:snapshot,failures:0})),
   brevo_overdue:false,dead_email:0,reviews:0,brevo_pending:0}));
  a.equal(r.status,200);a.equal(r.headers.get('cache-control'),'no-store');
  const html=await r.text();
  a.equal(html.includes('Belső ellenőrzés rendben'),gateway_locked===true);
  a.equal(html.includes('P0'),gateway_locked!==true);
 }
});
test('expired lease payload never sent and uncertain result stays under review',async()=>{
 let outcome,called=false;
 const rpc=async (name,args)=>name==='nela_claim'?{id:randomUUID(),lease:randomUUID(),deadline:'2000-01-01T00:00:00Z',
  body:'YQ==',digest:createHash('sha256').update('a').digest('hex')}:(outcome=args.outcome,true);
 await drain(rpc,async()=>{called=true});
 a.equal(outcome,'unknown');a.equal(called,false);
});
test('only one conclusive receipt for this attempt, business and content resolves review',async()=>{
 const job={id:randomUUID(),business:randomUUID(),attempt:randomUUID(),status:'review',digest:'f'.repeat(64)};
 const match={...job,evidence:randomUUID(),status:'accepted'};
 for(const rows of [[],[match,match],...[{status:'timeout'},{business:randomUUID()},{digest:'0'.repeat(64)},{attempt:randomUUID()}].map(p=>[{...match,...p}])])
  a.equal(await resolveReview(()=>a.fail(),job,async()=>rows),false);
 for(const accepted of [true,false])a.ok(await resolveReview((name,args)=>{
  a.equal(name,'nela_review');a.equal(args.ok,accepted);a.equal(args.attempt_id,job.attempt);return true;
 },job,async()=>[{...match,status:accepted?'accepted':'definitely-rejected'}]));
});
