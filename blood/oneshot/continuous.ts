// Original: web/BUILDING.md
import {join,basename} from 'node:path'
import {readdirSync,existsSync,mkdirSync,rmSync,appendFileSync} from 'node:fs'
import {translator,models,root,out,log,read,save,translate,digest,check} from './worker'
import {codeJob} from './code-job'
import {originalPorts} from './original-suites'
import {ports,contracts,originals,register,multiSource,dedicatedSuite} from './contracts'
import {advise} from './manager'
import {fixed} from './coverage'
import {integrate} from './integrate'
import {queueSurface} from './surface'
import {policy,guidance} from './pace'
import {verifyBatch} from './gate'
type Job={path:string,group:number,status:string,deps:string[],external:string[],bytes:number}
const json=(file:string)=>JSON.parse(read(file))
export function choose(scores:any[][]){
 if(scores.length!==2||scores.some(a=>a.length!==10||new Set(a.map(r=>r.source)).size!==10||a.some(r=>r.status==='infrastructure-error'))||
 scores[0].some((r,i)=>r.source!==scores[1][i].source))throw Error('Incomplete or mismatched comparison')
 const counts=scores.map(a=>a.filter(r=>r.status==='contract-pass').length)
 if(counts[0]===counts[1])throw Error('Benchmark tied')
 return {model:models[Number(counts[1]>counts[0])],counts}
}
// Platform work still needs every dependency and the same VM/review checks.
export function codingQueue(jobs:Job[],index:Record<string,string[]>){
 const source=/^(?:core|android|desktop|server|web)\/src\/.+\.kt$/
 return jobs.filter(j=>source.test(j.path)&&j.bytes>0&&j.bytes<=18000&&!contracts[j.path]&&!dedicatedSuite(j.path,index))
  .sort((a,b)=>a.group-b.group||Number(b.path.startsWith('web/src/'))-Number(a.path.startsWith('web/src/'))||a.bytes-b.bytes)
}
export function order(plan:Job[]){
 const groups=new Map(plan.map(x=>[x.path,x.group]))
 if(groups.size!==plan.length||plan.some(x=>x.deps.some(d=>!groups.has(d)||groups.get(d)!>x.group)))throw Error('Invalid dependency order')
 return plan.filter(x=>x.status!=='standalone translation').sort((a,b)=>a.group-b.group)
}
function claim(dir:string){
 try{mkdirSync(dir)}catch(e:any){if(e.code==='EEXIST')return false;throw e}
 save(join(dir,'pid'),String(process.pid))
 return true
}
const report=(line:string)=>appendFileSync(join(root,'progress.md'),'\n'+new Date().toISOString()+' ֲ· '+line+'\n')
// Only acknowledge a restart for this process between completed jobs.
export function consumeReload(base:string,slot:number,pid:number){
 const request=join(base,'slot-'+slot+'.reload')
 if(!existsSync(request)||read(request).trim()!==String(pid))return false
 rmSync(request)
 return true
}
export function batchAction(end:number,active:number,verified:boolean){
 if(end>0&&end%50===0&&!verified)return 'verify'
 return end+active<(Math.floor(end/50)+1)*50?'assign':'wait'
}
// Limit the rate of rapid failures without adding two idle minutes to a long inference.
export function retryWait(count:number,elapsedMs:number,error:string){
 const spacing=Math.min(120000,3000*2**Math.min(count,6))
 if(/429|rate.?limit|retry.after|ECONN|unavailable|overload/i.test(error))return spacing
 return Math.max(0,spacing-Math.max(0,elapsedMs))
}
async function run(slot:number){
 const model=translator
 const plan:Job[]=json(join(out,'plan.json'))
 if(plan.length!==850)throw Error('Incomplete plan')
 const jobs=order(plan), byPath=new Map(plan.map(x=>[x.path,x]))
 register(plan)
 const base=join(out,'tested',models[0])
 const index=json(join(out,'test-inputs.json'))
 const adapters=new Set([...originalPorts.map(p=>p.source),multiSource,fixed])
 for(const port of originalPorts)contracts[port.source]=[port.abi,port.test]
 const eligible=jobs.filter(x=>x.bytes>0&&!x.path.startsWith('tests/')&&
   (!dedicatedSuite(x.path,index)||adapters.has(x.path)&&!!contracts[x.path]))
 const deferred=jobs.filter(x=>!eligible.includes(x)).map(x=>x.path)
 const passed=(file:string)=>existsSync(file)&&json(file).status==='contract-pass'
 const previous=join(out,'continuous',digest(JSON.stringify([model,plan])).slice(0,12))
 mkdirSync(base,{recursive:true})
 const state=(s:string)=>join(base,digest(s).slice(0,20)+'.json')
 const refresh=()=>save(join(base,'needs-coverage.json'),deferred.filter(s=>!eligible.some(j=>j.path===s)&&!passed(state(s))))
 refresh()

 log('Worker',slot,model,'queue',jobs.length,base)
 const ready=(x:Job)=>x.deps.every(d=>byPath.get(d)!.status==='standalone translation'||passed(state(d)))
 function context(x:Job){
  const lines=x.deps.map(d=>{
   const row=existsSync(state(d))?json(state(d)):null
   const api=row?.sha256?read(join(row.dir,'pkg/candidate.blood')).match(/^\s*pub\s+[^{};\n]+/gm):null
   const sig=api??read(join(out,'source',d)).match(/^(?:public |internal |sealed |data |enum |abstract |open )*(?:class|interface|object|fun|typealias)\s+[^{}=\n]+/gm)
   return basename(d)+' '+(api?'draft':'Kotlin')+' '+(sig??[]).join(' ').slice(0,220)
  })
  if(x.external.length)lines.push('External APIs: '+x.external.join(', '))
  return lines.length?'Provisional dependencies. Do not invent missing implementations.\n'+lines.join('\n').slice(0,2900):''
 }
 async function attempt(x:Job){
  const source=x.path
  const [abi,test]=contracts[source]
  if(!test.trim())throw Error('Missing behavioral test')
  const reference=originalPorts.find(p=>p.source===source)
  const ctx=context(x)+(reference?'\nPartial reference required by original tests. Implement ALL remaining Kotlin APIs as well. Use pub fn LongPriorityQueue.method_name for queue methods including operators, duplicate (Kotlin clone is reserved in Blood), iteration, spliterator and streams:\n'+reference.code:'')
  const prior=join(previous,basename(state(source)))
  const first=async()=>{
   const drafts=join(out,'tested-drafts',model,source.slice(0,-3))
   if(existsSync(drafts))for(const id of readdirSync(drafts)){
    if(!/^[0-9a-f]{12}$/.test(id))continue
    const draft=join(drafts,id)
    if(!existsSync(join(draft,'task.json')))continue
    const original=json(join(draft,'task.json'))
    if(original.source!==source||original.test!==test)continue
    for(const n of [3,2,1]){
     const tool=join(draft,'attempt-'+n)
     const logFile=join(tool,'test.log')
     const file=join(tool,'pkg/candidate.blood')
     if(!existsSync(logFile)||!existsSync(file)||!read(logFile).includes('executed=1 passed=1 failed=0 skipped=0 refused=0'))continue
     const code=read(file)
     if(!code.startsWith('// Original: '+source+'\n'))continue
     const dir=join(base,'recheck',digest(source+test+code))
     const status=await check(dir,code,source,test)
     if(status!=='contract-pass')continue
     save(join(dir,'answer.json'),{answer:code,recoveredFrom:tool})
     return {status,dir,error:''}
    }
   }
   const port=ports.find(p=>p.source===source)
   if(port||source===fixed){
    const dir=join(base,'recheck',digest(source+test))
    const code=port?.code??fixedBody()
    save(join(dir,'answer.json'),{answer:code})
    return {status:await check(dir,code,source,test),dir,error:''}
   }
   if(existsSync(prior)){
    const old=json(prior)
    if(old.sha256){
     const code=read(join(old.dir,'pkg/candidate.blood'))
     const dir=join(base,'recheck',digest(source+test))
     if(digest(code)===old.sha256){
      const status=await check(dir,code,source,test)
      save(join(dir,'answer.json'),{answer:code})
      return {status,dir,error:''}
     }
    }
   }
   return translate(model,source,abi,test,join(out,'tested-drafts'),ctx)
  }
  const problem=state(source)+'.failure'
  const priorFailure=existsSync(problem)?json(problem):null
  const resume=priorFailure?.source===source&&existsSync(join(priorFailure.dir,'answer.json'))
  let row=resume?priorFailure:await first()
  let round=priorFailure?.round??0
  for(let n=resume?priorFailure.attempt-1:0;;n++){
   let {dir,status,error}=row
   if(status==='contract-pass'){
    try{
     if(source.endsWith('/LongPriorityQueue.kt'))queueSurface(read(join(out,'source',source)),read(join(dir,'pkg/candidate.blood')))
     const methods=await originals(source,dir)
     const sha256=digest(read(join(dir,'pkg/candidate.blood')))
     const {generatedAt,generatedModel,generatedSlot}=json(join(dir,'answer.json'))
     return {source,model,slot,status,sha256,dir,test,group:x.group,methods,generatedAt,generatedModel,generatedSlot}
    }catch(e){status='original-failed';error=String(e)}
   }
   if(row!==priorFailure){
    save(problem,{source,dir,status,error,attempt:n+1,slot,round})
    report('NemoChonk '+slot+' held '+source+' after '+status+'. No pass recorded.'+(error?' '+error.slice(0,180):''))
   }
   if(n>=3||status==='blocked'||status==='needs-split'){
    round++
    const delay=Math.min(1800,30*2**Math.min(round-1,6))
    report('Holding '+source+' for retry in '+delay+' seconds. No advance.')
    await Bun.sleep(delay*1000)
    n=-1
   }
   const file=join(dir,status==='test-failed'?'test.log':'check.log')
   const detail=existsSync(file)?read(file).slice(0,1800):''
   const answer=join(dir,'answer.json')
   const draft=existsSync(answer)?json(answer).answer:''
   if(status==='infrastructure-error')await Bun.sleep(30000)
   const advice=policy()==='compact'?guidance('compact'):await advise(source,'Diagnose this failed candidate and suggest the smallest faithful fix.',status+' '+error+' '+detail+'\n'+draft)
   row=await translate(model,source,abi,test,join(out,'tested-drafts'),ctx+'\nLocal manager advisory, verify against Kotlin: '+advice+'\nFailed draft:\n'+draft+'\nProblem: '+status+' '+error+'\n'+detail+'\nRepair attempt '+(n+2)+' cycle '+round+(source===multiSource?'\nExisting project implementation for comparison. Preserve Kotlin behavior:\n'+read(join(root,'blood/filters/multi_filter.blood')):''),true)
  }
 }

 const ledger=join(base,'verified.json')
 const mutex=join(base,'scheduler.lock')
 const assigned=join(base,'active-'+slot+'.txt')
 let message=''
 while(true){
  if(consumeReload(base,slot,process.pid)){
   log('Reloading worker at job boundary',slot)
   return
  }
  if(!claim(mutex)){await Bun.sleep(300);continue}
  let x:Job|undefined,batch:any[]|undefined,end=0
  try{
   const rows=existsSync(ledger)?json(ledger):[]
   const active=readdirSync(base).filter(f=>f.endsWith('.json.lock')).length
   end=rows.length
   const action=batchAction(end,active,existsSync(join(base,'gate-'+end+'.json')))
   if(action==='verify'){
    if(claim(join(base,'gate-'+end+'.lock')))batch=rows.slice(-50)
   }else if(action==='assign'){
    const available=eligible.filter(j=>!passed(state(j.path))&&ready(j)&&!existsSync(state(j.path)+'.lock'))
    const last=existsSync(assigned)?read(assigned).trim():''
    const resume=available.find(j=>j.path===last&&existsSync(state(j.path)+'.whole-retry'))
    const mode=policy()
    if(mode==='compact')available.sort((a,b)=>a.bytes-b.bytes||a.group-b.group)
    if(mode==='diagnostic')available.sort((a,b)=>a.external.length-b.external.length||a.group-b.group)
    x=resume??available.find(j=>adapters.has(j.path))??available[0]
    if(x&&!claim(state(x.path)+'.lock'))x=undefined
   }
  }finally{rmSync(mutex,{recursive:true,force:true})}
  if(batch){
   const gate=join(base,'gate-'+end)
   try{
    await verifyBatch(batch,gate)
    save(gate+'.json',{end,at:new Date().toISOString()})
    report('Rechecked 50 passing files at '+end+'. Integrated tests and hybrid browser comparison passed.')
   }catch(e){report('Verification failed at '+end+'. '+String(e).slice(0,300));await Bun.sleep(300000)}
   finally{rmSync(gate+'.lock',{recursive:true,force:true})}
   continue
  }
  if(!x){
   const msg='Verified '+end+' files. Waiting for runnable tests, dependencies, or the batch gate.'
   if(message!==msg){process.stdout.write('\n'+msg+'\n');message=msg}
   await Bun.sleep(5000);continue
  }
  save(assigned,x.path)
  const file=state(x.path)
  const retry=file+'.whole-retry'
  const count=existsSync(retry)?json(retry).count:0
  const started=performance.now()
  log('Whole file',slot,x.group,x.path,'prior failures',count)
  try{
   // Only pinned suite adapters can bypass the full-file mutation/review path.
   const row=adapters.has(x.path)?await attempt(x):await codeJob(x.path,model,slot,x.group)
   if(adapters.has(x.path)&&!row.methods.length)throw Error('Missing original suite result')
   await integrate(row)
   while(!claim(mutex))await Bun.sleep(250)
   try{
    const rows=existsSync(ledger)?json(ledger):[]
    if(!rows.some((r:any)=>r.source===row.source))rows.push({...row,acceptedAt:Date.now()})
    save(ledger,rows)
    save(file,row)
    refresh()
    rmSync(retry,{force:true})
    rmSync(file+'.retry',{force:true})
    rmSync(file+'.failure',{force:true})
    report((row.model==='codex'?'Codex repair replayed by slot ':'NemoChonk ')+slot+' passed '+x.path+' - '+(row.methods.length?row.methods.length+' original methods':'source-derived checks only')+'. '+rows.length+' passing candidates. Saved in VM regression suite. Runtime integration pending.')
   }finally{rmSync(mutex,{recursive:true,force:true})}
  }catch(e){
   const error=String(e).replace(/\s+/g,' ').slice(0,600)
   save(retry,{source:x.path,slot,count:count+1,error,at:new Date().toISOString()})
   log('Repair required',x.path,error)
   if(!count||(count+1)%5===0)report('NemoChonk '+slot+' repairing '+x.path+' after attempt '+(count+1)+'. '+error.slice(0,150))
   await Bun.sleep(retryWait(count,performance.now()-started,error))
  }finally{rmSync(file+'.lock',{recursive:true,force:true})}

 }
}
if(import.meta.main){
 const slot=Number(process.argv[2])
 if(![0,1].includes(slot))throw Error('Expected slot 0 or 1')
 process.env.BLOOD_NATIVE=String(slot)
 const lease=join(out,'tested',models[0],'slot-'+slot+'.lock')
 mkdirSync(join(out,'tested',models[0]),{recursive:true})
 if(!claim(lease))throw Error('Worker slot already claimed')
 try{await run(slot)}finally{rmSync(lease,{recursive:true,force:true})}
}
