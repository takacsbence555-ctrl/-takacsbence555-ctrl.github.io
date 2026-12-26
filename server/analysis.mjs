// No identity, client text or free-form tool calls cross this boundary.
const actions={
 capacity:['Inspect open chairs','Compare next week’s shifts'],
 inventory:['Review reorder thresholds','Prepare a purchase draft'],
 rebook:['Verify current consent','Prepare a due campaign'],
 revenue:['Check service mix','Compare completed visit values']
};
export const allowed=topic=>Object.hasOwn(actions,topic);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export async function analyse(topic,memory,generate){
 if(!allowed(topic))throw Error('topic');
 const values=memory.filter(x=>x.topic===topic).slice(0,2).map(x=>x.facts[topic]);
 if(!safe(values[0])||!values.every(safe))throw Error('missing');
 const [value,previous]=values,delta=previous===undefined?null:value-previous;
 const answer={topic,value,delta,requiresApproval:true,source:'rules',suggestion:actions[topic][0]};
 if(!generate)return answer;
 try{
  const result=await generate({topic,value,delta,options:actions[topic]});
  if(![0,1].includes(result.choice)||typeof result.analysis!=='string'||result.analysis.length>360||
     !/^[\p{L} ,.'’!?-]{10,360}$/u.test(result.analysis)||Object.keys(result).length!==2)throw Error('invalid');
  return {...answer,source:'model',analysis:result.analysis,suggestion:actions[topic][result.choice]};
 }catch{return answer;}
}
export const localAnalysis=request=>async input=>{
 const r=await request('http://127.0.0.1:11434/api/generate',{method:'POST',redirect:'error',signal:AbortSignal.timeout(5500),
 headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'qwen2.5:1.5b',stream:false,format:'json',options:{temperature:0,num_predict:150},
 prompt:'Give a cautious English analysis of one salon indicator. Delta is since the last inquiry, not a calendar period. Do not infer causes, disclose names, use numbers in prose or claim actions. Return JSON with keys analysis (one sentence of letters and punctuation only) and choice (option index 0 or 1). '+JSON.stringify(input)})});
 if(!r.ok)throw Error('offline');
 const data=await r.json();
 if(!data.done||typeof data.response!=='string'||data.response.length>650)throw Error('invalid');
 return JSON.parse(data.response);
};
