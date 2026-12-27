// Original: web/BUILDING.md
import {join,basename} from 'node:path'
import {existsSync,mkdirSync,rmdirSync} from 'node:fs'
import {bench,models,out,log,read,save,translate,digest} from './worker'
import {cases} from './bench'
type Source={path:string,deps:string[],external:string[],bytes:number,status:string,group:number}
export function schedule(plan:Source[]){
 const groups=new Map<number,number>()
 for(const x of plan)groups.set(x.group,(groups.get(x.group)||0)+1)
 return plan.filter(x=>x.status!=='standalone translation').map(x=>{
 const reason=groups.get(x.group)!>1?'cycle':x.deps.length?'dependencies':x.external.length?'external':!x.bytes?'empty':x.bytes>14000?'needs-split':''
 return {...x,reason}
 })
}
const json=(p:string)=>JSON.parse(read(p))
async function run(slot:number){
 const plan:Source[]=json(join(out,'plan.json'))
 if(plan.length!==850||new Set(plan.map(x=>x.path)).size!==850)throw Error('Unexpected inventory')
 const jobs=schedule(plan)
 const pilot=join(out,'pilot')
 save(join(pilot,'queue-'+slot+'.json'),jobs)
 const summary=join(out,'bench',models[slot],'summary.json')
 if(process.argv.includes('--after-live')){
  const end=Date.now()+90*60000
  while(!existsSync(summary)||json(summary).length<10){
   if(Date.now()>end)throw Error('Initial benchmark did not finish. Inspect live pane and restart without --after-live.')
   log(models[slot],'live benchmark',existsSync(summary)?json(summary).length:0,'/10. Waiting to validate.')
   await Bun.sleep(30000)
  }
 }
 const rows=await bench(slot)
 if(rows.some(r=>r.status==='infrastructure-error'))throw Error('Benchmark incomplete. Retry this slot.')
 const eligible=jobs.filter(x=>!x.reason)
 const batch=eligible.slice(0,50)
 const results=[]
 log('Independent candidates',batch.length,'deferred',jobs.length-eligible.length)
 for(const [i,x] of batch.entries()){
  if(i%2!==slot)continue
  const key=basename(x.path,'.kt')
  const [abi,test]=cases[key]??['Preserve all public declarations and semantics. Use the source type names and snake_case functions.','']
  log(i+1,'/',batch.length,x.path)
  const first=rows.find(r=>r.source===x.path)??await translate(models[slot],x.path,abi,test,pilot)
  let final=first
  if(['invalid-reference','check-failed','test-failed','manual-review'].includes(first.status)){
   const draft=json(join(first.dir,'answer.json')).answer
   const file=join(first.dir,'check.log')
   const detail=!test&&first.status==='check-failed'&&existsSync(file)?read(file).slice(0,900):''
   log('Muse repair with scoped tools',first.status)
   final=await translate(models[0],x.path,abi,test,pilot,'Failed draft:\n'+draft+'\nProblem: '+first.status+'\n'+detail,true)
  }
  const pkg=join(final.dir,'pkg','candidate.blood')
  results.push({source:x.path,first:first.status,final:final.status,dir:final.dir,
   sha256:['contract-pass','typechecked'].includes(final.status)?digest(read(pkg)):null})
  save(join(pilot,'slot-'+slot+'.json'),results)
  if(final.status==='infrastructure-error')throw Error('Retry slot after inspecting result.json')
 }
 log('Review required.',results.length,'assessed,',results.filter(x=>x.final==='contract-pass').length,'passed fixtures. No automatic promotion.')
}
if(import.meta.main){
 const slot=Number(process.argv[2])
 if(![0,1].includes(slot))throw Error('Expected slot 0 or 1')
 const lock=join(out,'pipeline-'+slot+'.lock')
 mkdirSync(lock)
 try{await run(slot)}finally{rmdirSync(lock)}
}
