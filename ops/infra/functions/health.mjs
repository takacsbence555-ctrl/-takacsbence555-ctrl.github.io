import {runtime} from '../deployment.mjs';
import {health} from '../scheduler.mjs';
export const config={schedule:'*/5 * * * *'};
export default async function(_request,context){return health(runtime(context,process.env))}
