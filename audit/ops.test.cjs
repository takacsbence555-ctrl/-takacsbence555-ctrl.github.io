'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {watch}=require('./pilot-watch.cjs');
const {stage}=require('./netlify-stage.cjs');
const {assess,checks}=require('./external-auth.cjs');
const sample={tenantAlert:false,restoreVerified:true,bookingErrors:0,oldestPendingMinutes:0,sampleTime:100};
const cfg=require('../ops/auth.example.json');
const request=async(url,o)=>{
 a.equal(o.redirect,'error');a.equal(o.credentials,'omit');
 return new Response('<html data-invite-only>',{headers:{'cache-control':'no-store','referrer-policy':'no-referrer','content-security-policy':"frame-ancestors 'none'",'x-robots-tag':'noindex'}});
};
test('pilot watchdog requires fresh data and protected invite page',async()=>{
 const run=(s,r=request)=>watch(cfg.origin,s,r,100);
 a.equal((await run(sample)).severity,'OK');
 for(const bad of [{sampleTime:101},{sampleTime:-999999},{bookingErrors:1},{restoreVerified:false},{oldestPendingMinutes:31}])a.equal((await run({...sample,...bad})).severity,'P1');
 for(const bad of [async()=>new Response('ok'),async()=>{throw Error()}])a.equal((await run(sample,bad)).severity,'P1');
 a.equal((await run({tenantAlert:true})).severity,'P0');
 await a.rejects(run({...sample,email:'blocked'}));await a.rejects(run({}));
 await a.rejects(watch('http://localhost/',sample,request,100));
});
test('SMTP profiles, exact callback, incomplete evidence, no secrets',()=>{
 a.deepEqual(assess(cfg),checks);
 const ok={...cfg,...Object.fromEntries(checks.map(k=>[k,true]))};
 a.deepEqual(assess(ok),[]);
 a.deepEqual(assess({...ok,provider:'brevo',port:587,host:'smtp-relay.brevo.com',tls:'STARTTLS'}),[]);
 for(const x of [{port:25},{password:''},{callback:cfg.origin+'*'},{tls:'none'}])a.throws(()=>assess({...ok,...x}));
 a.match(fs.readFileSync(path.join(__dirname,'../ops/magic-link.html'),'utf8'),/href="{{ .ConfirmationURL }}"/);
});
test('Netlify staging fails closed, publishes six assets with legal navigation and private headers',()=>{
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'stage-'));
 try{
 const out=path.join(tmp,'public');
 a.throws(()=>stage(out,{}));
 const links=Object.fromEntries(['IMPRINT','PRIVACY','TERMS','SUPPORT'].map(k=>['PILOT_'+k,cfg.origin+k]));
 a.throws(()=>stage(out,{...links,PILOT_PRIVACY:'javascript:alert(1)'}));
 stage(out,links);
 a.deepEqual(fs.readdirSync(out).sort(),['_headers','app.js','index.html','multi-industry-preview.js','product-core.js','style.css']);
 for(const url of Object.values(links))a.ok(fs.readFileSync(path.join(out,'index.html'),'utf8').includes(url));
 a.match(fs.readFileSync(path.join(out,'_headers'),'utf8'),/X-Robots-Tag: noindex/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
