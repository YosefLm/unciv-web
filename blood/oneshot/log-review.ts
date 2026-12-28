// Original: core/src/com/unciv/utils/Log.kt
export const logSource='core/src/com/unciv/utils/Log.kt'
type Evidence={abi:string,code:string,test:string,before:string,after:string}

// Keep a complete final review. Earlier checks isolate pure logic and host effects
// so a slow or rejected phase can be retried without repeating successful ones.
export function logSections(kt:string,p:Evidence){
 const start=kt.indexOf('    fun shouldLog(')
 const split=kt.indexOf('\n    }',start)+6
 const tail=kt.indexOf('private fun isTagDisabled(')
 const boundary=p.code.indexOf('pub struct BackendState')
 if(start<0||split<=start||tail<=split||boundary<=0)return []
 return [
  {scope:'filter properties, release gate, class tags and anonymous suffix',kt:kt.slice(0,split)+kt.slice(tail),code:p.code.slice(0,boundary)},
  {scope:'backend, log overloads, lazy evaluation, formatting and softRequire',kt:kt.slice(split),code:p.code.slice(boundary)}
 ]
}
export async function reviewLog(kt:string,p:Evidence,ask:(task:string,evidence:string)=>Promise<string>){
 const sections=logSections(kt,p)
 for(const section of sections){
  const task='Review Log section only. Compare '+section.scope+'. Other definitions are reviewed separately. Report the first concrete mismatch as REJECT with a reason, or ACCEPT alone if this section agrees. Keep this check concise.'
  const answer=await ask(task,JSON.stringify({...section,abi:p.abi,test:p.test}))
  if(!answer)throw Error('No review available for '+section.scope)
  if(!/^ACCEPT[.!]?$/i.test(answer.trim()))throw Error('Review: '+answer.slice(0,400))
 }
 return sections.length===2
}
