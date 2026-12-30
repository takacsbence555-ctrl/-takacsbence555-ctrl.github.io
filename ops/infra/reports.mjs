// Local-only views. Never publish reports with the sites.
import {createHash} from 'node:crypto';
const tasks={offers:15,campaigns:30,renewals:80,retention:80};
const labels={offers:'Várólista',campaigns:'Kampány',renewals:'Tagság',retention:'Törlés'};
function check(ok){if(!ok)throw Error('Invalid report')}
const age=(t,now)=>(now-Date.parse(t))/60000;
export function dashboard(s,now=Date.now()){
 const fresh=age(s.snapshot,now);
 check(fresh>=0&&fresh<=10&&s.lanes?.length===4);
 const cards=Object.keys(tasks).map(k=>{
  const lane=s.lanes.find(x=>x.task===k);
  check(lane&&Number.isSafeInteger(lane.failures)&&lane.failures>=0);
  const a=age(lane.succeeded,now);
  const ok=lane.failures===0&&a>=0&&a<=tasks[k];
  return '<article class="'+(ok?'good':'bad')+'">'+labels[k]+'<strong>'+
   (ok?'Rendben':lane.failures>=5?'Karantén':'Ellenőrizendő')+'</strong>Hibák · '+lane.failures+'</article>';
 });
 const docs=s.documents_action!==undefined;
 if(docs)check([s.documents_action,s.documents_ready].every(n=>Number.isSafeInteger(n)&&n>=0));
 const counts=[s.dead_email,s.brevo_pending,s.reviews];
 check(counts.every(n=>Number.isSafeInteger(n)&&n>=0));
 const good=docs&&s.gateway_locked===true&&!s.documents_action&&s.health?.isolation===true&&s.health.stale===false&&s.health.unacknowledged===false&&
 s.brevo_overdue===false&&!s.dead_email&&!cards.some(c=>c.includes('class="bad"'));
 return '<!doctype html><html lang="hu"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
 '<title>NELA · Üzemeltetés</title><style>body{font:17px system-ui;margin:6%;color:#16302c;background:#f6f5ee}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}article{padding:22px;border-radius:16px;background:white}strong{display:block;font-size:24px;margin:12px 0}.good{color:#00634c}.bad{color:#9e291c}</style>'+
 '<h1>NELA · Üzemeltetés</h1>Pillanatkép · '+new Date(s.snapshot).toISOString()+
 '<h2 class="'+(good?'good':'bad')+'">'+(good?'Belső ellenőrzés rendben':'Beavatkozás szükséges')+'</h2><main>'+cards.join('')+
 '</main><p>Vendégkapu · '+(s.gateway_locked===true?'közvetlen hozzáférés lezárva':'P0 · lezárás nem igazolt')+'</p>'+(docs?'<p>Dokumentumok · várakozik '+s.documents_ready+' · intézkedés '+s.documents_action:'<p>Dokumentumállapot ismeretlen')+'<p>Kimerített e-mail feladatok · '+s.dead_email+'<p>Brevo-egyeztetések · '+s.brevo_pending+
 '<p>Tagsági ellenőrzések · '+s.reviews+'<p>Az archívum és a külső elérhetőség külön ellenőrzendő. Ez a nézet nem frissül automatikusan.</html>';
}
export function receipt(record){
 const fields=record.type==='withdrawal'?
 [['declaration','Erklärung'],['consumer','Erklärende Person']]:
 record.type==='contract'?[['service','Leistung'],['appointment','Termin und Zeitzone'],['total','Gesamtpreis inkl. Abgaben'],
 ['payment','Zahlungsbedingungen'],['terms','Vertragsbedingungen'],['notice','Rücktrittsbelehrung'],['form','Musterformular']]:null;
 check(fields&&typeof record.utc==='string'&&new Date(record.utc).toISOString()===record.utc);
 const rows=[['provider','Anbieter und Anschrift'],['contact','Kontakt'],['reference','Vertragsreferenz'],['utc','Zeitpunkt UTC'],...fields];
 const out=[record.type==='withdrawal'?'Eingangsbestätigung Ihrer Rücktrittserklärung':'Vertragsbestätigung'];
 for(const [k,label] of rows){
  const v=record[k];
  check(typeof v==='string'&&v.trim()&&v.length<=64000&&!/[\x00-\x09\x0b-\x1f\x7f]/.test(v));
  out.push(label+'\n'+v);
 }
 const content=Buffer.from(out.join('\n\n')+'\n','utf8');
 return {content,sha256:createHash('sha256').update(content).digest('hex'),mime:'text/plain; charset=utf-8'};
}
