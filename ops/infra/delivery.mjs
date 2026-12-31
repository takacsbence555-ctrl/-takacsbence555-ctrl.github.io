import {createHash} from 'node:crypto';
import {receipt} from './reports.mjs';
function valid(ok){if(!ok)throw Error('Document refused')}
function line(value){valid(typeof value==='string'&&value.trim()&&value.length<=512&&!/[\x00-\x1f\x7f]/.test(value));return value}
export function render(kind,data){
 if(['contract','withdrawal'].includes(kind)){
  valid(data.type===kind);
  return receipt(data).content;
 }
 const subject=new Map([['confirmation','Terminbestätigung'],['reminder','Erinnerung an Ihren Termin'],['cancel','Stornierungsbestätigung']]).get(kind);
 valid(subject&&/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(data.utc));
 const zone=line(data.timezone);
 const instant=new Intl.DateTimeFormat('de-AT',{dateStyle:'full',timeStyle:'short',timeZone:zone}).format(new Date(data.utc));
 const fields=[subject,line(data.salon),line(data.service),instant+' ('+zone+')','Referenz '+line(data.reference)];
 if(kind==='cancel')fields.push('Der Termin wurde storniert.','Kosten und Erstattung laut Vereinbarung: '+line(data.refund));
 else{
  fields.push(kind==='confirmation'?'Ihr Termin ist bestätigt.':'Wir erinnern Sie an Ihren vereinbarten Termin.');
  if(kind==='confirmation')fields.push('Gesamtpreis inklusive Abgaben: '+line(data.total));
  const link=new URL(line(data.manage));
  valid(link.origin===data.approvedOrigin&&link.protocol==='https:'&&!link.username&&!link.password&&!link.search&&link.pathname==='/'&&/^#manage=[a-f0-9-]{36}$/.test(link.hash));
  fields.push('Termin verwalten: '+link.href);
 }
 fields.push('Rückfragen: '+line(data.contact));
 return Buffer.from(fields.join('\n')+'\n');
}
export async function enqueue(rpc,b,r,k,data,cutoff){
 const bytes=render(k,data);valid(bytes.length<=262144);
 if(cutoff!==undefined){
  valid(typeof cutoff==='string'&&new Date(cutoff).toISOString()===cutoff&&Date.parse(cutoff)>Date.now());
  return rpc('nela_due',{b,r,k,d:'\\x'+bytes.toString('hex'),cutoff});
 }
 return rpc('nela_enqueue',{b,r,k,d:'\\x'+bytes.toString('hex')});
}
// No recipient, address or transport comes from a browser. Only an independently
// authorized, idempotent dispatcher may resolve the tenant/ref internally.
export async function drain(rpc,send,limit=10){
 valid(Number.isInteger(limit)&&limit>0&&limit<=25);
 let count=0;
 while(count<limit){
  const job=await rpc('nela_claim',{});
  if(job===null)break;
  const bytes=Buffer.from(job.body,'base64');
  valid(createHash('sha256').update(bytes).digest('hex')===job.digest);
  let outcome='unknown',evidence=null;
  if(job.deadline!==undefined&&job.deadline!=='infinity'&&!(Date.parse(job.deadline)>Date.now())){
   valid(await rpc('nela_finish',{j:job.id,l:job.lease,outcome:'unknown',evidence:null})===true);
   break;
  }
  try{
   const r=await send({id:job.id,lease:job.lease,content:bytes,...(job.deadline&&job.deadline!=='infinity'?{deadline:job.deadline}:{})});
   if(r?.status==='accepted'&&r.evidence){outcome='accepted';evidence=r.evidence}
   if(r?.status==='definitely-rejected')outcome='rejected';
  }catch{}
  valid(await rpc('nela_finish',{j:job.id,l:job.lease,outcome,evidence})===true);
  count++;
  if(outcome==='unknown')break;
 }
 return count;
}
// Service-side only. Do not accept client supplied mappings or reports.
export async function suppress(inbox,provider,key,lookup,rpc){
 const {compare}=await import('./reconcile.mjs');
 const audit=compare(inbox,provider,key);
 valid(audit.matched===provider.length&&audit.matched>0&&!audit.unverified&&!audit.missing);
 let count=0;
 for(const {ref,kind} of inbox){
  const why=new Map([['spam','complaint'],['unsubscribed','optout'],['hard_bounce','bounce'],['invalid_email','bounce'],['blocked','bounce']]).get(kind);
  if(!why)continue;
  const targets=await lookup(ref);
  valid(Array.isArray(targets)&&targets.length>0);
  for(const {b,r} of targets){
   valid(b&&r&&await rpc('nela_hold',{b,r,why})===true);
   count++;
  }
 }
 return count;
}

// lookup is a private adapter for an authenticated provider statement, never a guest callback.
// An absent result does not prove rejection. Correlate immutable job + content + tenant + attempt.
export async function resolveReview(rpc,job,lookup){
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
 valid(job.status==='review'&&uuid(job.id)&&uuid(job.business)&&uuid(job.attempt)&&/^[a-f0-9]{64}$/.test(job.digest));
 const rows=await lookup(job.id,job.attempt);
 if(!Array.isArray(rows)||rows.length!==1)return false;
 const row=rows[0];
 if(!row||row.id!==job.id||row.digest!==job.digest||row.business!==job.business||
   row.attempt!==job.attempt||!uuid(row.evidence)||!['accepted','definitely-rejected'].includes(row.status))return false;
 return await rpc('nela_review',{b:job.business,j:job.id,attempt_id:job.attempt,
  content_hash:job.digest,proof:row.evidence,ok:row.status==='accepted'})===true;
}
