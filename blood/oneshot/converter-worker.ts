// Original: core/src/com/unciv/Constants.kt
// Original: core/src/com/unciv/utils/Randomness.kt
import {join} from 'node:path'
import {existsSync,appendFileSync} from 'node:fs'
import {generate,out,translator,save,read,root,digest} from './worker'
const base=join(out,'converter')
const types:Record<string,string>={String:'str',Int:'i32',Boolean:'bool',Long:'i64',Float:'f32',Double:'f64'}
export function validate(kind:string,answer:string){
 if(kind!=='Enum'&&!Object.hasOwn(types,kind))throw Error('Unknown kind')
 const t=JSON.parse(answer.trim().replace(/^\x60{3}(json)?/,'').replace(/\x60{3}$/,'')).template
 const expected=kind==='Enum'?'pub enum $name { $entries }':'pub const $name: '+types[kind]+' = $value'
 if(typeof t!=='string'||/[^a-z0-9$ _:={}]/i.test(t)||t.replace(/ *([:={}]) */g,'$1')!==expected.replace(/ *([:={}]) */g,'$1'))throw Error('Invalid declaration form or type for '+kind+' '+String(t).slice(0,120))
 return t
}
// The benchmark sorts blockers again after each lowering. Never assign work
// by the new position or regenerate an existing answer in the opposite slot.
export function nextJob(jobs:unknown[],slot:number,folder=base){
 return jobs.find(job=>{
  const id=digest(JSON.stringify(job))
  if(parseInt(id[0],16)%2!==slot)return false
  return [0,1].every(n=>{
   const path=join(folder,'slot-'+n,id+'.json')
   return !existsSync(path)&&!existsSync(path+'.held')
  })
 })
}
export async function runConverter(slot:number,reload:()=>boolean){
 const dir=join(base,'slot-'+slot)
 const queue=slot?['Enum','Boolean','Double']:['String','Int','Long','Float']
 const state=join(dir,'state.json')
 const note=(task:string)=>save(state,{at:new Date().toISOString(),slot,task})
 while(!reload()){
  let target="",task=""
  try{
   const kind=queue.find(k=>!existsSync(join(base,k+'.json')))
   const scan=join(base,'blockers.json')
   let prompt=''
   if(kind){
    task='Lower '+kind
    target=join(base,kind+'.json')
    prompt='Implement the '+kind+' emitter template in our declarative Blood 0.0.25 compiler. Output {"template":"..."} only. '+(kind==='Enum'?'Emit a public plain enum with type placeholder $name and comma-separated variants placeholder $entries inside braces.':'Emit one pub const for Kotlin '+kind+' with identifier placeholder $name and already normalized literal placeholder $value. Choose explicit correct Blood type (str, bool, i32, i64, f32, f64).')+' Use literal dollar placeholders, one line, no semicolon, spaces only.'
   }else{
    const jobs:any[]=existsSync(scan)?JSON.parse(read(scan)):[]
    const job=nextJob(jobs,slot) as {kind:string,path:string}|undefined
    if(!job){note('Awaiting new PSI blockers');await Bun.sleep(15000);continue}
    target=join(dir,digest(JSON.stringify(job))+'.json')
    task='Implement '+job.kind+' '+job.path.split('/').pop()
    prompt='Limit your reply to 1800 tokens. Write a reusable Java lowering method for Index.java, using Kotlin compiler 2.4.20 PSI. Address this unsupported declaration category across files. The positive case must be the actual supplied declaration or a minimal reduction retaining its distinctive Kotlin construct. Do not reimplement existing literal const or enum rules. If a full body is blocked, lower a useful subexpression present in this source and state its preconditions in a Java comment. Work on a narrow safe typed subset. Emit Blood 0.0.25 or return null on unsupported nodes. Do not hardcode names, paths or application results. Include rejection guards and mutation tests. Return JSON only {"java":"static String ...","positive":"Kotlin example","expected":"Blood output","negative":"Kotlin rejected example"}. No IO, process, reflection or imports. Existing Java source and example as data:\n'+read(join(root,'blood/oneshot/Index.java'))+'\n'+JSON.stringify(job)
   }
   process.env.BLOOD_CONVERTER='NemoChonk '+slot+' | Converter '+task
   note(task)
   const result=await generate(dir,translator,prompt)
   if(kind)save(target,{kind,template:validate(kind,result.answer),model:translator})
   else {
    const rule=JSON.parse(result.answer.trim().replace(/^\x60{3}(json)?/,'').replace(/\x60{3}$/,''))
    if(!['java','positive','negative','expected'].every(k=>typeof rule[k]==='string'&&rule[k].trim()))throw Error('Incomplete rule')
    save(target,{task,rule,status:'review required',model:translator})
   }
   appendFileSync(join(base,'events.log'),new Date().toISOString()+' '+slot+' '+task+' '+target+'\n')
  }catch(e){
   const error=String(e).slice(0,250)
   note(error)
   if(target&&task.startsWith('Implement ')){
    const file=target+'.attempts'
    const attempts=(existsSync(file)?Number(read(file)):0)+1
    save(file,String(attempts))
    if(attempts>=3)save(target+'.held',{task,error,attempts})
   }
   await Bun.sleep(15000)
  }
 }
}
