// Original: web/BUILDING.md
// Pi sends the accumulated OpenAI transcript on every turn. Counting actual
// tool rounds is stable across HTTP retries and independent of streaming.
export const toolRounds=(mode:string)=>mode==='compact'?0:1
export function boundedRequest(payload:any,mode:string){
 if(!payload||!Array.isArray(payload.messages))return payload
 const rounds=payload.messages.filter((m:any)=>m.role==='assistant'&&m.tool_calls?.length).length
 const limit=toolRounds(mode)
 if(rounds<limit)return payload
 const updated={...payload}
 delete updated.tools
 delete updated.tool_choice
 delete updated.parallel_tool_calls
 return updated
}

// Local oMLX accepts a separate positive reasoning allowance. Keep the
// completion ceiling and model defaults intact. Verify usage after each run.
export function nemoBudget(payload:any,model:string,incremental:boolean){
 if(model!=='nemochonk-mtp'||!Array.isArray(payload?.messages)||payload.thinking_budget!=null)return payload
 return {...payload,thinking_budget:incremental?1024:2048}
}
