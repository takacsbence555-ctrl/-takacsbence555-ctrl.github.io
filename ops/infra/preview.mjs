// Private UI smoke only. Never proxies DB or provider calls.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]);
const files=new Map();
for(const name of ['index.html','app.js','product-core.js','multi-industry-preview.js','style.css']){
 let s=readFileSync(resolve(root,name),'utf8');
 if(name==='app.js'){
  assert.equal(s.split('https://lpnewhfsbpwyjgdpoxqj.supabase.co').length,2);
  s=s.replace('https://lpnewhfsbpwyjgdpoxqj.supabase.co','/mock-disabled').replace(/const SUPABASE_KEY="sb_publishable_[^"]+";/,'const SUPABASE_KEY="offline";');
 }
 if(name==='index.html')s=s.replace(/href="https:[^"]*"/g,'href="#"').replace('<body','<body data-offline="true"');
 assert.doesNotMatch(s,/supabase\.co|sb_publishable_|lpnewhfsbpwyjgdpoxqj|sb_secret_/);
 files.set('/'+name,s);
}
const server=createServer((req,res)=>{
 const path=req.url==='/'?'/index.html':req.url;
 const ok=req.method==='GET'&&req.headers.host==='127.0.0.1:'+server.address().port&&files.has(path);
 res.writeHead(ok?200:404,{'Content-Type':path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html; charset=utf-8',
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; sandbox allow-scripts allow-same-origin"});
 res.end(ok?files.get(path):'');
});
server.listen(0,'127.0.0.1',async()=>{
 const base='http://127.0.0.1:'+server.address().port;
 if(process.argv[3]!=='--test'){console.log(base);return}
 try{
  for(const path of files.keys()){
   const r=await fetch(base+path);
   assert.equal(r.status,200);assert.ok(r.headers.get('content-security-policy').includes("connect-src 'none'"));
  }
  for(const path of ['/rest/v1','/api/owner-priority','/.env','/app.js?token=example'])assert.equal((await fetch(base+path)).status,404);
  console.log('PASS private loopback preview without backend or API routes');
 }finally{server.close()}
});
