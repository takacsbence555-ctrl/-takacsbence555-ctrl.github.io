// No external transport or credentials. The caller supplies recorded synthetic responses only.
import {compare} from './reconcile.mjs';
import {receipt} from './reports.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,openSync,writeFileSync,closeSync,fsyncSync,linkSync,unlinkSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const events=new Set(['request','deferred','delivered','soft_bounce','hard_bounce','invalid_email','spam','blocked','unsubscribed']);
function requireValid(value){if(!value)throw Error('Evidence rejected')}
export async function auditDay(day,inbox,key,simulate){
 requireValid(/^\d{4}-\d{2}-\d{2}$/.test(day)&&new Date(day).toISOString().slice(0,10)===day&&typeof simulate==='function');
 const normalized=[],seen=new Set();
 for(let offset=0;offset<10000;offset+=100){
  const route='/v3/smtp/statistics/events?'+new URLSearchParams({startDate:day,endDate:day,offset,limit:100});
  const response=await simulate(route);
  requireValid(response.status===200&&Array.isArray(response.events)&&response.events.length<=100);
  for(const item of response.events){
   const {date,event,messageId}=item;
   requireValid(typeof date==='string'&&date.endsWith('Z')&&new Date(date).toISOString().slice(0,10)===day&&events.has(event));
   requireValid(typeof messageId==='string'&&/^[!-~]{1,512}$/.test(messageId));
   const row={'message-id':messageId,event,ts_event:Math.floor(Date.parse(date)/1000)};
   const id=JSON.stringify(row);
   requireValid(!seen.has(id));seen.add(id);normalized.push(row);
  }
  if(response.events.length<100){
   const result=compare(inbox,normalized,key);
   return {...result,verified:result.matched>0&&!result.missing&&!result.unverified};
  }
 }
 throw Error('Report truncated');
}
// Local, durable synthetic spool. A local sink acceptance is never a delivery acknowledgement.
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function spool(){
 const root=mkdtempSync(join(tmpdir(),'nela-qa-'));
 function store(path,bytes){
  const tmp=join(root,crypto.randomUUID());
  const fd=openSync(tmp,'wx',0o600);
  try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
  try{linkSync(tmp,path)}catch(e){if(e.code!=='EEXIST'||!readFileSync(path).equals(bytes))throw Error('Conflicting receipt')}
  finally{unlinkSync(tmp)}
  const folder=openSync(root,'r');
  try{fsyncSync(folder)}finally{closeSync(folder)}
 }
 function put(record){
  requireValid(/^QA-[0-9]+$/.test(record.reference)&&record.contact==='qa@example.invalid');
  const doc=receipt(record),id=hash(record.type+'#'+record.reference);
  store(join(root,id),doc.content);
  return {id,digest:doc.sha256};
 }
 async function processOne({id,digest},sink){
  requireValid(/^[0-9a-f]{64}$/.test(id)&&/^[0-9a-f]{64}$/.test(digest));
  const content=readFileSync(join(root,id));
  requireValid(hash(content)===digest);
  const marker=join(root,id+'.accepted');
  try{requireValid(readFileSync(marker,'utf8')===digest);return 'duplicate'}catch(e){if(e.code!=='ENOENT')throw e}
  const acceptance=await sink({id,content,mime:'text/plain; charset=utf-8'});
  requireValid(acceptance===digest);
  store(marker,Buffer.from(digest));
  return 'simulated';
 }
 return {root,put,processOne};
}
