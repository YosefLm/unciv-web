// Original: web/BUILDING.md
import {existsSync,appendFileSync} from 'node:fs'
import {join} from 'node:path'
import {verifiedReceipt} from './integrate'
import {read,save,out,models,translator} from './worker'

export const interval=300_000
export const modes=['compact','diagnostic','baseline'] as const
export type Mode=typeof modes[number]
type Window={end:number,mode:Mode,files:string[]}
type Meter={mode:Mode,history:Window[]}
type State={at:number,seen:string[],slots:Meter[]}
const path=join(out,'worker-pace.json')
export function policy(slot=Number(process.env.BLOOD_NATIVE)):Mode{
 if(!existsSync(path))return 'compact'
 const mode=JSON.parse(read(path)).slots[slot]?.mode
 return modes.includes(mode)?mode:'compact'
}
export function advance(prev:State|undefined,now:number,ledger:any[]):State{
 if(!prev)return {at:now,seen:ledger.map(r=>r.source),slots:[0,1].map(()=>({mode:'compact',history:[]}))}
 const seen=new Set(prev.seen)
 let at=prev.at,slots=prev.slots
 // Wall-clock intervals never borrow a pass from the next period or another worker.
 while(at+interval<=now){
  const end=at+interval
  slots=slots.map(({mode,history},slot)=>{
   const files:string[]=[]
   for(const r of ledger){
    if(r.slot!==slot||r.generatedSlot!==slot||r.model!==translator||r.generatedModel!==translator||
       !Number.isFinite(r.generatedAt)||!Number.isFinite(r.acceptedAt)||r.generatedAt>r.acceptedAt||
       r.acceptedAt<=at||r.acceptedAt>end||seen.has(r.source))continue
    files.push(r.source);seen.add(r.source)
   }
   const runs=[...history,{end,mode,files}].slice(-36)
   // Explore less-tested alternatives and prefer those with the best hit rate.
   const score=(m:Mode)=>{
    const samples=runs.filter(w=>w.mode===m)
    return (1+samples.filter(w=>w.files.length).length)/(1+samples.length)
   }
   const next=files.length?mode:modes.filter(m=>m!==mode).sort((a,b)=>score(b)-score(a))[0]
   return {mode:next,history:runs}
  })
  at=end
 }
 return {at,slots,seen:[...seen]}
}
export function measure(now=Date.now()){
 const prev:State|undefined=existsSync(path)?JSON.parse(read(path)):undefined
 if(prev&&now-prev.at<interval)return
 const rows=JSON.parse(read(join(out,'tested',models[0],'verified.json')))
 const valid=rows.filter((r:any)=>!prev||r.acceptedAt&&verifiedReceipt(r))
 const state=advance(prev,now,valid)
 save(path,state)
 if(prev)appendFileSync(join(out,'worker-pace.jsonl'),JSON.stringify(state.slots.map((m,slot)=>({slot,...m.history.at(-1),next:m.mode})))+'\n')
}
export function guidance(mode:Mode){
 if(mode==='compact')return 'Use the smallest complete implementation. Avoid redundant helpers and prose. Preserve every public operation and every failure path.'
 if(mode==='diagnostic')return 'Check compiler diagnostics and original tests first. Reuse working sections unchanged. Fix the first root cause and return the entire requested answer.'
 return ''
}
