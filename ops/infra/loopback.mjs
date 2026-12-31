// CI only. No configuration inputs or requests outside loopback.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {guest} from './gateway.mjs';
const request=globalThis.fetch;
globalThis.fetch=()=>{throw Error('disabled')};
const local=(port,path,options={})=>{
 assert.ok([9999,8025,13001].includes(port)&&path.startsWith('/')&&!path.startsWith('//'));
 const url=new URL('http://127.0.0.1:'+port+path);
 assert.equal(url.origin,'http://127.0.0.1:'+port);
 return request(url,{signal:AbortSignal.timeout(6000),...options,redirect:'manual'});
};
const post=(port,path,data,token)=>local(port,path,{method:'POST',body:JSON.stringify(data),
 headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})}});
const mail=async()=> (await (await local(8025,'/api/v1/messages')).json()).messages
 .filter(m=>m.To.some(t=>t.Address==='allowed@example.invalid')).map(m=>m.ID);
import {requestCode} from './issuer.mjs';
async function signIn(onVerified){
const before=new Set(await mail());
assert.equal((await post(9999,'/otp',{email:'allowed@example.invalid',create_user:false})).status,200);
let id;
for(let i=0;i<30&&!id;i++){await delay(400);id=(await mail()).find(x=>!before.has(x))}
assert.ok(id);
const msg=await (await local(8025,'/api/v1/message/'+encodeURIComponent(id))).json();
const links=(msg.HTML+' '+msg.Text).replaceAll('&amp;','&').match(/http:\/\/127\.0\.0\.1:9999\/verify\?[^"\s'<>]+/g);
assert.ok(links?.length);
async function follow(){
 const u=new URL(links[0]);
 const res=await local(9999,u.pathname+u.search);
 if(res.status>=400)return null;
 assert.ok([302,303,307].includes(res.status));
 const location=new URL(res.headers.get('location'));
 assert.equal(location.hostname,'127.0.0.1');
 const tokens=new URLSearchParams(location.hash.slice(1));
 return tokens.has('access_token')?tokens:null;
}
const tokens=await follow();
const user=tokens?.get('access_token');
assert.ok(user);
assert.ok(!(await follow()));
const me=await local(9999,'/user',{headers:{authorization:'Bearer '+user}});
assert.equal(me.status,200);
const identity=(await me.json()).id;
if(onVerified)await onVerified(user);
const refresh_token=tokens.get('refresh_token');
assert.ok(identity&&refresh_token);
assert.ok((await post(9999,'/logout?scope=global',{},user)).ok);
const revoked=await post(9999,'/token?grant_type=refresh_token',{refresh_token});
assert.ok([400,401,403].includes(revoked.status));
return {identity,user};
}
const {identity,user}=await signIn();
console.log('PASS global logout blocks refresh');
console.log('PASS local GoTrue -> Mailpit -> single use link, replay rejected');
const part=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const data=part({alg:'HS256',typ:'JWT'})+'.'+part({role:'service_role',exp:Math.floor(Date.now()/1000)+180});
const service=data+'.'+createHmac('sha256','isolated-ci-jwt-secret-never-used-in-production-20261016').update(data).digest('base64url');
const db='https://lpnewhfsbpwyjgdpoxqj.supabase.co';
const env={APP_ORIGIN:'https://qa.pages.dev',SUPABASE_URL:db,SUPABASE_SERVICE_ROLE_KEY:service,NELA_GUEST:'approved',NELA_USAGE:'approved',GUEST_SCOPE_KEY:'x'.repeat(48)};
const params={p_business_slug:'x',p_staff_slug:'x',p_service_slug:'x',p_date:null,p_local:false};
let ready=false;
for(let n=0;n<40&&!ready;n++){
 try{ready=(await post(13001,'/rpc/nela_dashboard',{},service)).ok}catch{}
 if(!ready)await delay(500);
}
assert.ok(ready);
for(const token of [null,user]){
 for(const [name,args] of [['calendar_window',params],['nela_dashboard',{}]]){
  const res=await post(13001,'/rpc/'+name,args,token);
  assert.ok([401,403,404].includes(res.status),'client access not denied');
 }
}
let accepted=0;
async function adapter(url,options){
 const name=url.split('/').pop();
 assert.ok(['nela_admit','nela_metered_window'].includes(name));
 assert.equal(url,db+'/rest/v1/rpc/'+name);
 if(name==='nela_metered_window')accepted++;
 return local(13001,'/rpc/'+name,options);
}
const call=()=>guest(new Request('https://qa.invalid/api/guest',{method:'POST',headers:{origin:env.APP_ORIGIN,'content-type':'application/json'},
 body:JSON.stringify({fn:'calendar_window',params})}),env,'192.0.2.72',adapter);
const responses=await Promise.all(Array.from({length:16},call));
assert.equal(responses.filter(r=>r.status===200).length,12);
assert.equal(responses.filter(r=>r.status===429).length,4);
assert.equal(accepted,12);
for(const r of responses)if(r.ok)assert.deepEqual(await r.json(),[]);
console.log('PASS isolated PostgREST locked role checks, gateway 12 allowed + 4 throttled, service-only dashboard');
await delay(61000);
assert.ok((await signIn(async session=>{
 const business=process.argv[2],received=[];
 const deps={
  verify:async token=>{
   const r=await local(9999,'/user',{headers:{authorization:'Bearer '+token}});
   assert.equal(r.status,200);
   const person=await r.json();
   // Only the fresh CI session. Live revocation and pending-address status need a trusted project adapter.
   return {...person,active:true,pending_change:false};
  },
  rpc:async(name,body)=>{
   assert.equal(name,'nela_issue_bound');
   const r=await post(13001,'/rpc/'+name,body,service);
   assert.ok(r.ok);return r.json();
  },
  deliver:async x=>received.push(x)
 };
 for(const b of [crypto.randomUUID(),business]){
  const result=await requestCode({session,business:b,purpose:'login'},deps);
  assert.deepEqual(result,{received:true});
 }
 assert.equal(received.length,1);
 assert.ok(received[0].business===business&&received[0].to==='allowed@example.invalid');
 const p={op:'login',salon:'qa-locked-beauty',code:received[0].code};
 const access=await post(13001,'/rpc/customer_access',{p},service);
 assert.ok(access.ok);
 const key=await access.json();
 assert.ok(!(await post(13001,'/rpc/customer_access',{p},service)).ok);
 assert.ok((await post(13001,'/rpc/customer_access',{p:{op:'logout_all',key}},service)).ok);
 console.log('PASS local GoTrue -> private proof -> one tenant-bound code, replay refused, local sink');
})).identity===identity);
console.log('PASS same identity recovered by a fresh local magic link after logout');
