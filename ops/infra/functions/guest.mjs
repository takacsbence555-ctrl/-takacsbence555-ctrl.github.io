import {guest} from '../gateway.mjs';
import {runtime} from '../deployment.mjs';
export const config={path:'/api/guest'};
export default (req,ctx)=>guest(req,runtime(ctx,process.env,req),ctx?.ip);
