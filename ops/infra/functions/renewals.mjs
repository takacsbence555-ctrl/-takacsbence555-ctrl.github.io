import {runtime} from '../deployment.mjs';
import {recurring} from '../scheduler.mjs';
export const config={schedule:'41 * * * *'};
export default async function(_req,ctx){return recurring('renewals',runtime(ctx,process.env))}
