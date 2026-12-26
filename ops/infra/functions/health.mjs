import {health} from '../scheduler.mjs';
export const config={schedule:'*/5 * * * *'};
export default async function(){return health(process.env)}
