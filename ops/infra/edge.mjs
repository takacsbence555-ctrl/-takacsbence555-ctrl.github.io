// Alternate heartbeat transport. Never accept arbitrary callback URLs.
export async function pulse(id,failed,send){
 if(!/^[a-zA-Z0-9_-]{20,128}$/.test(id)||typeof send!=='function')throw Error('invalid heartbeat');
 const r=await send('https://uptime.betterstack.com/api/v1/heartbeat/'+id+(failed?'/fail':''),{method:'POST',body:'',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(4000)});
 if(!r.ok)throw Error('heartbeat refused');
}
export function budget(used,cap){
 if(!Number.isFinite(used)||!Number.isFinite(cap)||used<0||cap<=0)return 'stop';
 return used>=cap?'stop':used>=.9*cap?'essential-only':used>=.75*cap?'reduce':used>=.5*cap?'review':'normal';
}
export function due(ms){
 const minute=new Date(ms).getUTCMinutes();
 if(!Number.isInteger(minute))throw Error('invalid timestamp');
 return ['health','offers',...(minute%15===0?['campaigns','dispatch']:[]),...(minute===10?['retention']:minute===40?['renewals']:[])];
}
export async function tick(time,adapters){
 for(const task of due(time)){
  if(adapters[task]?.enabled!==true)continue;
  const a=adapters[task];
  try{
   if(await a.hasWork())await a.run();
   await a.heartbeat(false);
  }catch{await a.heartbeat(true).catch(()=>{})}
 }
}
