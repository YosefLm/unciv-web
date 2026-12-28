// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {shared,museDocs} from './prefix'
import {nativeArgs,check,out,read,save,skillPath,digest} from './worker'
for(const coverage of [false,true])test('installed Pi runs Code Mode with scoped '+(coverage?'coverage':'repair')+' tools',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'blood-pi-'))
 const source='drill/'+crypto.randomUUID()+'.kt'
 const modelId=coverage?'muse-glimmer-1.5-30b':'fixture'
 const tip='fixture advice '+crypto.randomUUID()
 const adviceFile=join(out,'escalations',digest(source)+'.advice.json')
 let names:string[]=[],sent=''
 const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
  const body:any=await req.json()
  sent=JSON.stringify(body.messages)
  names=(body.tools??[]).map((t:any)=>t.function.name).sort()
  const first=!body.messages.some((m:any)=>m.role==='tool')
  const script='return await tools.read_input({part:"docs",name:"std/os/net.blood",query:"fn"})'
  const delta=first?{role:'assistant',tool_calls:[{index:0,id:'call_test',type:'function',function:{name:'codemode',arguments:JSON.stringify({code:script})}}]}:{role:'assistant',content:'OK'}
  const chunk={id:'fixture',object:'chat.completion.chunk',created:1,model:'fixture',choices:[{index:0,delta,finish_reason:first?'tool_calls':'stop'}]}
  return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
 }})
 try{
 save(join(dir,'models.json'),{providers:{mock:{baseUrl:'http://127.0.0.1:'+server.port+'/v1',api:'openai-completions',apiKey:'fixture',models:[{id:modelId,name:'fixture',contextWindow:coverage?1048576:32768,maxTokens:8192}]}}})
 if(coverage)save(join(dir,'coverage.txt'),'coverage')
 else save(join(dir,'task.json'),{source:'Example.kt',test:''})
 save(join(dir,'input.txt'),'// Original: Example.kt')
 save(adviceFile,{source,advice:tip,time:Date.now()})
 const response=join(dir,'result.json')
 const proc=Bun.spawn([...nativeArgs(dir,'mock/'+modelId,'Translate Example.kt').slice(0,-2),'-p','@input.txt','Translate Example.kt'],{cwd:dir,env:{...process.env,BLOOD_COVERAGE:coverage?'1':'',BLOOD_RESPONSE:response,BLOOD_TASK:'Muse fixture | Repair '+source},stdin:'ignore',stdout:'pipe',stderr:'pipe',timeout:20000})
 const [status,err]=await Promise.all([proc.exited,new Response(proc.stderr).text()])
 expect(status,err).toBe(0)

 expect(JSON.parse(sent)[0].content.startsWith(coverage?museDocs():shared())).toBe(true)
 expect(JSON.parse(sent).some((m:any)=>m.role==='tool'&&JSON.stringify(m.content).includes('std/os/net.blood:'))).toBe(true)
 expect(sent).toContain('pub fn wrapped_sum')
 expect(sent).toContain('Original: Example.kt')
 if(!coverage)expect(sent).toContain(tip)
 if(!coverage)expect(JSON.parse(read(response+'.skill.json')).adviceHash).toBe(digest(tip))
 expect(JSON.parse(read(response)).skillHash).toBe(digest(read(skillPath)))
 expect(names).toEqual(coverage?['codemode','read_input']:['blood_check','blood_test','codemode','read_input'])
 }finally{server.stop(true);rmSync(adviceFile,{force:true});rmSync(dir,{recursive:true,force:true})}
},30000)

test('the Blood examples in the Pi skill compile and run',async()=>{
 const code=read(skillPath).split('```blood').slice(1).map(x=>x.split('```')[0]).join('\n')
 const dir=mkdtempSync(join(out,'skill-test-'))
 const status=await check(dir,code,'core/src/com/unciv/logic/MultiFilter.kt',[
  'let values = terms("A} {B")','assert values.len() == 2',
  'assert accepts("A", { x => x == "A" })',
  'let .Some(v) = first_value(values) else { assert false; return }',
  'assert v == "A"', 'assert wrapped_sum(9, -3) == 6',
  'let .Some(n) = integer_prefix(" 42.9 ") else { assert false; return }',
  'assert n == 42','assert integer_prefix("invalid") is .None',
  'assert starts_digit("9a")','assert !starts_digit("")','assert !starts_digit("A")',
  'let units = utf16_units("A\u{1F600}")','assert units.len() == 3',
  'assert units[0] == 65 && units[1] == 55357 && units[2] == 56832',
  'let parts = inner_terms("{ab} {cd}")','assert parts.len() == 2',
  'assert parts[0] == "ab" && parts[1] == "cd"',
  'assert Mode.Active.active()','assert !Mode.Idle.active()'
 ].join('\n'))
 expect(status).toBe('contract-pass')
},90000)
