import {runtime} from '../deployment.mjs';
import {dispatch} from '../scheduler.mjs';
export const config={schedule:'*/15 * * * *'};
export default async function(_request,context){return dispatch(runtime(context,process.env))}
