'use strict';
// Private, offline store on a trusted local filesystem. One winner per revision.
const {close,intact}=require('./close.cjs');
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
function append(directory,input){
 if(!/^20\d\d-(0[1-9]|1[012])$/.test(input.month))throw Error('month');
 const info=fs.lstatSync(directory);
 if(!info.isDirectory()||(info.mode&0o077)!==0)throw Error('private directory required');
 const file=n=>path.join(directory,input.month+'-'+n+'.json');
 let previous=null,n=1;
 while(fs.existsSync(file(n))){
  const entry=JSON.parse(fs.readFileSync(file(n),'utf8'));
  if(!intact(entry)||entry.parent!==(previous?.hash??null)||entry.month!==input.month||entry.revision!==n)throw Error('broken chain');
  previous=entry;n++;
 }
 const result=close({...input,previous});
 if(result.status!=='closed')return result;
 const tmp=path.join(directory,randomUUID()+'.tmp');
 const fd=fs.openSync(tmp,'wx',0o600);
 try{
  fs.writeFileSync(fd,JSON.stringify(result));fs.fsyncSync(fd);
  fs.linkSync(tmp,file(n));
  const folder=fs.openSync(directory,'r');
  try{fs.fsyncSync(folder)}finally{fs.closeSync(folder)}
 }finally{fs.closeSync(fd);fs.unlinkSync(tmp)}
 return result;
}
module.exports={append};
