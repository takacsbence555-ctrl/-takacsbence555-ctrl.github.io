import {status} from '../gateway.mjs';
import {runtime} from '../deployment.mjs';
export const config={path:'/api/ops-status'};
export default (req,ctx)=>status(req,runtime(ctx,process.env,req));
