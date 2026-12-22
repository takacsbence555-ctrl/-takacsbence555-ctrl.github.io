'use strict';
// Supply only approved public URLs. No credentials. No deploy command.
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
function publicURL(value){
 const u=new URL(value);
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||
 !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)||/(^|\.)(example|invalid|test|localhost|local|example\.com)$/.test(u.hostname)||u.href!==value)throw Error('Approved canonical HTTPS URL required');
 return u.href;
}
function stage(dir,settings){
 const links=['IMPRINT','PRIVACY','TERMS','SUPPORT'].map((k,i)=>'<a style="color:inherit;text-decoration:underline" rel="noopener noreferrer" target="_blank" href="'+publicURL(settings['PILOT_'+k]).replaceAll('&','&amp;')+'">'+['Impressum','Datenschutz / Privacy','Bedingungen / Terms','Support'][i]+'</a>');
 const out=path.resolve(dir);
 execFileSync(process.execPath,[path.join(__dirname,'build-pilot.cjs'),out]);
 const file=path.join(out,'index.html');
 const nav='<nav class="pilot-notices" aria-label="Pilot information" style="padding:12px 0;font-size:14px;line-height:2">'+links.join(' · ')+'</nav>';
 const html=fs.readFileSync(file,'utf8')
  .replace(/<p class="sales-note">[^<]*<\/p>/,()=>nav)
  .replace('<label>Email<input id="ownerEmail"',match=>nav+match);
 if(html.split('class="pilot-notices"').length!==3)throw Error('Missing notice placement');
 if(!html.includes('</body>')||!html.includes('data-invite-only'))throw Error('Unexpected markup');
 fs.writeFileSync(file,html.replace('</body>',()=>'<footer style="padding:1rem 1rem 7rem;text-align:center;background:#171717;color:white">'+links.join(' · ')+'</footer></body>'));
 fs.appendFileSync(path.join(out,'_headers'),'  X-Robots-Tag: noindex, nofollow, noarchive\n');
}
module.exports={stage,publicURL};
if(require.main===module)stage('pilot-dist',process.env);
