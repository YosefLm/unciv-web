// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {boundedRequest} from './turns'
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
