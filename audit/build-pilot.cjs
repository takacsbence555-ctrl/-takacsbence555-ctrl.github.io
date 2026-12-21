// Static, manual-communications pilot. No API routes, secrets, or upload step.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const output=path.resolve(process.argv[2]||'pilot-dist');
fs.mkdirSync(output,{recursive:false});
for(const f of ['index.html','app.js','style.css','product-core.js','multi-industry-preview.js'])
 fs.copyFileSync(path.join(root,f),path.join(output,f),fs.constants.COPYFILE_EXCL);
const rule=require('../vercel.json').headers.find(r=>r.source==='/(.*)');
if(!rule.headers.some(h=>h.key==='Content-Security-Policy'))throw Error('Missing CSP');
fs.writeFileSync(path.join(output,'_headers'),'/*\n'+rule.headers.map(h=>'  '+h.key+': '+h.value).join('\n')+'\n  Cache-Control: no-store\n',{flag:'wx'});
