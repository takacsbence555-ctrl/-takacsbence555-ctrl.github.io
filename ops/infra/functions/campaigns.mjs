import {runtime} from '../deployment.mjs';
import {recurring} from '../scheduler.mjs';
export const config={schedule:'4,19,34,49 * * * *'};
export default async function(_req,ctx){return recurring('campaigns',runtime(ctx,process.env))}
