// Original: tests/build.gradle.kts
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {out,read,save,models,digest} from './worker'
import {advise} from './manager'
import {coveragePath,fixed,retryState} from './coverage'
import {contracts,register,dedicatedSuite} from './contracts'
import {validateProposal} from './validate'

const json=(file:string)=>JSON.parse(read(file))
const report=join(out,'proposal-audit.json')
const task='Review the proposed tests against Kotlin. Flag incorrect expectations, missing cases and the most useful next test.'
export function inspect(answer:string){
 let p
 try{p=JSON.parse(answer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}catch{return 'invalid JSON'}
 if(!p||typeof p!=='object'||Array.isArray(p))return 'invalid schema'
 if(p.blocked)return 'blocked by dependency'
 if(!Array.isArray(p.assertions)||!p.assertions.length)return 'missing assertions'
 if(!p.abi||!p.references||!p.assertions.every((a:any)=>typeof a==='string'&&a.trim()))return 'unsupported schema'
 return 'needs independent reference'
}
export async function audit(){
 const plan=json(join(out,'plan.json'))
 register(plan)
 const verified=new Set(json(join(out,'tested',models[0],'verified.json')).map((r:any)=>r.source))
 const rows=[],retries=[]
 for(const {path:source,deps} of plan){
  const dir=coveragePath(source)
  const retryStatus=retryState(dir,source)
  if(retryStatus!=='done'){
   if(retryStatus!=='new')retries.push({source,state:retryStatus})
   continue
  }
  if(source===fixed)continue
  const reviewed=existsSync(join(dir,'manager-review.txt'))
  let state='missing proposal',hash=''
  try{
   const answer=json(join(dir,'proposal.json')).answer
   hash=digest(answer)
   state=inspect(answer)
   if(!read(join(dir,'input.txt')).startsWith('// Original: '+source+'\n'))state='source mismatch'
   else if(verified.has(source))state='candidate passed'
   else if(dedicatedSuite(source))state='original suite required'
   else if(contracts[source]||await validateProposal(source))state='runnable contract'
  }catch(e){state='check error: '+String(e).slice(0,100)}
  const waiting=deps.filter((p:string)=>!verified.has(p)&&!plan.some((j:any)=>j.path===p&&j.status==='standalone translation'))
  const retry=join(dir,'review-retry.json')
  rows.push({source,state,reviewed,hash,waiting,next:existsSync(retry)?json(retry).next:0})
 }
 const counts:Record<string,number>={}
 for(const r of rows)counts[r.state]=(counts[r.state]??0)+1
 save(report,{at:new Date().toISOString(),counts,rows,retries})
 return {counts,rows}
}
export async function reviewNext(){
 const {rows}=await audit()
 const next=rows.find(r=>!r.reviewed&&r.hash&&r.state!=='source mismatch'&&r.next<=Date.now())
 if(!next)return
 const dir=coveragePath(next.source)
 const path=join(dir,'proposal.json')
 const review=await advise(next.source,task,json(path).answer)
 if(review&&digest(json(path).answer)===next.hash)save(join(dir,'manager-review.txt'),review)
 else save(join(dir,'review-retry.json'),{next:Date.now()+1800000})
 await audit()
}
if(import.meta.main){
 const {counts,rows}=await audit()
 console.log(counts,rows.length,'assessed',rows.filter(r=>!r.reviewed).length,'awaiting manager review')
 if(process.argv.includes('--retry'))await reviewNext()
}
