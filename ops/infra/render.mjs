import {dashboard,receipt} from './reports.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
try{
 const [mode,out]=process.argv.slice(2);
 if(!['dashboard','receipt'].includes(mode)||!out)throw Error();
 const record=JSON.parse(readFileSync(0,'utf8'));
 const result=mode==='dashboard'?{content:dashboard(record)}:receipt(record);
 writeFileSync(out,result.content,{flag:'wx',mode:0o600});
 if(result.sha256)console.log(result.sha256);
}catch{console.error('Output refused. Check mode, input and new private destination.');process.exitCode=1}
