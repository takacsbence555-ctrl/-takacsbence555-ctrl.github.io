// Wrap only the product's static demonstration. Refuse all other external data.
export function guarded(env,req,net=fetch){
 const base=env.NELA_SUPABASE_URL;
 const cloud='https://api.cloudflare.com/client/v4/accounts/'+env.CF_ACCOUNT+'/ai/v1/responses';
 const expected='Synthetic example: 3 upcoming visits, 2 missing prices. Reply only with JSON {"priority":"verify_prices"}';
 return async(url,opt)=>{
  if(['/auth/v1/user','/rest/v1/rpc/owner_priority','/rest/v1/rpc/business_tools'].some(s=>url===base+s))return net(url,opt);
  if(url!==cloud||env.NELA_MODEL!=='fixture'||env.CF_FREE_FIXTURE!=='yes'||!env.CF_AI_TOKEN)throw Error('disabled');
  const body={model:'@cf/openai/gpt-oss-20b',input:expected,max_output_tokens:256,store:false};
  if(opt.body!==JSON.stringify(body))throw Error('fixture drift');
  const slot=await net(base+'/rest/v1/rpc/nela_fixture_slot',{method:'POST',redirect:'error',headers:{
    Authorization:req.headers.get('authorization'),apikey:env.NELA_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(2500)});
  if(!slot.ok||await slot.json()!==true)throw Error('quota');
  return net(cloud,{method:'POST',redirect:'error',credentials:'omit',signal:opt.signal,body:JSON.stringify(body),
    headers:{Authorization:'Bearer '+env.CF_AI_TOKEN,'Content-Type':'application/json'}});
 };
}
