import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomBytes,createHash} from 'node:crypto';
import {auditDay,spool} from './mail_drill.mjs';
import {rmSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
test('mocked Brevo pagination, downtime, replay and mismatches',async()=>{
 const key=randomBytes(32).toString('hex'),day='2026-12-28';
 const rows=Array.from({length:101},(_,i)=>({date:day+'T00:00:00Z',event:'delivered',messageId:i+'@example.invalid'}));
 const inbox=rows.map(r=>({ref:createHmac('sha256',key).update(r.messageId).digest('hex'),kind:r.event,stamp:Date.parse(r.date)/1000}));
 const simulate=async route=>{assert.match(route,/^\/v3\/smtp\/statistics\/events\?/);const start=Number(route.match(/offset=(\d+)/)[1]);return {status:200,events:rows.slice(start,start+100)}};
 assert.deepEqual(await auditDay(day,inbox,key,simulate),{matched:101,unverified:0,missing:0,verified:true});
 assert.equal((await auditDay(day,inbox.slice(1),key,simulate)).verified,false);
 for(const bad of [{status:429},{status:200,events:[rows[0],rows[0]]},{status:200,events:[{}]}])await assert.rejects(auditDay(day,inbox,key,async()=>bad));
});
test('durable withdrawal and contract, simulated interruption, idempotent retry, conflicting body and damage',async t=>{
 const q=spool();t.after(()=>rmSync(q.root,{recursive:true,force:true}));
 const body={reference:'QA-9',type:'withdrawal',contact:'qa@example.invalid',consumer:'QA',utc:new Date().toISOString(),provider:'Test',declaration:'Widerruf'};
 const r=q.put(body);
 assert.deepEqual(q.put(body),r);
 assert.throws(()=>q.put({...body,declaration:'changed'}));
 const accepted=new Set();
 const sink=async({id,content})=>{accepted.add(id);return createHash('sha256').update(content).digest('hex')};
 await assert.rejects(q.processOne(r,async d=>{await sink(d);throw Error('interrupted')}));
 assert.equal(await q.processOne(r,sink),'simulated');
 assert.equal(await q.processOne(r,sink),'duplicate');assert.equal(accepted.size,1);
 const c=q.put({...body,type:'contract',appointment:'11:00 Europe/Vienna',total:'0 EUR',terms:'AGB',notice:'Widerruf',payment:'QA',form:'Form',service:'QA'});
 assert.ok(readFileSync(join(q.root,c.id)).includes('AGB'));
 assert.equal(await q.processOne(c,sink),'simulated');
 writeFileSync(join(q.root,c.id),'broken');await assert.rejects(q.processOne(c,sink));
});
import {allowed,rules} from './guest_policy.mjs';
test('all guest RPCs have a proposed limit, shared actions cannot double the budget, outage denies',async()=>{
 const names=[...readFileSync(new URL('./guest_acl.sql',import.meta.url),'utf8').matchAll(/'public\.([a-z0-9_]+)\(/g)].map(m=>m[1]);
 assert.equal(names.length,27);assert.deepEqual([...rules.keys()].sort(),names.sort());
 const usage=new Map(),scope='1'.repeat(64);
 const atomic=async({bucket,limit})=>{usage.set(bucket,(usage.get(bucket)||0)+1);return usage.get(bucket)<=limit};
 const results=await Promise.all(Array.from({length:120},(_,i)=>allowed(i%2?'book_quoted':'reserve_visit',scope,atomic)));
 assert.equal(results.filter(Boolean).length,6);
 assert.equal(await allowed('reserve_visit','2'.repeat(64),atomic),true);
 assert.equal(await allowed('owner_dashboard',scope,atomic),false);
 assert.equal(await allowed('portal_guest',scope,async()=>{throw Error()}),false);
});
import {guest,status} from './gateway.mjs';
import worker from './worker.mjs';
test('isolated guest gateway, spoofed headers ignored, provider denial, dashboard authorization and Workers routing',async()=>{
 const e={APP_ORIGIN:'https://demo.netlify.app',OPS_ORIGIN:'https://test.x.workers.dev',SUPABASE_URL:'https://lpnewhfsbpwyjgdpoxqj.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'a'.repeat(48),GUEST_SCOPE_KEY:'b'.repeat(48),OPERATOR_TOKEN:'c'.repeat(48),NELA_GUEST:'approved',NELA_DASHBOARD:'approved'};
 const req=(fn='calendar_window')=>new Request(e.OPS_ORIGIN+'/api/guest',{method:'POST',headers:{origin:e.APP_ORIGIN,'content-type':'application/json','x-forwarded-for':'untrusted'},body:JSON.stringify({fn,params:{}})});
 let calls=0;
 const net=async(url,opt)=>{calls++;if(url.endsWith('nela_admit')){assert.equal(JSON.parse(opt.body).p_lane,'calendar');return Response.json(true)}return Response.json([])};
 assert.equal((await guest(req(),e,'127.0.0.1',net)).status,200);assert.equal(calls,2);
 const scopes=[];
 const quota=async(url,opt)=>{scopes.push(JSON.parse(opt.body).p_scope);return Response.json(false)};
 for(const ip of ['192.0.2.1','::ffff:192.0.2.1','2001:db8::1','2001:0db8:0:0::2','2001:db8:0:1::1'])
  assert.equal((await guest(req(),e,ip,quota)).status,429);
 assert.equal(scopes[0],scopes[1]);assert.equal(scopes[2],scopes[3]);assert.notEqual(scopes[3],scopes[4]);
 for(const ip of ['::1%lo','dead','999.0.0.1'])assert.equal((await guest(req(),e,ip,quota)).status,400);
 assert.equal(scopes.length,5);
 assert.equal((await guest(req(),e,null,net)).status,400);
 assert.equal((await guest(req('owner_dashboard'),e,'127.0.0.1',net)).status,400);
 assert.equal((await guest(req(),e,'127.0.0.1',async()=>Response.json(false))).status,429);
 assert.equal((await status(req(),e,net)).status,401);
 const snapshot=new Date().toISOString();
 const record={snapshot,documents_ready:0,documents_action:1,health:{isolation:true,stale:false,unacknowledged:false},dead_email:0,reviews:0,brevo_overdue:false,brevo_pending:0,lanes:['offers','campaigns','retention','renewals'].map(task=>({task,succeeded:snapshot,failures:0}))};
 const r=await status(new Request(e.OPS_ORIGIN+'/api/ops-status',{headers:{authorization:'Bearer '+e.OPERATOR_TOKEN}}),e,async()=>Response.json(record));
 assert.equal(r.status,200);assert.match(await r.text(),/Beavatkozás szükséges/);assert.equal(r.headers.get('cache-control'),'no-store');
 assert.equal((await worker.fetch(req(),e)).status,404);
 const edge=req();Object.defineProperty(edge,'cf',{value:{}});edge.headers.set('cf-connecting-ip','127.0.0.1');
 const original=globalThis.fetch;try{globalThis.fetch=net;assert.equal((await worker.fetch(edge,e)).status,200)}finally{globalThis.fetch=original}
});
import {render,enqueue,drain} from './delivery.mjs';
import {due,tick,budget,pulse} from './edge.mjs';
test('DE messages, zero-work exit and unknown acceptance',async()=>{
 const data={salon:'Test',service:'Haarschnitt',utc:'2027-01-03T10:00:00Z',timezone:'Europe/Vienna',reference:'QA',total:'10 EUR',refund:'0 EUR',contact:'qa@example.invalid',approvedOrigin:'https://demo.invalid',manage:'https://demo.invalid/#manage='+crypto.randomUUID()};
 assert.ok(render('confirmation',data).includes('11:00'));
 assert.ok(render('reminder',data).includes('Termin verwalten'));
 assert.ok(!render('cancel',data).includes('#manage'));
 assert.throws(()=>render('confirmation',{...data,timezone:''}));
 const q=[];let outcome;
 async function rpc(name,args){
  if(name==='nela_enqueue'){
   const content=Buffer.from(args.d.slice(2),'hex');
   q.push({id:crypto.randomUUID(),lease:crypto.randomUUID(),body:content.toString('base64'),digest:createHash('sha256').update(content).digest('hex')});return q[0].id;
  }
  if(name==='nela_claim')return q.shift()??null;
  if(name==='nela_finish'){outcome=args.outcome;return true}
  throw Error();
 }
 await enqueue(rpc,crypto.randomUUID(),crypto.randomUUID(),'confirmation',data);
 assert.equal(await drain(rpc,async()=>{throw Error()}),1);assert.equal(outcome,'unknown');
 assert.equal(await drain(rpc,async()=>assert.fail()),0);
});
test('alternate heartbeat, budget stops and shared cron without empty sends',async()=>{
 assert.deepEqual([.2,.5,.75,.9,1,NaN].map(x=>budget(x,1)),['normal','review','reduce','essential-only','stop','stop']);
 let seen=0,total=0;
 for(let m=0;m<1440;m+=5)total+=due(m*60000).length;
 assert.equal(total,816);
 await tick(0,{dispatch:{enabled:true,hasWork:async()=>false,run:async()=>assert.fail(),heartbeat:async failed=>{assert.equal(failed,false);seen++}}});
 assert.equal(seen,1);
 await pulse('x'.repeat(30),true,async(url,o)=>{assert.ok(url.endsWith('/fail'));assert.equal(o.body,'');return new Response('OK')});
});
test('suppression only after independent provider match and tenant resolution',async()=>{
 const {suppress}=await import('./delivery.mjs');
 const k=randomBytes(32).toString('hex'),ref=createHmac('sha256',k).update('mail').digest('hex');
 const inbox=[{ref,kind:'spam',stamp:12}],provider=[{'message-id':'mail',event:'spam',ts_event:12}];
 let n=0;
 const rpc=async(name,args)=>{assert.equal(name,'nela_hold');assert.deepEqual(args,{b:'A',r:'1',why:'complaint'});n++;return true};
 const lookup=async x=>x===ref?[{b:'A',r:'1'}]:[];
 await assert.rejects(suppress(inbox,[],k,lookup,rpc));
 await assert.rejects(suppress(inbox,provider,k,async()=>[],rpc));
 assert.equal(n,0);
 assert.equal(await suppress(inbox,provider,k,lookup,rpc),1);
 assert.equal(n,1);
});
