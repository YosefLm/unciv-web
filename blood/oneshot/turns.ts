// Original: web/BUILDING.md
// Pi sends the accumulated OpenAI transcript on every turn. Counting actual
// tool rounds is stable across HTTP retries and independent of streaming.
export function boundedRequest(payload:any,mode:string){
 if(!payload||!Array.isArray(payload.messages))return payload
 const rounds=payload.messages.filter((m:any)=>m.role==='assistant'&&m.tool_calls?.length).length
 const limit=mode==='compact'?0:1
 if(rounds<limit)return payload
 const updated={...payload}
 delete updated.tools
 delete updated.tool_choice
 delete updated.parallel_tool_calls
 return updated
}
