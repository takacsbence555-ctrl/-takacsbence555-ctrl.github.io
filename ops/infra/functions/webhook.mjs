import {webhook} from '../scheduler.mjs';
export const config={path:'/api/resend-webhook'};
export default async function(request){return webhook(request,process.env)}
