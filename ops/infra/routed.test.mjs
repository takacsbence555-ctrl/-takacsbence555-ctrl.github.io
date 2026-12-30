// Execute only the staged client helper with an in-process network surrogate.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {rules} from './guest_policy.mjs';
import {guest} from './gateway.mjs';
import {randomBytes} from 'node:crypto';
const source=readFileSync(process.argv[2]+'/app.js','utf8');
const code=source.match(/async function supabaseRpc\(fn,params\)\{[^]*?\n\}/)[0];
assert.ok(!code.includes('SUPABASE_KEY')&&!code.includes('rest/v1'));
assert.ok(source.includes('headers:ownerAuthHeaders()'));
const key=()=>randomBytes(32).toString('hex');
const edge=process.argv[3]==='edge';
const e={APP_ORIGIN:edge?'https://demo.pages.dev':'https://demo.netlify.app',SUPABASE_URL:'https://lpnewhfsbpwyjgdpoxqj.supabase.co',SUPABASE_SERVICE_ROLE_KEY:key(),GUEST_SCOPE_KEY:key(),NELA_GUEST:'approved'};
let hits=0,admit=true;
const mock=async(u,o)=>{
 assert.equal(o.headers.apikey,e.SUPABASE_SERVICE_ROLE_KEY);
 if(u.endsWith('/nela_admit'))return Response.json(admit);
 hits++;return Response.json({fn:u.split('/').pop(),params:JSON.parse(o.body)});
};
const client=runInNewContext(code+';supabaseRpc',{fetch:async(url,opt)=>{
 assert.equal(url,edge?'https://ops-qa.unit.workers.dev/api/guest':'https://ops-qa.netlify.app/api/guest');
 assert.deepEqual(Object.keys(opt.headers),['Content-Type']);
 const req=new Request(url,opt);req.headers.set('origin',e.APP_ORIGIN);
 return guest(req,e,'127.0.0.1',mock);
}});
for(const fn of rules.keys()){
 const data=await client(fn,{test:true});
 assert.equal(data.fn,fn);assert.equal(data.params.test,true);
}
await assert.rejects(client('sandbox_page',{}),/400/);
await assert.rejects(client('find_nearby',{x:'a'.repeat(32768)}),/400/);
admit=false;
await assert.rejects(client('customer_access',{}),/429/);
assert.equal(hits,rules.size);
console.log('PASS routed staged client and mocked gateway for',hits,'guest RPCs and three denials');
