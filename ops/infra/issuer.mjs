// Private backend only. No HTTP entry point, default transport or address lookup.
// verify must consult live Auth and check session revocation, not merely decode a JWT.
// The caller enforces independent per-network abuse limits before calling this adapter.
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
export async function requestCode({business,purpose,session},{verify,rpc,deliver,now=Date.now}){
 const response={received:true};
 try{
  if(!uuid(business)||!['login','recover'].includes(purpose)||typeof session!=='string'||!session)return response;
  const auth=await verify(session);
  const age=now()-Date.parse(auth?.last_sign_in_at);
  if(!uuid(auth?.id)||auth.active!==true||typeof auth.email!=='string'||auth.email.length>320||
     !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(auth.email)||!Number.isFinite(age)||age<0||age>120000||
     !(Date.parse(auth.email_confirmed_at)<=now())||auth.pending_change!==false)return response;
  const code=await rpc('nela_issue_bound',{b:business,subject:auth.id,verified:auth.email,purpose});
  if(uuid(code))await deliver({to:auth.email,code,purpose,business});
 }catch{}
 return response;
}
