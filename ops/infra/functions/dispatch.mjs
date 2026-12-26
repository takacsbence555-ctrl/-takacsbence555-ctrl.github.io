import {dispatch} from '../scheduler.mjs';
export const config={schedule:'*/15 * * * *'};
export default async function(){return dispatch(process.env)}
