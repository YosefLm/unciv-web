// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {boundedRequest,nemoBudget} from './turns'
test('allow the initial tools then force final output without mutating the live transcript',()=>{
 const p={messages:[{role:'user'}],tools:['read_input'],tool_choice:'auto',parallel_tool_calls:true,max_tokens:16384}
 expect(boundedRequest(p,'compact').tools).toBeUndefined()
 expect(boundedRequest(p,'diagnostic')).toBe(p)
 const q={...p,messages:[...p.messages,{role:'assistant',tool_calls:[{},{}]},{role:'tool'}]}
 expect(boundedRequest(q,'compact')).toEqual({messages:q.messages,max_tokens:16384})
 expect(q.tools).toEqual(['read_input'])
 expect(boundedRequest(q,'diagnostic').tools).toBeUndefined()
 const two={...q,messages:q.messages.concat(q.messages)}
 expect(boundedRequest(two,'diagnostic').tools).toBeUndefined()
 expect(boundedRequest(two,'baseline').messages).toEqual(two.messages)
})
test('only Nemo receives a positive budget and keeps the full output ceiling',()=>{
 const p={messages:[],max_tokens:16384}
 expect(nemoBudget(p,'nemochonk-mtp',false)).toEqual({...p,thinking_budget:2048})
 expect(nemoBudget(p,'nemochonk-mtp',true).thinking_budget).toBe(1024)
 expect(nemoBudget(p,'another',false)).toBe(p)
 const custom={...p,thinking_budget:4096}
 expect(nemoBudget(custom,'nemochonk-mtp',true)).toBe(custom)
})
