// Original: web/BUILDING.md
import {join} from 'node:path'
import {modelPrefix,hashPrefix} from './prefix'
import {out,save,translator,remoteEndpoint,read} from './worker'
import {manager} from './manager'
import install from './tools'
const servers={remote:[remoteEndpoint.replace(/\/v1$/,''),translator],nemo:['http://127.0.0.1:8090',manager]}
type Name=keyof typeof servers
const tools:any[]=[]
install({registerTool:({name,description,parameters}:any)=>tools.push({type:'function',function:{name,description,parameters,strict:false}})},true)
async function prefill(){
 const r=await fetch(servers.nemo[0]+'/metrics',{signal:AbortSignal.timeout(5000)})
 const m=(await r.text()).match(/field="prefill_tokens".*?\} (\d+)/)
 return m?Number(m[1]):null
}
export function museTools(){
 try{
  const list=JSON.parse(read(join(out,'pi-warm-tools.json')))
  if(list.map((v:any)=>v.function?.name).sort().join(',')==='codemode,read_input')return list
 }catch{}
 return tools
}
export async function warm(name:Name,tail:string){
 const [url,model]=servers[name]
 const prefix=modelPrefix(model,262144)
 const before=name==='nemo'?await prefill().catch(()=>null):null
 const start=Date.now()
 const r=await fetch(url+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer local'},signal:AbortSignal.timeout(prefix.length>100000?1800000:180000),timeout:false,
 body:JSON.stringify({model,max_tokens:1,stream:false,...(name==='remote'?{tools:museTools()}:{reasoning_effort:'low'}),messages:[{role:'system',content:prefix+'\n\nCache preparation only.'},{role:'user',content:'Reply OK. '+tail}]})})
 if(!r.ok)throw Error(name+' HTTP '+r.status+' '+(await r.text()).slice(0,150))
 const j=await r.json() as any
 if(j.error||!j.choices?.length)throw Error(name+' no completion')
 const after=before===null?null:await prefill().catch(()=>null)
 const result={model,at:new Date().toISOString(),hash:hashPrefix(prefix),ms:Date.now()-start,input:j.usage?.prompt_tokens,cached:j.usage?.prompt_tokens_details?.cached_tokens??null,prefill:after!==null&&before!==null?after-before:null}
 save(join(out,'warm-'+name+'.json'),result)
 return result
}
// Single-flight warm-up on first readiness, process replacement or recovery.
// Poll only the model registry while healthy, never generate periodic keepalives.
export function warmer(run=warm){
 const ready=new Map<Name,string>(),busy=new Set<Name>()
 return async(name:Name,identity:string|null)=>{
  if(!identity){ready.delete(name);return}
  if(ready.get(name)===identity||busy.has(name))return
  busy.add(name)
  try{
   const result=await run(name,'startup')
   console.log('Blood prefix prepared',name,result.ms,result.input,result.cached)
   ready.set(name,identity)
  }finally{busy.delete(name)}
 }
}
const prepare=warmer()
export async function online(name:Name,pid?:number){
 const [url,model]=servers[name]
 let identity=null
 try{
  const response=await fetch(url+'/v1/models',{signal:AbortSignal.timeout(5000)})
  const found=response.ok&&((await response.json()) as any).data.find((m:any)=>m.id===model)
  if(found)identity=[model,found.created,pid??'remote',hashPrefix(modelPrefix(model,262144))].join('/')
 }catch{}
 return prepare(name,identity)
}
if(import.meta.main)await Promise.all((['remote','nemo'] as Name[]).map(async name=>{
 for(const suffix of ['A','B'])console.log(await warm(name,suffix))
}))
