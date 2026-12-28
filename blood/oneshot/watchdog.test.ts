// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {join,relative} from 'node:path'
import {existsSync,mkdtempSync,utimesSync,cpSync,readdirSync} from 'node:fs'
import {question,reserve} from './escalate'
import {atPrompt,activityTracker,decide,releaseDead,launch} from './watchdog'
import {read,save,root,out,models,check} from './worker'
import {validateVectors,fixed,runMovement,fixedBody} from './coverage'

test('dead locks are reclaimed without stealing a live slot or treating a new lock as abandoned',()=>{
 const dir=mkdtempSync(join(out,'lease-'))
 for(const [item,pid] of [['scheduler',123],['gate-50',456],['gate-100',123]] as const){
  const d=join(dir,item+'.lock')
  save(join(d,'pid'),String(pid))
  if(item!=='gate-100')utimesSync(d,new Date(0),new Date(0))
 }
 releaseDead(dir,pid=>pid===456)
 expect(existsSync(join(dir,'scheduler.lock'))).toBe(false)
 expect(existsSync(join(dir,'gate-50.lock'))).toBe(true)
 expect(existsSync(join(dir,'gate-100.lock'))).toBe(true)
 const worker={name:'bun.exe',parent:1,id:2,cmd:'bun blood/oneshot/continuous.ts 0',age:70}
 const pi={name:'pi.exe',parent:2,id:3,cmd:'pi '+join(out,'native-0')+' -e oneshot\\pi.ts',age:60}
 const prompt='PS '+root+'>'
 const stale='old\n'+prompt+' \nold screen'
 expect(atPrompt(stale,'pwsh '+(prompt.length+1)+' 1')).toBe(true)
 expect(atPrompt(stale,'pwsh '+(prompt.length+1)+' 2')).toBe(false)
 expect(atPrompt(stale,'node '+(prompt.length+1)+' 1')).toBe(false)
 expect(atPrompt(stale,'pwsh 0 1')).toBe(false)
 const observe=activityTracker()
 const pane='progress\n1\n2\n3\n4\n5'
 expect(observe(0,3,pane,0)).toBe(0)
 expect(observe(0,3,pane+'spinner',721000)).toBe(721)
 expect(observe(0,3,'new '+pane,722000)).toBe(0)
 expect(observe(0,4,'new '+pane,1612000)).toBe(0)
 expect(decide([worker],0)).toBe('controller only')
 expect(decide([{...pi,name:'node.exe',age:2300}],0)).toBe('timeout')
 expect(decide([worker,pi],0)).toBe('running')
 expect(decide([worker,{...worker,cmd:'bun fixture/blood/oneshot/continuous.ts 0'}],0)).toBe('controller only')
 expect(decide([worker,worker],0)).toBe('duplicate')
 expect(decide([pi],0)).toBe('draining')
 expect(decide([pi],0,30)).toBe('timeout')
 expect(decide([],0)).toBe('restart')
 expect(()=>validateVectors('[[1,30],[2,60],[-1,30],[3,90]]')).toThrow()
})

test('isolated psmux restart, actual Pi, a failed VM assertion, repair and next source',async()=>{
 const stage=mkdtempSync(join(out,'e2e-'))
 const session='blood-smoke-'+process.pid
 const copy=join(stage,'blood/oneshot')
 cpSync(join(root,'blood/oneshot'),copy,{recursive:true,filter:path=>!path.endsWith('.test.ts')})
 cpSync(join(root,'blood/rules'),join(stage,'blood/rules'),{recursive:true})
 const work=join(stage,'web/build/oneshot/0e86d086')
 const trigger='core/src/com/unciv/models/TutorialTrigger.kt'
 save(join(stage,trigger),read(join(root,trigger)))
 save(join(stage,'web/build/blood-docs-0.0.25.json'),{'docs/guide/testing.md':'Blood test fixture'})
 const a='buildSrc/src/main/kotlin/BuildConfig.kt'
 const b='core/src/com/unciv/Constants.kt'
 const c='core/src/com/unciv/logic/multiplayer/apiv2/Conf.kt'
 const reference=read(join(root,'blood/multiplayer_config/multiplayer_config.blood')).replace('namespace multiplayer_config','namespace candidate')
 const abi=Array.from(reference.matchAll(/pub const (\w+): (\w+) = (.*?);/g),m=>({name:m[1],type:m[2],value:JSON.parse(m[3])}))
 expect(abi.length).toBe(8)
 const proposal=JSON.stringify({abi,assertions:abi.map(x=>'assert '+x.name+' == '+JSON.stringify(x.value))})
 const jobs=Array.from({length:850},(_,i)=>({path:[a,b,c][i]??'unused'+i+'.kt',deps:i===1?[a]:[],external:[],status:i<3?'unstarted':'standalone translation',group:i,bytes:200}))
 save(join(work,'plan.json'),jobs)
 save(join(work,'test-inputs.json'),{})
 for(const source of [a,b,c])save(join(work,'source',source),read(join(out,'source',source)))
 save(join(work,'seed/answer.json'),{})
 for(const m of models)save(join(work,'bench',m,'summary.json'),jobs.slice(0,10).map(x=>({source:x.path,dir:join(work,'seed'),status:m===models[0]?'contract-pass':'check-failed'})))
 const calls:string[]=[]
 const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
  const prompt=JSON.stringify((await req.json() as any).messages)
  const source=prompt.includes(c)?c:prompt.includes(a)?a:b
  calls.push(source)
  let answer=read(join(root,'blood/rules',source===a?'build_config.blood':'constants.blood')).replace('namespace rules','namespace candidate')
  if(source===c)answer=prompt.includes('Return only JSON with keys abi')?proposal:reference
  if(calls.length===1)answer=answer.replace('1293','1294')
  const chunk={id:'x',object:'chat.completion.chunk',created:1,model:models[0],choices:[{index:0,delta:{role:'assistant',content:answer},finish_reason:'stop'}]}
  return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
 }})
 save(join(copy,'manager.ts'),'export async function advise(){return "Correct the invalid app code"}')
 const worker=join(copy,'worker.ts')
 const mockWorker=read(worker).replace('http://10.1.0.9:4000','http://127.0.0.1:'+server.port)
 expect(mockWorker).toContain('http://127.0.0.1:'+server.port+'/v1')
 expect(mockWorker).not.toContain('127.0.0.1:8090')
 save(worker,mockWorker)
 // Exercise the legacy ledger only inside the isolated mock. Production starts the converter.
 const controller=join(copy,'continuous.ts')
 const legacy=read(controller).replace(/try\{await \(await import\("\.\/converter-worker"\).*?\}finally/, 'try{await run(slot)}finally')
 expect(legacy).toContain('try{await run(slot)}finally')
 save(controller,legacy)
 const config=join(work,'native-0')
 const bin=join(out,'native-0/bin')
 if(existsSync(bin))cpSync(bin,join(config,'bin'),{recursive:true})
 const ledger=join(work,'tested',models[0],'verified.json')
 const mux=(...args:string[])=>Bun.spawnSync(['psmux',...args],{windowsHide:true})
 try{
  expect(launch(session,'bun -e "process.exit(37)"')).toBe(true)
  await Bun.sleep(2500)
  expect(launch(session,'bun '+relative(root,join(copy,'continuous.ts'))+' 0')).toBe(true)
  for(let i=0;i<140;i++){
   if(existsSync(ledger)&&JSON.parse(read(ledger)).length===3)break
   await Bun.sleep(1000)
  }
  expect(calls).toEqual([a,a,b,c,c])
  expect(readdirSync(join(stage,'blood/candidate_suite')).filter(f=>!f.startsWith('.')).length).toBe(3)
  expect(JSON.parse(read(ledger)).map((r:any)=>r.status)).toEqual(['contract-pass','contract-pass','contract-pass'])
  expect(read(join(stage,'progress.md'))).toContain('Validated proposal and rejected mutant')
  expect(JSON.parse(read(join(work,'tested',models[0],'needs-coverage.json')))).toEqual([])
  expect(read(join(stage,'progress.md'))).toContain('test-failed')
 }finally{
  mux('kill-session','-t',session)
  server.stop(true)
 }
},170000)

test('movement vectors must detect an arithmetic mutation and match all original methods',async()=>{
 const dir=mkdtempSync(join(out,'movement-validation-'))
 const test=validateVectors('[[0,0],[2,60],[-5,-150],[7,210]]')
 const body=fixedBody()
 expect(await check(dir,body,fixed,test)).toBe('contract-pass')
 expect((await runMovement(dir)).length).toBe(12)
 expect(await check(join(dir,'changed'),body.replace('value * BASE','value + BASE'),fixed,test)).toBe('test-failed')
},180000)

test('escalation requires a clear manager request and a rolling budget',()=>{
 const dir=mkdtempSync(join(out,'budget-test-'))
 expect(question('LOCAL')).toBe('')
 expect(question('ASK_CODEX: Who owns this slice?')).toBe('Who owns this slice?')
 expect(question('ASK_CODEX: malformed\nsecond line')).toBe('')
 expect(reserve(dir,'A',1000)).toBe(true)
 expect(reserve(dir,'A',1100)).toBe(false)
 expect(reserve(dir,'B',1200)).toBe(true)
 expect(reserve(dir,'C',1300)).toBe(false)
 expect(reserve(dir,'C',86401001)).toBe(true)
})
