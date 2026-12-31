import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {requestCode} from './issuer.mjs';
test('identity comes from fresh trusted session and failure output is neutral',async()=>{
 const business=randomUUID(),id=randomUUID(),code=randomUUID(),now=Date.now();
 const me={id,email:'verified@example.invalid',email_confirmed_at:new Date(now-300000).toISOString(),
  last_sign_in_at:new Date(now-1000).toISOString(),active:true,pending_change:false};
 let calls=0,sent=[];
 const request={session:'synthetic',purpose:'recover',business,email:'ignored@example.invalid'};
 const deps={now:()=>now,verify:async()=>me,rpc:async(name,p)=>{
  assert.equal(name,'nela_issue_bound');assert.equal(p.subject,id);assert.equal(p.verified,me.email);calls++;return code;
 },deliver:async x=>sent.push(x)};
 for(const patch of [{active:false},{pending_change:true},{email_confirmed_at:null},{last_sign_in_at:new Date(now-121000).toISOString()},{id:'invalid'}])
  assert.deepEqual(await requestCode(request,{...deps,verify:async()=>({...me,...patch})}),{received:true});
 assert.equal(calls,0);
 for(const rpc of [async()=>null,async()=>{throw Error('offline')},deps.rpc])
  assert.deepEqual(await requestCode(request,{...deps,rpc}),{received:true});
 assert.deepEqual(sent,[{business,code,purpose:'recover',to:me.email}]);assert.equal(calls,1);
});
