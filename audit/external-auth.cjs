'use strict';
// Offline acceptance record. Never submit addresses, tokens, credentials or message content.
const {publicURL}=require('./netlify-stage.cjs');
const providers={resend:['smtp.resend.com',465,'SMTPS'],brevo:['smtp-relay.brevo.com',587,'STARTTLS']};
const checks=['senderVerified','dpaReviewed','trackingOff','signupDisabled','inviteConsumed','delivery','dkimAligned','unknownDenied','correctTenant','replayDenied','expiredDenied','sessionCleared','iosSafari','redirectRestricted','noSecretsLogged'];
function assess(data){
 const {provider,origin,callback,port,host,tls}=data;
 const allowed=['provider','origin','callback','port','host','tls',...checks];
 if(Object.keys(data).some(k=>!allowed.includes(k))||!Object.hasOwn(providers,provider))throw Error('Use approved fields only');
 if(publicURL(origin)!==origin||new URL(origin).pathname!=='/'||callback!==origin+'?view=hq')throw Error('Exact callback required');
 if([host,port,tls].some((v,i)=>v!==providers[provider][i]))throw Error('Check SMTP profile');
 return checks.filter(k=>data[k]!==true);
}
module.exports={assess,checks};
if(require.main===module){
 try{
 const missing=assess(JSON.parse(require('node:fs').readFileSync(0,'utf8')));
 console.log(JSON.stringify({missing}));process.exitCode=missing.length?1:0;
 }catch{console.error('Invalid acceptance record');process.exitCode=2;}
}
