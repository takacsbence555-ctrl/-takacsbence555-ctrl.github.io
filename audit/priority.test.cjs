const test=require('node:test'),assert=require('node:assert/strict');
const env={NELA_SUPABASE_URL:'https://'+ 'b'.repeat(20)+'.supabase.co',NELA_PUBLISHABLE_KEY:'test',NELA_MODEL:'local'};
const req=(token='Bearer isolated-example',opts={})=>new Request('https://test.invalid/api/owner-priority',{method:'POST',headers:{Authorization:token},...opts});
async function run(input,provider='local',status=200,config=env){
 const {handle}=await import('../server/owner-priority.mjs');
 const calls=[];
 const res=await handle(input,config,async(url,o)=>{
  calls.push([url,o]);
  if(url.endsWith('/user'))return Response.json({id:'id'});
  if(url.endsWith('/owner_priority'))return Response.json({provider,facts:{upcoming:987,email:'sensitive',missingPrices:1}},{status});
  if(url.includes('cloudflare'))return Response.json({output:[{type:'message',content:[{type:'output_text',text:'{"priority":"verify_prices"}'}]}]});
  return Response.json({done:true,response:'{"priority":"check_capacity"}'});
 });
 return {status:res.status,data:await res.json(),calls};
}
test('reject anonymous, body override, denied role',async()=>{
 assert.equal((await run(req(''))).status,401);
 assert.equal((await run(req(undefined,{body:'{}'}))).calls.length,0);
 assert.equal((await run(req(),'local',403)).status,403);
});
test('only allowlisted numbers to local model and no identity',async()=>{
 const x=await run(req());assert.equal(x.data.source,'model');assert.equal(x.data.requiresApproval,true);
 assert.doesNotMatch(JSON.stringify(x.calls[2]),/isolated-example|sensitive/);
 assert.equal((await run(req(),'rules')).calls.length,2);
});
test('fixture cannot influence real decisions or transmit data',async()=>{
 const x=await run(req(),'fixture',200,{...env,NELA_MODEL:'fixture',CF_FREE_FIXTURE:'yes',CF_ACCOUNT:'a'.repeat(32),CF_AI_TOKEN:'dummy'});
 assert.equal(x.data.source,'rules');assert.equal(x.data.fixture,true);
 assert.doesNotMatch(JSON.stringify(x.calls[2]),/987|sensitive|isolated-example/);
});
test('Netlify entrypoint fails closed without approved host and project',async()=>{
 const {default:endpoint}=await import('../netlify/functions/owner-priority.mjs');
 assert.equal((await endpoint(req())).status,503);
});
