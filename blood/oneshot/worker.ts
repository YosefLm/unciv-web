// Original: web/BUILDING.md
import {join,resolve,dirname} from 'node:path'
import {mkdirSync,writeFileSync,readFileSync,renameSync,existsSync,readdirSync} from 'node:fs'
import {packet} from './packet'
import {cases} from './bench'
export const root=resolve(import.meta.dir,'../..')
export const out=join(root,'web/build/oneshot/0e86d086')
export const models=['muse-glimmer-1.5-30b','qwen4-35b-obliterated-pi']
export const read=(p:string)=>readFileSync(p,'utf8')
export function save(p:string,v:any){
 mkdirSync(dirname(p),{recursive:true})
 const tmp=p+'.'+process.pid+'.tmp'
 writeFileSync(tmp,typeof v==='string'?v:JSON.stringify(v,null,2))
 renameSync(tmp,p)
}
export const digest=(s:string)=>new Bun.CryptoHasher('sha256').update(s).digest('hex')
import {skillPath} from './skill'
export {skillPath}
const system=read(join(import.meta.dir,'handoff.md')).trim()
const stamp=()=>new Date().toLocaleTimeString()
export const log=(...args:any[])=>{if(!process.env.BLOOD_NATIVE)console.log(stamp(),...args)}
export function nativeArgs(config:string,model:string,task:string){
 return ['pi','--agent-dir',config,'--model',model,'--no-session','--no-builtin-tools','-e',join(import.meta.dir,'pi.ts'),'@input.txt',task]
}
export function getPacket(source:string,kt:string,links:string[]){
 const deps=JSON.parse(read(join(out,'plan.json'))).find((j:any)=>j.path===source)?.deps??[]
 return packet(root,source,kt,deps,links)
}
export function prepareReads(dir:string,source:string,links:string[]){
 const plan=JSON.parse(read(join(out,'plan.json')))
 const deps:string[]=plan.find((x:any)=>x.path===source)?.deps??[]
 const examples=['blood/filters/multi_filter.blood','blood/movement/fixed_point.blood','blood/rules/constants.blood']
 const files=[...new Set([source,...links,...deps,...examples])].filter(f=>existsSync(join(f.startsWith('blood/')?root:join(out,'source'),f)))
 save(join(dir,'readable.json'),Object.fromEntries(files.map(f=>[f,join(f.startsWith('blood/')?root:join(out,'source'),f)])))
}
// Keep the historical benchmark IDs and ledger path separate from live inference.
export const translator='nemochonk-mtp'
export const remoteEndpoint='http://10.1.0.9:4000/v1'
export function piConfig(model:string){
 const nemo=model===translator
 const contextWindow=nemo?262144:model===models[0]?1048576:32768
 const maxTokens=nemo?16384:model===models[0]?32768:8192
 const baseUrl=remoteEndpoint
 return {providers:{unciv:{baseUrl,api:'openai-completions',apiKey:'local',models:[{id:model,name:model,contextWindow,maxTokens,compat:{supportsDeveloperRole:false,supportsStore:false}}]}}}
}
export async function generate(dir:string,model:string,prompt:string,repair=false){
 const config=process.env.BLOOD_NATIVE?join(out,'native-'+process.env.BLOOD_NATIVE):join(dir,'config')
 save(join(config,'models.json'),piConfig(model))
 save(join(dir,'input.txt'),prompt)
 if(process.env.BLOOD_NATIVE){
  const target=join(dir,'native-'+crypto.randomUUID()+'.json')
  const task=process.env.BLOOD_CONVERTER||(model===translator?'NemoChonk ':'Muse ')+process.env.BLOOD_NATIVE+' | '+(existsSync(join(dir,'coding.txt'))?'Implement ':existsSync(join(dir,'coverage.txt'))?'Coverage ':repair?'Repair ':'Translate ')+(prompt.match(/Original: ([^\r\n]+)/)?.[1]??'Kotlin declarations')
  const args=nativeArgs(config,'unciv/'+model,task)
  const child=Bun.spawn(args,{cwd:dir,env:{...process.env,BLOOD_TOOL:join(import.meta.dir,'toolcheck.ts'),BLOOD_RESPONSE:target,BLOOD_TASK:task,BLOOD_COVERAGE:existsSync(join(dir,'coverage.txt'))?'1':''},stdin:'inherit',stdout:'inherit',stderr:'inherit'})
  let expired=false
  const timeout=setTimeout(()=>{expired=true
   if(process.platform==='win32')Bun.spawnSync(['taskkill.exe','/PID',String(child.pid),'/T','/F'],{windowsHide:true,timeout:10000})
   else child.kill()},1800000)
  const exit=await child.exited
  clearTimeout(timeout)
  if(expired)throw Error('Pi request timed out after 30 minutes')
  if(!existsSync(target))throw Error('Native Pi closed without response, exit '+exit)
  const response=JSON.parse(read(target))
  if(response.reason!=='stop'||!response.answer.trim())throw Error('Pi exit '+exit+' '+response.reason+' '+(response.error??'').slice(0,180))
  return {answer:response.answer,usage:response.usage,skillHash:response.skillHash,generatedAt:Date.now(),generatedModel:model,generatedSlot:Number(process.env.BLOOD_NATIVE)}
 }
 const tools=repair?['--no-builtin-tools','-e',join(import.meta.dir,'tools.ts')]:['--no-tools']
 const instructions=repair?system.replace('No tools.', 'This is a real Blood compiler and VM. Read the assigned tests with read_input part tests. Run blood_test on your implementation before returning. Use compiler feedback to fix failures, up to 3 checks. Do not speculate about scoring or invent APIs. Example callback syntax: pub fn apply(input: str, predicate: str -> bool) -> bool { predicate(input) }'):system
 const proc=Bun.spawn(['pi','--agent-dir',config,...tools,'--no-session','--model','unciv/'+model,'--mode','json','--system-prompt',instructions,'-p','@input.txt','Translate this file.'],{cwd:dir,env:{...process.env,BLOOD_TOOL:join(import.meta.dir,'toolcheck.ts')},stdout:'pipe',stderr:'pipe',stdin:'ignore'})
 const err=new Response(proc.stderr).text()
 let answer='',reason='',usage:any={},buffer='',chars=0,fail=''
 const start=Date.now()
 const pulse=setInterval(()=>log('Pi active',Math.floor((Date.now()-start)/1000)+'s',chars,'code characters'),15000)
 const timer=setTimeout(()=>proc.kill(),420000)
 try{
 for await(const data of proc.stdout.pipeThrough(new TextDecoderStream())){
   buffer+=data
   const lines=buffer.split('\n');buffer=lines.pop()!
   for(const l of lines){
     let e;try{e=JSON.parse(l)}catch{continue}
     if(e.type==='tool_execution_start')log('Pi tool',e.toolName)
     if(e.type==='message_update' && e.assistantMessageEvent?.type==='text_delta') chars+=e.assistantMessageEvent.delta.length
     if(e.type==='message_end' && e.message?.role==='assistant'){
       const m=e.message
       answer=m.content.filter((x:any)=>x.type==='text').map((x:any)=>x.text).join('')
       reason=m.stopReason;for(const [k,v] of Object.entries(m.usage??{}))if(typeof v==='number')usage[k]=(usage[k]||0)+v;fail=m.errorMessage||''
     }
   }
 }
 const code=await proc.exited
 if(code!==0||reason!=='stop'||!answer.trim())throw Error('Pi exit '+code+' '+reason+' '+fail.slice(0,240)+' '+(await err).slice(-250))
 return {answer,usage}
 }finally{clearTimeout(timer);clearInterval(pulse)}
}
export async function check(dir:string,body:string,source:string,test:string){
 let code=body.replace(/\r\n/g,'\n').trim().replace(/^```(?:blood)?\s*/,'').replace(/\s*```$/,'')
 const ref='// Original: '+source
 if(!code||/^\s*BLOCKED\b/im.test(code))return 'blocked'
 if(!/^namespace /m.test(code))code='namespace candidate\n'+code
 if(!/^\/\/ Original:/m.test(code))code=ref+'\n'+code
 if((code.match(/^namespace /gm)||[]).length!==1|| (code.match(/^\/\/ Original:/gm)||[]).length!==1)return 'invalid-reference'
 if(!code.startsWith(ref+'\n')||!/^namespace candidate\s*$/m.test(code))return 'invalid-reference'
 if(/^\s*(?:test\b|extern\b|import\b|unsafe\b|@(?!(?:derive|overflow)\b))|\b(?:todo|unimplemented|unsafe|extern)\b/im.test(code))return 'manual-review'
 if(/\b(?:test|extern|unsafe|import|todo|unimplemented)\b|\bfn\s+main\b|@(?!derive\b|overflow\b)/.test(code.replace(/\/\/.*$/gm,'')))return 'manual-review'
 const pkg=join(dir,'pkg')
 if(existsSync(pkg)&&readdirSync(pkg).some(f=>f.endsWith('.blood')&&f!=='.blood'&&!['candidate.blood','package.blood',...(test?['contract_tests.blood']:[])].includes(f)))throw Error('Unexpected package files')
 save(join(pkg,'package.blood'),ref+'\nPackage { name: "candidate", caps: [] }\n')
 save(join(pkg,'candidate.blood'),code+'\n')
 if(test)save(join(pkg,'contract_tests.blood'),ref+'\nnamespace candidate\ntest "reference behavior" {\n'+test+'\n}\n')
 for(const action of ['check',...(test?['test']:[])]){
  const args=action==='test'?['test','--engine','vm','--timeout','8']:['check']
  const run=Bun.spawn(['wsl.exe','-d','Ubuntu-24.04','--','env','BLOOD_NO_VERDICT_CACHE=1','timeout','-k','3','40','/opt/unciv-tools/blood',...args],{cwd:pkg,stdout:'pipe',stderr:'pipe',stdin:'ignore'})
  const [a,b,status]=await Promise.all([new Response(run.stdout).text(),new Response(run.stderr).text(),run.exited])
  save(join(dir,action+'.log'),a+b)
  if(status===124||status===137)throw Error('Compiler timeout')
  if(status!==0 || (action==='test' && !/executed=1 passed=1 failed=0 skipped=0 refused=0/.test(a+b))){
    log((a+b).slice(0,500));return action+'-failed'
  }
 }
 return test?'contract-pass':'typechecked'
}
export async function translate(model:string,source:string,abi:string,test:string,base:string,context='',repair=false){
 const kt=read(join(out,'source',source))
 const visible=!!process.env.BLOOD_NATIVE
 const links:string[]=visible?JSON.parse(read(join(out,'test-inputs.json')))[source]??[]:[]
 const bundle=visible?['Required behavioral checks:',test,...links.map(f=>'--- '+f+'\n'+read(join(f.startsWith('blood/')?root:join(out,'source'),f)))].join('\n'):''
 const cachedInput=visible?getPacket(source,kt,links):undefined
 const excerpt=cachedInput?test+'\n'+cachedInput.examples:bundle.slice(0,20000)
 const evidence=visible?'\nUse read_input part tests for complete checks and linked suites. '+links.length+' linked files. Behavioral checks and test excerpts (read further pages as needed):\n' +excerpt+'\n':''
 const prompt='// Original: '+source+'\nnamespace candidate\nABI: '+abi+evidence+'\n'+(cachedInput?.interfaces??'')+'\nKotlin input:\n'+(cachedInput?.code??kt)+'\n'+context
 const id=digest(JSON.stringify([model,system,prompt,repair,visible?'tested-v3-'+digest(read(skillPath)+bundle):'pi-default-v1']))
 const dir=join(base,model,source.slice(0,-3),id.slice(0,12))
 const result=join(dir,'result.json')
 const raw=join(dir,'answer.json')
 const start=Date.now()
 let status='',usage={},error=''
 try{
  if(Buffer.byteLength(prompt)>(visible&&(model===models[0]||model===translator)?240000:14500))status='needs-split'
  else{
   if(visible)prepareReads(dir,source,links)
   save(join(dir,'source.kt'),kt)
   save(join(dir,'interfaces.txt'),abi+'\n'+context.split('Failed draft:')[0])
   save(join(dir,'tests.txt'),bundle)
   save(join(dir,'task.json'),{source,test,links,packetKey:cachedInput?.key})
   const cached=existsSync(raw) && !JSON.parse(read(raw)).legacy
   if(cached)log('Rechecking cached response')
   const response=cached?JSON.parse(read(raw)):await generate(dir,model,prompt,repair)
   save(raw,response);usage=response.usage
   log('Received',response.answer.length,'characters. Checking isolated package...')
   status=await check(dir,response.answer.replace(/\r\n/g,'\n'),source,test)
  }
 }catch(e){error=String(e);status=error.includes('Pi exit 0 length')?'needs-split':'infrastructure-error';log(error)}
 const row={source,model,status,usage,error,seconds:Math.round((Date.now()-start)/1000),id,dir}
 save(result,row);log(status,row.seconds+'s',JSON.stringify(usage).slice(0,110))
 return row
}
export async function bench(slot:number){
 const model=models[slot], rows=[]
 const files=read(join(out,'psi.tsv')).split('\n').map(x=>x.split('\t')[0])
 log('BENCHMARK',model,'| stateless Pi | model defaults | 10 files')
 for(const [key,[abi,test]] of Object.entries(cases)){
  const paths=files.filter(s=>s.endsWith('/'+key+'.kt')&&s.startsWith('core/'))
  if(paths.length!==1)throw Error('Source ambiguous: '+key)
  log('['+(rows.length+1)+'/10]',key,model)
  const row=await translate(model,paths[0],abi,test,join(out,'bench'))
  rows.push(row)
  save(join(out,'bench',model,'summary.json'),rows)
  if(rows.length>=2 && rows.slice(-2).every(r=>r.status==='infrastructure-error'))throw Error('Two Pi failures; inspect log before retry')
 }
 log('Complete:',rows.filter(x=>x.status==='contract-pass').length,'/ 10 contracts')
 return rows
}
if(import.meta.main)await bench(Number(process.argv[2]))
