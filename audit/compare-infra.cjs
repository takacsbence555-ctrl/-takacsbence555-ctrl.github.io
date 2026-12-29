'use strict';
// Read only. Pass a separate checked-out infrastructure root. Never execute its code.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function compare(product,infra){
 const read=(root,name)=>fs.readFileSync(path.join(root,name),'utf8');
 function manifest(root,name){
  const seen=new Set();
  return read(root,name).trim().split(/\r?\n/).map(line=>{
   const match=/^([a-f0-9]{64})  ((?:product|audit)\/[a-z0-9-]+\.pending\.sql)$/.exec(line);
   if(!match||seen.has(match[2]))throw Error('invalid manifest '+name);
   seen.add(match[2]);
   return line;
  });
 }
 const base=manifest(product,'product/base.sha256'),extensions=manifest(product,'product/extensions.sha256');
 const pinned=manifest(infra,'ops/infra/commerce.sha256');
 const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
 if(!same([...base].sort(),manifest(infra,'ops/infra/migrations.sha256').sort()))throw Error('base drift');
 if(!same(pinned,extensions.slice(0,pinned.length)))throw Error('extension drift');
 if(!same([...base,...pinned],manifest(infra,'ops/infra/release.sha256')))throw Error('release order drift');
 for(const line of [...base,...extensions]){
  const [digest,file]=line.split('  ');
  if(crypto.createHash('sha256').update(fs.readFileSync(path.join(product,file))).digest('hex')!==digest)throw Error('checksum '+file);
 }
 const signatures=source=>{
  const list=[...source.matchAll(/'(public\.[^']+)'::regprocedure/g)].map(m=>m[1]);
  if(!list.length||new Set(list).size!==list.length)throw Error('invalid ACL list');
  return list;
 };
 const expected=signatures(read(product,'audit/isolated/guest-access.sql'));
 const actual=signatures(read(infra,'ops/infra/guest_acl.sql'));
 return {append:extensions.slice(pinned.length),missing:expected.filter(x=>!actual.includes(x)),unexpected:actual.filter(x=>!expected.includes(x))};
}
module.exports=compare;
if(require.main===module){
 const diff=compare(path.join(__dirname,'..'),process.argv[2]);
 console.log(JSON.stringify(diff,null,2));
 if(Object.values(diff).some(a=>a.length))process.exitCode=1;
}
