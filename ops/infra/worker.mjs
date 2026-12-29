// Separate ops Worker, nodejs_compat required. Static frontend lives in Pages.
import {guest,status} from './gateway.mjs';
export default {async fetch(req,e){
 const u=new URL(req.url);
 if(!e.OPS_ORIGIN||e.OPS_ORIGIN!==u.origin||u.protocol!=='https:'||e.OPS_ORIGIN===e.APP_ORIGIN)return new Response(null,{status:503});
 if(u.pathname==='/api/guest'&&req.cf&&!req.headers.has('cf-worker'))return guest(req,e,req.headers.get('cf-connecting-ip'));
 if(u.pathname==='/api/ops-status')return status(req,e);
 return new Response(null,{status:404});
}};
