// Original: web/BUILDING.md
import {join,resolve,dirname} from 'node:path'
import {mkdirSync,writeFileSync,readFileSync,renameSync,existsSync,readdirSync} from 'node:fs'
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
const system=read(join(import.meta.dir,'handoff.md')).trim()
const stamp=()=>new Date().toLocaleTimeString()
export const log=(...args:any[])=>{if(!process.env.BLOOD_NATIVE)console.log(stamp(),...args)}
export async function generate(dir:string,model:string,prompt:string,repair=false){
 const tools=repair?['--no-builtin-tools','-e',join(import.meta.dir,'tools.ts'),'--tools','read_input,blood_check,blood_test']:['--no-tools']
 const instructions=repair?system.replace('No tools.', 'Use read_input for the assigned source or interfaces and blood_check or blood_test for feedback. Max 3 check calls.'):system
 const config=process.env.BLOOD_NATIVE?join(out,'native-'+process.env.BLOOD_NATIVE):join(dir,'config')
 save(join(config,'models.json'),{providers:{unciv:{baseUrl:'http://10.1.0.9:4000/v1',api:'openai-completions',apiKey:'local',models:[{id:model,name:model,contextWindow:32768,maxTokens:8192,compat:{supportsDeveloperRole:false,supportsStore:false}}]}}})
 save(join(dir,'input.txt'),prompt)
 if(process.env.BLOOD_NATIVE){
  const target=join(dir,'native-'+crypto.randomUUID()+'.json')
  const task='Muse '+process.env.BLOOD_NATIVE+' | '+(repair?'Repair ':'Translate ')+(prompt.match(/Original: ([^\r\n]+)/)?.[1]??'Kotlin declarations')
  save(join(dir,'instructions.txt'),instructions)
  const args=['pi','--agent-dir',config,...tools,'--no-extensions','-e',join(import.meta.dir,'native.ts'),'--no-context-files','--no-skills','--no-session','--no-prompt-templates','--no-themes','--provider','unciv','--model',model,'--name',task,'--system-prompt',join(dir,'instructions.txt'),'@input.txt',task]
  const child=Bun.spawn(args,{cwd:dir,env:{...process.env,BLOOD_TOOL:join(import.meta.dir,'toolcheck.ts'),BLOOD_RESPONSE:target,BLOOD_TASK:task},stdin:'inherit',stdout:'inherit',stderr:'inherit'})
  const timeout=setTimeout(()=>child.kill(),900000)
  const exit=await child.exited
  clearTimeout(timeout)
  if(!existsSync(target))throw Error('Native Pi closed without response, exit '+exit)
  const response=JSON.parse(read(target))
  if(response.reason!=='stop'||!response.answer.trim())throw Error('Pi exit '+exit+' '+response.reason+' '+(response.error??'').slice(0,180))
  return {answer:response.answer,usage:response.usage}
 }
 const proc=Bun.spawn(['pi','--agent-dir',config,...tools,'--no-extensions','--no-context-files','--no-skills','--no-session','--no-prompt-templates','--no-themes','--provider','unciv','--model',model,'--mode','json','--system-prompt',instructions,'-p','@input.txt','Translate this file.'],{cwd:dir,env:{...process.env,BLOOD_TOOL:join(import.meta.dir,'toolcheck.ts')},stdout:'pipe',stderr:'pipe',stdin:'ignore'})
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
 if(!code||/^BLOCKED/i.test(code))return 'blocked'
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
    if(!test)log((a+b).slice(0,280));return action+'-failed'
  }
 }
 return test?'contract-pass':'typechecked'
}
export async function translate(model:string,source:string,abi:string,test:string,base:string,context='',repair=false){
 const kt=read(join(out,'source',source))
 const prompt='// Original: '+source+'\nnamespace candidate\nABI: '+abi+'\n'+context+'\nKotlin input:\n'+kt
 const id=digest(JSON.stringify([model,system,prompt,repair,'pi-default-v1']))
 const dir=join(base,model,source.slice(0,-3),id.slice(0,12))
 const result=join(dir,'result.json')
 const raw=join(dir,'answer.json')
 const start=Date.now()
 let status='',usage={},error=''
 try{
  if(Buffer.byteLength(prompt)>14500)status='needs-split'
  else{
   save(join(dir,'source.kt'),kt)
   save(join(dir,'interfaces.txt'),abi+'\n'+context.split('Failed draft:')[0])
   save(join(dir,'task.json'),{source,test})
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
