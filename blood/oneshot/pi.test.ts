// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {nativeArgs,check,out,read,save,skillPath,digest} from './worker'
test('installed Pi exposes exactly three scoped repair tools to a loopback provider',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'blood-pi-'))
 const source='drill/'+crypto.randomUUID()+'.kt'
 const tip='fixture advice '+crypto.randomUUID()
 const adviceFile=join(out,'escalations',digest(source)+'.advice.json')
 let names:string[]=[],sent=''
 const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
  const body:any=await req.json()
  sent=JSON.stringify(body.messages)
  names=(body.tools??[]).map((t:any)=>t.function.name).sort()
  const chunk={id:'fixture',object:'chat.completion.chunk',created:1,model:'fixture',choices:[{index:0,delta:{role:'assistant',content:'OK'},finish_reason:'stop'}]}
  return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
 }})
 try{
 save(join(dir,'models.json'),{providers:{mock:{baseUrl:'http://127.0.0.1:'+server.port+'/v1',api:'openai-completions',apiKey:'fixture',models:[{id:'fixture',name:'fixture',contextWindow:32768,maxTokens:8192}]}}})
 save(join(dir,'task.json'),{source:'Example.kt',test:''})
 save(join(dir,'input.txt'),'// Original: Example.kt')
 save(adviceFile,{source,advice:tip,time:Date.now()})
 const response=join(dir,'result.json')
 const proc=Bun.spawn([...nativeArgs(dir,'mock/fixture','Translate Example.kt').slice(0,-2),'-p','@input.txt','Translate Example.kt'],{cwd:dir,env:{...process.env,BLOOD_RESPONSE:response,BLOOD_TASK:'Muse fixture | Repair '+source},stdin:'ignore',stdout:'pipe',stderr:'pipe',timeout:20000})
 const [status,err]=await Promise.all([proc.exited,new Response(proc.stderr).text()])
 expect(status,err).toBe(0)
 expect(sent).toContain('pub fn wrapped_sum')
 expect(sent).toContain('Original: Example.kt')
 expect(sent).toContain(tip)
 expect(JSON.parse(read(response+'.skill.json')).adviceHash).toBe(digest(tip))
 expect(JSON.parse(read(response)).skillHash).toBe(digest(read(skillPath)))
 expect(names).toEqual(['blood_check','blood_test','read_input'])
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
