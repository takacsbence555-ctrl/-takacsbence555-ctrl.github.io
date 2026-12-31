// Static, manual-communications pilot. No API routes, secrets, or upload step.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const output=path.resolve(process.argv[2]||'pilot-dist');
fs.mkdirSync(output,{recursive:false});
for(const f of ['index.html','app.js','style.css','product-core.js','multi-industry-preview.js'])
 fs.copyFileSync(path.join(root,f),path.join(output,f),fs.constants.COPYFILE_EXCL);
const index=path.join(output,'index.html');
const html=fs.readFileSync(index,'utf8')
 .replace('<html lang="en">','<html lang="en" data-invite-only>')
 .replace(/<div class="owner-trial-signup">.*?<\/div>/,'')
 .replace('Start 14-day free trial','Invited owner sign-in')
 .replace('NELAVUDARI PRO · 14-DAY FREE TRIAL','NELAVUDARI · INVITATION ONLY')
 .replace(/Proposed plans: Essential.*?Existing owners/,'Closed pilot. Billing is disabled. Invited owners');
if(!html.includes('data-invite-only')||html.includes('ownerTrialBtn')||html.includes('Start 14-day free trial'))throw Error('Pilot entry guard failed');
fs.writeFileSync(index,html);
const rule=require('../vercel.json').headers.find(r=>r.source==='/(.*)');
if(!rule.headers.some(h=>h.key==='Content-Security-Policy'))throw Error('Missing CSP');
fs.writeFileSync(path.join(output,'_headers'),'/*\n'+rule.headers.map(h=>'  '+h.key+': '+h.value).join('\n')+'\n  Cache-Control: no-store\n',{flag:'wx'});
