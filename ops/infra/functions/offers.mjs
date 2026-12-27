import {runtime} from '../deployment.mjs';
import {recurring} from '../scheduler.mjs';
export const config={schedule:'2-59/5 * * * *'};
export default async function(_req,ctx){return recurring('offers',runtime(ctx,process.env))}
