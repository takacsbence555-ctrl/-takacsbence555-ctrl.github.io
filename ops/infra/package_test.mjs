import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]);
const entry=async (project,name)=>(await import(pathToFileURL(resolve(root,project,'ops/infra/functions',name+'.mjs')))).default;
const owner=await entry('app','owner-priority');
const app='https://sandbox.netlify.app',ops='https://sandbox-ops.netlify.app',p='https://lpnewhfsbpwyjgdpoxqj.supabase.co',ctx={deploy:{context:'production',published:true}};
const page=readFileSync(root+'/app/pilot-dist/index.html','utf8');
assert.equal((page.match(/https:\/\/pilot.example.org\//g)||[]).length,12);
const headers=Object.fromEntries(readFileSync(root+'/app/pilot-dist/_headers','utf8').trim().split('\n').slice(1).map(l=>{const i=l.indexOf(':');return [l.slice(0,i).trim(),l.slice(i+1).trim()]}));
process.env={SITE_ID:'test',NELA_SITE_ID:'test',SITE_NAME:'sandbox',NELA_APP_NAME:'sandbox',APP_ORIGIN:app,URL:app,OWNER_PRIORITY:'approved',NELA_PUBLISHABLE_KEY:'sb_publishable_fake',SUPABASE_URL:p,NELA_SUPABASE_URL:p};
let calls=0;
globalThis.fetch=async (url,opt)=>{
 calls++;
 if(url===app+'/')return new Response(page,{headers});
 if(url.startsWith('https://hc-ping.com/')&&opt.body==='')return new Response('OK');
 if(!url.startsWith(p+'/rest/v1/rpc/'))throw Error('offline');
 const method=url.split('/').pop();
 if(method==='nela_dashboard')return Response.json({gateway_locked:true,snapshot:new Date().toISOString(),documents_ready:0,documents_action:0,health:{isolation:true,stale:false,unacknowledged:false},brevo_overdue:false,lanes:['offers','campaigns','retention','renewals'].map(task=>({task,failures:0,succeeded:new Date(Date.now()-1000).toISOString()})),dead_email:0});
 assert.ok(['nela_offers','nela_campaigns','nela_retention','nela_renewals'].includes(method));return Response.json(true);
};
const req=new Request(app+'/api/owner-priority',{method:'POST'});
assert.equal((await owner(req,ctx)).status,401);
process.env.SUPABASE_SERVICE_ROLE_KEY='s'.repeat(48);
assert.equal((await owner(req,ctx)).status,503);
Object.assign(process.env,{SITE_NAME:'sandbox-ops',URL:ops});
assert.equal((await (await entry('ops','webhook'))(new Request(ops+'/api/resend-webhook'),ctx)).status,503);
assert.equal((await (await entry('ops','brevo'))(new Request(ops+'/api/brevo-events'),ctx)).status,503);
assert.equal((await (await entry('ops','dispatch'))(null,ctx)).status,204);
for(let n of ['offers','campaigns','retention','renewals','health']){
 let f=await entry('ops',n);
 let key=n.toUpperCase();process.env['NELA_'+key]='approved';process.env[key+'_PULSE']=crypto.randomUUID();
 let before=calls;await f(null,{deploy:{context:'deploy-preview',published:false}});assert.equal(calls,before);
 assert.equal((await f(null,ctx)).status,204);
}
assert.equal(calls,11);
console.log('PASS built headers, UI, owner gate and eight existing ops entrypoints, 11 mock calls. No network.');
for(const file of ['index.html','app.js','style.css','product-core.js','multi-industry-preview.js','_headers']){
 const data=readFileSync(root+'/app/pilot-dist/'+file,'utf8');
 assert.ok(!/-----BEGIN [A-Z ]*PRIVATE KEY-----|AGE-SECRET-KEY-|sb_secret_|xkeysib-|gh[pousr]_[a-zA-Z0-9]{30,}|SUPABASE_SERVICE_ROLE_KEY|CF_AI_TOKEN|RESEND_API_KEY|SMTP_PASSWORD|whsec_[A-Za-z0-9+/]{20,}/.test(data),"sensitive client material");
 for(const [,body] of data.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)){
  assert.notEqual(JSON.parse(Buffer.from(body,'base64url')).role,'service_role');
 }
}
console.log('PASS client credential pattern audit');
