// Original: web/BUILDING.md
import {existsSync,appendFileSync} from 'node:fs'
import {join} from 'node:path'
import {read,save,out,root,models,digest} from './worker'

export const interval=300_000
export const modes=['baseline','compact','diagnostic'] as const
export type Mode=typeof modes[number]
type Window={end:number,ms:number,mode:Mode,files:string[],candidates:string[]}
type State={at:number,mode:Mode,seen:string[],ledger:string[],history:Window[]}
const path=join(out,'pace.json')
export function policy():Mode{
 if(!existsSync(path))return 'baseline'
 const mode=JSON.parse(read(path)).mode
 return modes.includes(mode)?mode:'baseline'
}
export function advance(prev:State|undefined,now:number,files:string[],ledger:string[]):State{
 if(!prev)return {at:now,mode:'baseline',seen:files,ledger,history:[]}
 if(now-prev.at<interval)return prev
 const unique=(xs:string[],old:string[])=>[...new Set(xs)].filter(x=>!old.includes(x))
 const w={end:now,ms:now-prev.at,mode:prev.mode,files:unique(files,prev.seen),candidates:unique(ledger,prev.ledger)}
 const history=[...prev.history,w].slice(-36)
 // Retain successful settings. On a miss explore a different setting.
 // Rank by production throughput, using candidate throughput only as a tie break.
 const stats=modes.map(mode=>{
  const runs=history.filter(x=>x.mode===mode)
  const ms=runs.reduce((n,x)=>n+x.ms,0)||1
  return {mode,n:runs.length,rate:runs.reduce((n,x)=>n+x.files.length,0)/ms,
    trials:runs.reduce((n,x)=>n+x.candidates.length,0)/ms}
 })
 const choices=stats.filter(x=>x.mode!==prev.mode)
 const best=choices.find(x=>!x.n)??choices.sort((a,b)=>b.rate-a.rate||b.trials-a.trials||a.n-b.n)[0]
 const mode=w.files.length*interval>=w.ms?prev.mode:best.mode
 return {at:now,mode,history,seen:[...new Set([...prev.seen,...files])],ledger:[...new Set([...prev.ledger,...ledger])]}
}
export function measure(now=Date.now()){
 const prev:State|undefined=existsSync(path)?JSON.parse(read(path)):undefined
 if(prev&&now-prev.at<interval)return
 const index=join(root,'web/build/blood/source-index.csv')
 const rows=read(index).trim().split(/\r?\n/).slice(1)
 if(rows.length!==850)throw Error('Incomplete source inventory')
 const files=rows.filter(line=>line.includes(',standalone translation,')).map(line=>line.split(',')[0])
 const ledger=JSON.parse(read(join(out,'tested',models[0],'verified.json')))
 const accepted=ledger.filter((r:any)=>r.status==='contract-pass'&&r.test?.trim()&&Array.isArray(r.methods)&&
  existsSync(join(r.dir,'pkg/candidate.blood'))&&digest(read(join(r.dir,'pkg/candidate.blood')))===r.sha256)
 const state=advance(prev,now,files,accepted.map((r:any)=>r.source))
 save(path,state)
 const w=state.history.at(-1)
 if(w)appendFileSync(join(out,'pace.jsonl'),JSON.stringify({...w,next:state.mode})+'\n')
}
export function guidance(mode:Mode){
 if(mode==='compact')return 'Use the smallest complete implementation. Avoid redundant helpers and prose. Preserve every public operation and every failure path.'
 if(mode==='diagnostic')return 'Check compiler diagnostics and original tests first. Reuse working sections unchanged. Verify the repaired implementation with the available Blood tools before returning.'
 return ''
}
