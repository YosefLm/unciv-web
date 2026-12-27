// Original: web/BUILDING.md
import {join,basename} from 'node:path'
import {existsSync,mkdirSync,rmSync,appendFileSync} from 'node:fs'
import {models,root,out,log,read,save,translate,digest,check} from './worker'
import {cases} from './bench'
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
async function run(slot:number){
 const scores=models.map(m=>json(join(out,'bench',m,'summary.json')))
 const {model,counts}=choose(scores)
 for(const rows of scores)for(const r of rows)if(json(join(r.dir,'answer.json')).legacy)throw Error('Legacy response')
 const plan:Job[]=json(join(out,'plan.json'))
 if(plan.length!==850)throw Error('Incomplete plan')
 const jobs=order(plan), byPath=new Map(plan.map(x=>[x.path,x]))
 const base=join(out,'continuous',digest(JSON.stringify([model,plan])).slice(0,12))
 mkdirSync(base,{recursive:true})
 const state=(s:string)=>join(base,digest(s).slice(0,20)+'.json')
 log('Worker',slot,model,'benchmark',counts,'queue',jobs.length,base)
 const ready=(x:Job)=>x.deps.every(d=>byPath.get(d)!.status==='standalone translation'||byPath.get(d)!.group===x.group||existsSync(state(d)))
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
  const match=scores[models.indexOf(model)].find(r=>r.source===source)
  const [abi,test]=match?cases[basename(source,'.kt')]:['Preserve all public declarations and semantics. Use the source type names and snake_case functions.','']
  const ctx=context(x)
  const first=()=>translate(model,source,abi,test,join(out,match?'bench':'pilot'),ctx)
  let row=await first()
  for(let retry=1;row.status==='infrastructure-error'&&retry<=2;retry++){
   await Bun.sleep(retry*15000);row=await first()
  }
  if(['invalid-reference','check-failed','test-failed','manual-review'].includes(row.status)){
   const draft=json(join(row.dir,'answer.json')).answer
   const file=join(row.dir,'check.log')
   const detail=!test&&row.status==='check-failed'&&existsSync(file)?read(file).slice(0,900):''
   const repair=ctx+'\nFailed draft:\n'+draft+'\nProblem: '+row.status+'\n'+detail
   if(Buffer.byteLength(repair)+x.bytes<13800)row=await translate(model,source,abi,test,join(out,'pilot'),repair,true)
  }
  let {dir,status,error}=row
  if(status==='needs-split'){
   dir=join(row.dir,'split')
   try{
    const {splitDraft}=await import('./split')
    const body=await splitDraft(model,source,read(join(out,'source',source)),abi+'\n'+ctx,dir)
    status=await check(dir,body,source,test)
    error=status==='blocked'?body.slice(0,180):''
   }catch(e){error=String(e);log('Split deferred',error.slice(0,200))}
  }
  const sha256=['contract-pass','typechecked'].includes(status)?digest(read(join(dir,'pkg/candidate.blood'))):null
  return {source,model,slot,status,error,sha256,dir,test,group:x.group}
 }

 for(let start=0;start<jobs.length;start+=50){
  const batch=jobs.slice(start,start+50),end=start+batch.length
  const gate=join(base,'gate-'+end)
  let waiting=0
  while(!existsSync(gate+'.json')){
   let worked=false
   for(const x of batch){
    const file=state(x.path)
    if(existsSync(file)||!ready(x)||!claim(file+'.lock'))continue
    try{
     if(existsSync(file))continue
     log('Worker',slot,model,'batch',start+1,'-',end,'group',x.group,x.path)
     save(join(base,'active-'+slot+'.txt'),x.path)
     const row=await attempt(x)
     save(file,row)
     const done=batch.filter(y=>existsSync(state(y.path))).length
     log('Assessed',start+done,'/',jobs.length,row.status)
     report('Blood worker '+slot+' assessed '+x.path+' — '+row.status+' (draft only, dependency group '+x.group+').')
     worked=true
    }catch(e){log('Retrying after worker error',String(e).slice(0,200));await Bun.sleep(30000)}
    finally{rmSync(file+'.lock',{recursive:true,force:true})}
    break
   }
   if(worked)continue
   if(batch.every(x=>existsSync(state(x.path)))&&claim(gate+'.lock')){
    try{
     if(existsSync(gate+'.json'))break
     const rows=batch.map(x=>json(state(x.path)))
     await verifyBatch(rows,gate)
     const pass=rows.filter(r=>r.status==='contract-pass').length
     const typed=rows.filter(r=>r.status==='typechecked').length
     const msg='Batch '+(start+1)+'–'+end+' rechecked. '+pass+' fixture passes, '+typed+' type checks only, '+(rows.length-pass-typed)+' unresolved. Integrated hybrid verification passed. No automatic promotion.'
     report(msg);log(msg);save(gate+'.json',{rows,msg})
    }catch(e){log('Gate failed, retry in five minutes',String(e));report('Verification failed at '+end+'. Inspect '+basename(gate)+' before advancing.');await Bun.sleep(300000)}
    finally{rmSync(gate+'.lock',{recursive:true,force:true})}
   }else{if(waiting++%15===0)log('Waiting for dependencies or verification',end);await Bun.sleep(2000)}
  }
 }
 log('Queue assessed, review unresolved drafts and integration separately.')
}
if(import.meta.main){
 const slot=Number(process.argv[2])
 if(![0,1].includes(slot))throw Error('Expected slot 0 or 1')
 process.env.BLOOD_NATIVE=String(slot)
 await run(slot)
}
