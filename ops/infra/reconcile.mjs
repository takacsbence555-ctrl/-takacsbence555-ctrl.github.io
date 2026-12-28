import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
// Run privately against an independent operator-reviewed provider report.
export function compare(inbox,provider,key){
 if(!Array.isArray(inbox)||!Array.isArray(provider)||typeof key!=='string'||key.length<32)throw Error();
 const index=new Set();
 const item=(ref,kind,ts)=>{
  if(!/^[a-f0-9]{64}$/.test(ref)||typeof kind!=='string'||!/^[a-z_]{3,30}$/.test(kind)||!Number.isSafeInteger(ts))throw Error();
  return JSON.stringify([ref,kind,ts]);
 };
 for(const row of provider){
  if(typeof row['message-id']!=='string'||!row['message-id'])throw Error();
  index.add(item(createHmac('sha256',key).update(row['message-id']).digest('hex'),row.event,row.ts_event));
 }
 let matched=0,unverified=0;
 for(const row of inbox){
  if(index.delete(item(row.ref,row.kind,row.stamp)))matched++;else unverified++;
 }
 return {matched,unverified,missing:index.size};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const {inbox,provider}=JSON.parse(readFileSync(0,'utf8'));
  const r=compare(inbox,provider,process.env.BREVO_EVENT_KEY);
  console.log(JSON.stringify(r));
  if(!r.matched||r.unverified||r.missing)process.exitCode=1;
 }catch{console.error('Reconciliation refused');process.exitCode=2}
}
