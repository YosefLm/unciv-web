// Original: core/src/com/unciv/utils/LongPriorityQueue.kt
// Dedicated fixtures exercise a subset of the queue API. Require all public
// operations as well as those fixtures before publishing a new translation.
export function queueSurface(kt:string,code:string){
 const methods=new Set(Array.from(kt.matchAll(/^    (?:(?:operator|override|public) )*fun (\w+)\(/gm),m=>m[1]))
 const normalize=(s:string)=>s.replaceAll('_','').toLowerCase()
 const impl=new Set(Array.from(code.matchAll(/^pub fn LongPriorityQueue\.(\w+)\(/gm),m=>normalize(m[1])))
 const missing=[...methods].filter(name=>!impl.has(name==='clone'?'duplicate':normalize(name)))
 if(!methods.size||missing.length)throw Error('Incomplete LongPriorityQueue public API. Implement all missing methods as pub fn LongPriorityQueue.method_name including '+missing.map(n=>n==='clone'?'duplicate (Kotlin clone is reserved in Blood)':n).join(', '))
}
