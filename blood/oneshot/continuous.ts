// Original: web/BUILDING.md
import {join,basename} from 'node:path'
import {readdirSync,existsSync,mkdirSync,rmSync,appendFileSync} from 'node:fs'
import {models,root,out,log,read,save,translate,digest,check} from './worker'
import {codeJob} from './code-job'
import {folder} from './coding'
import {ports,contracts,originals,register,multiSource,dedicatedSuite} from './contracts'
import {advise} from './manager'
import {coverageJob,coveragePath,fixed,fixedBody} from './coverage'
import {validateProposal} from './validate'
import {integrate} from './integrate'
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
const report=(line:string)=>appendFileSync(join(root,'progress.md'),'\n'+new Date().toISOString()+' · '+line+'\n')
// Only acknowledge a restart for this process between completed jobs.
export function consumeReload(base:string,slot:number,pid:number){
 const request=join(base,'slot-'+slot+'.reload')
 if(!existsSync(request)||read(request).trim()!==String(pid))return false
 rmSync(request)
 return true
}
async function run(slot:number){
 const scores=models.map(m=>json(join(out,'bench',m,'summary.json')))
 const {model,counts}=choose(scores)
 for(const rows of scores)for(const r of rows)if(json(join(r.dir,'answer.json')).legacy)throw Error('Legacy response')
 const plan:Job[]=json(join(out,'plan.json'))
 if(plan.length!==850)throw Error('Incomplete plan')
 const jobs=order(plan), byPath=new Map(plan.map(x=>[x.path,x]))
 register(plan)
 const base=join(out,'tested',model)
 const approved=join(coveragePath(fixed),'approved.json')
 if(existsSync(approved)&&json(approved).hash===digest(fixedBody()))contracts[fixed]=['Preserve all signatures of the supplied reference.',json(approved).test]
 async function unlock(source:string){
  if(contracts[source]||!existsSync(join(coveragePath(source),'done.json'))||dedicatedSuite(source))return false
  const pair=await validateProposal(source)
  if(!pair)return false
  contracts[source]=pair
  return true
 }
 for(const j of jobs)await unlock(j.path)
 const eligible=jobs.filter(x=>contracts[x.path]&&(!dedicatedSuite(x.path)||x.path===multiSource||x.path===fixed))
 const deferred=jobs.filter(x=>!eligible.includes(x)).map(x=>x.path)
 const passed=(file:string)=>existsSync(file)&&json(file).status==='contract-pass'
 const previous=join(out,'continuous',digest(JSON.stringify([model,plan])).slice(0,12))
 mkdirSync(base,{recursive:true})
 const state=(s:string)=>join(base,digest(s).slice(0,20)+'.json')
 const refresh=()=>save(join(base,'needs-coverage.json'),deferred.filter(s=>!eligible.some(j=>j.path===s)&&!passed(state(s))))
 refresh()
 const index=json(join(out,'test-inputs.json'))
 const coding=codingQueue(jobs,index)
 log('Worker',slot,model,'benchmark',counts,'queue',jobs.length,base)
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
  const ctx=context(x)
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
     const methods=await originals(source,dir)
     const sha256=digest(read(join(dir,'pkg/candidate.blood')))
     return {source,model,slot,status,sha256,dir,test,group:x.group,methods}
    }catch(e){status='original-failed';error=String(e)}
   }
   if(row!==priorFailure){
    save(problem,{source,dir,status,error,attempt:n+1,slot,round})
    report('Muse '+slot+' held '+source+' after '+status+'. No pass recorded.'+(error?' '+error.slice(0,180):''))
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
   const advice=await advise(source,'Diagnose this failed candidate and suggest the smallest faithful fix.',status+' '+error+' '+detail+'\n'+draft)
   row=await translate(model,source,abi,test,join(out,'tested-drafts'),ctx+'\nLocal manager advisory, verify against Kotlin: '+advice+'\nFailed draft:\n'+draft+'\nProblem: '+status+' '+error+'\n'+detail+'\nRepair attempt '+(n+2)+' cycle '+round+(source===multiSource?'\nExisting project implementation for comparison. Preserve Kotlin behavior:\n'+read(join(root,'blood/filters/multi_filter.blood')):''),true)
  }
 }

 const ledger=join(base,'verified.json')
 const mutex=join(base,'scheduler.lock')
 const assigned=join(base,'active-'+slot+'.txt')
 let message=''
 let lastAudit=0
 const pending=[...(byPath.has(fixed)?[fixed]:[]),...jobs.filter(j=>j.path!==fixed&&deferred.includes(j.path)&&j.bytes>0&&!j.path.startsWith('tests/')).sort((a,b)=>a.group-b.group).map(j=>j.path)]
 async function cover(){
  for(const source of pending){
   if(existsSync(coveragePath(source)+'.lock'))continue
   if(await coverageJob(source,model)){
    if(await unlock(source)){
     eligible.push(byPath.get(source)!)
     eligible.sort((a,b)=>a.group-b.group)
     refresh()
     report('Validated proposal and rejected mutant for '+source+'. Translation queued.')
    }
    if(source===fixed&&existsSync(approved)&&json(approved).hash===digest(fixedBody())){
     contracts[fixed]=['Use existing fixed point API',json(approved).test]
     if(!eligible.some(j=>j.path===fixed))eligible.unshift(byPath.get(fixed)!)
     refresh()
    }
    return true
   }
  }
  return false
 }
 while(true){
  if(consumeReload(base,slot,process.pid)){
   log('Reloading worker at job boundary',slot)
   return
  }
  const auditFile=join(out,'proposal-audit.json')
  if(existsSync(auditFile)){
   const audit=json(auditFile)
   if(Date.parse(audit.at)>lastAudit){
    lastAudit=Date.parse(audit.at)
    let changed=false
    for(const entry of audit.rows){
     if(entry.state!=='runnable contract'||!byPath.has(entry.source)||!deferred.includes(entry.source))continue
     if(await unlock(entry.source)){
      eligible.push(byPath.get(entry.source)!)
      changed=true
     }
    }
    if(changed){
     eligible.sort((a,b)=>a.group-b.group)
     refresh()
    }
   }
  }
  if(!claim(mutex)){await Bun.sleep(300);continue}
  let x:Job|undefined,batch:any[]|undefined,end=0
  try{
   const rows=existsSync(ledger)?json(ledger):[]
   const active=readdirSync(base).filter(f=>f.endsWith('.json.lock')).length
   end=rows.length
   const nextGate=(Math.floor(end/50)+1)*50
   if(end&&end%50===0&&!existsSync(join(base,'gate-'+end+'.json'))){
    if(claim(join(base,'gate-'+end+'.lock')))batch=rows.slice(-50)
   }else if(end+active<nextGate){
    const available=eligible.filter(j=>!passed(state(j.path))&&ready(j)&&!existsSync(state(j.path)+'.lock'))
    const last=existsSync(assigned)?read(assigned).trim():''
    x=available.find(j=>j.path===last&&existsSync(state(j.path)+'.failure'))??available[0]
    if(!x){
     const choices=coding.filter(j=>{
      const f=state(j.path)
      return !contracts[j.path]&&!passed(f)&&!existsSync(f+'.lock')&&ready(j)&&
       (existsSync(join(folder(j.path),"draft.json"))||existsSync(join(coveragePath(j.path),"done.json"))||!/^\s*(?:internal )?(?:const )?val [A-Z][A-Z_0-9]* = /m.test(read(join(out,"source",j.path))))&&
       (!existsSync(f+'.retry')||json(f+'.retry').at<=Date.now())
     })
     x=choices.find(j=>existsSync(state(j.path)+'.retry')&&json(state(j.path)+'.retry').repaired)??choices.find(j=>j.path===last&&existsSync(state(j.path)+'.retry'))??choices.find(j=>existsSync(join(folder(j.path),'draft.json'))&&!existsSync(state(j.path)+'.retry'))??choices[0]
    }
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
   if(end%50!==0||end===0||existsSync(join(base,'gate-'+end+'.json')))if(await cover())continue
   const msg='Verified '+end+' files. Waiting for runnable tests, dependencies, or the batch gate.'
   if(message!==msg){process.stdout.write('\n'+msg+'\n');message=msg}
   await Bun.sleep(5000);continue
  }
  save(assigned,x.path)
  const file=state(x.path)
  try{
   const row=contracts[x.path]?await attempt(x):await codeJob(x.path,model,slot,x.group)
   await integrate(row)
   while(!claim(mutex))await Bun.sleep(250)
   try{
    const rows=existsSync(ledger)?json(ledger):[]
    if(!rows.some((r:any)=>r.source===row.source))rows.push(row)
    save(ledger,rows)
    save(file,row)
    refresh()
    rmSync(file+'.retry',{force:true})
    rmSync(file+'.failure',{force:true})
    report((row.model==='codex'?'Codex repair replayed by slot ':'Muse ')+slot+' passed '+x.path+' - '+(row.methods.length?row.methods.length+' original methods':'source-derived checks only')+'. '+rows.length+' passing candidates. Saved in VM regression suite. Runtime integration pending.')
   }finally{rmSync(mutex,{recursive:true,force:true})}
  }catch(e){
   if(!contracts[x.path]){
    const retry=file+'.retry'
    const count=1+(existsSync(retry)?json(retry).count:0)
    save(retry,{count,at:count>=3?Number.MAX_SAFE_INTEGER:Date.now()+(count===1?0:Math.min(count*60000,3600000)),error:String(e).slice(0,600)})
    report('Worker '+slot+' held '+x.path+' for repair after attempt '+count+'. '+String(e).replace(/\s+/g,' ').slice(0,150).trim())
    continue
   }
   report('Muse '+slot+' paused on '+x.path+' - '+String(e).slice(0,240))
   throw e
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
