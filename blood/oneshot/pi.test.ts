// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {save} from './worker'
test('installed Pi exposes exactly three scoped repair tools to a loopback provider',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'blood-pi-'))
 let names:string[]=[]
 const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
  const body:any=await req.json()
  names=(body.tools??[]).map((t:any)=>t.function.name).sort()
  const chunk={id:'fixture',object:'chat.completion.chunk',created:1,model:'fixture',choices:[{index:0,delta:{role:'assistant',content:'OK'},finish_reason:'stop'}]}
  return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
 }})
 try{
 save(join(dir,'models.json'),{providers:{mock:{baseUrl:'http://127.0.0.1:'+server.port+'/v1',api:'openai-completions',apiKey:'fixture',models:[{id:'fixture',name:'fixture',contextWindow:32768,maxTokens:8192}]}}})
 const proc=Bun.spawn(['pi','--agent-dir',dir,'--no-builtin-tools','-e',join(import.meta.dir,'tools.ts'),'--tools','read_input,blood_check,blood_test','--no-extensions','--no-context-files','--no-skills','--no-session','--provider','mock','--model','fixture','-p','Reply OK'],{cwd:dir,stdin:'ignore',stdout:'pipe',stderr:'pipe',timeout:20000})
 const [status,err]=await Promise.all([proc.exited,new Response(proc.stderr).text()])
 expect(status,err).toBe(0)
 expect(names).toEqual(['blood_check','blood_test','read_input'])
 }finally{server.stop(true);rmSync(dir,{recursive:true,force:true})}
},30000)
