import {runtime} from '../deployment.mjs';
import {webhook} from '../scheduler.mjs';
export const config={path:'/api/resend-webhook'};
export default async function(request,context){return webhook(request,runtime(context,process.env,request))}
