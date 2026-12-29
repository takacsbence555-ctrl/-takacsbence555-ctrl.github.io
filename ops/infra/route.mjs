// Run on a new private static package only. Require a reviewed ops origin.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const [dir,ops]=process.argv.slice(2);
if(!/^https:\/\/[a-z0-9-]+(?:\.netlify\.app|\.[a-z0-9-]+\.workers\.dev)$/.test(ops))throw Error('Invalid origin');
const app=resolve(dir,'app.js'),header=resolve(dir,'_headers');
let js=readFileSync(app,'utf8'),headers=readFileSync(header,'utf8');
const anchor=/const res=await fetch\(SUPABASE_URL\+"\/rest\/v1\/rpc\/"\+fn,\{method:"POST",headers:\{"apikey":SUPABASE_KEY,.*?JSON\.stringify\(params\)\}\);/g;
if(js.match(anchor)?.length!==1||!headers.includes("connect-src 'self' "))throw Error('Client drift');
js=js.replace(anchor,'const res=await fetch("'+ops+'/api/guest",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fn,params:params??{}}),credentials:"omit",redirect:"error"});');
writeFileSync(app,js);
writeFileSync(header,headers.replace("connect-src 'self' ","connect-src 'self' "+ops+" "));
