// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {existsSync,mkdirSync,mkdtempSync,utimesSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {out} from './worker'
import {compactEvidence,reviewStream,withManagerSlot} from './manager'

function chunk(delta:Record<string,string>,finish_reason:string|null=null){
 return 'data: '+JSON.stringify({choices:[{delta,finish_reason}]})+'\r\n\r\n'
}
function serve(handler:(index:number)=>Response){
 let calls=0
 const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(){return handler(++calls)}})
 return {url:'http://127.0.0.1:'+server.port,close:()=>server.stop(true),count:()=>calls}
}
function stream(parts:string[],delay:number){
 return new Response(new ReadableStream({
  async pull(controller){
   if(!parts.length)return controller.close()
   await Bun.sleep(delay)
   controller.enqueue(new TextEncoder().encode(parts.shift()!))
  }
 }),{headers:{'Content-Type':'text/event-stream'}})
}

test('active SSE streams may outlast idle limit, including split reasoning frames',async()=>{
 const success=chunk({content:'review'},'stop')
 const fixture=serve(()=>stream([...Array(5).fill(chunk({reasoning_content:'discard'})),success.slice(0,12),success.slice(12)],70))
 try{
  const answer=await reviewStream('fixture','test',{url:fixture.url,idle:320,total:3000})
  expect(answer.advice).toBe('review')
  expect(answer.elapsedMs).toBeGreaterThan(320)
  expect(answer.frames).toBe(6)
  expect(JSON.stringify(answer)).not.toContain('discard')
  expect(fixture.count()).toBe(1)
 }finally{fixture.close()}
})
test('idle stream gets one retry, incomplete output is discarded',async()=>{
 const fixture=serve(i=>i===1?stream([chunk({content:'bad'}),chunk({},'stop')],180):stream([chunk({content:'complete'},'stop')],1))
 try{
  const result=await reviewStream('fixture','test',{url:fixture.url,idle:90,backoff:1,total:1500})
  expect(result.advice).toBe('complete')
  expect(fixture.count()).toBe(2)
 }finally{fixture.close()}
})
test('manager retries transient HTTP errors only once and rejects truncated responses',async()=>{
 const fixture=serve(()=>new Response('busy',{status:503}))
 const cut=serve(()=>stream([chunk({content:'partial'},'length')],1))
 try{
  await expect(reviewStream('x','y',{url:fixture.url,backoff:1})).rejects.toThrow('HTTP 503')
  expect(fixture.count()).toBe(2)
  await expect(reviewStream('x','y',{url:cut.url})).rejects.toThrow('length')
 }finally{fixture.close();cut.close()}
})
test('manager requests serialize and release a stale slot',async()=>{
 const base=mkdtempSync(join(out,'manager-fixture-'))
 const lock=join(base,'nemo.lock')
 mkdirSync(lock)
 writeFileSync(join(lock,'owner'),'2147483646')
 utimesSync(lock,new Date(0),new Date(0))
 let active=0,peak=0
 async function run(){active++;peak=Math.max(peak,active);await Bun.sleep(25);active--}
 await Promise.all([withManagerSlot(base,run),withManagerSlot(base,run)])
 expect(peak).toBe(1)
 expect(existsSync(lock)).toBe(false)
})
test('manager rejects continuous progress beyond the hard limit',async()=>{
 const server=serve(()=>stream(Array(100).fill(chunk({reasoning_content:'discard'})),15))
 try{
  await expect(reviewStream('fixture','test',{url:server.url,total:210,idle:140,backoff:1})).rejects.toThrow('deadline')
  expect(server.count()).toBe(1)
 }finally{server.close()}
})
test('large review input is labeled as a sample and retains both ends',()=>{
 const details=JSON.stringify({abi:'a',assertions:Array.from({length:50},(_,n)=>'check '+n+' '+ 'x'.repeat(600))})
 const evidence=compactEvidence(details)
 expect(evidence).toContain('Sampled 6/50')
 expect(evidence).toContain('check 0 ')
 expect(evidence).toContain('check 49 ')
 expect(evidence.length).toBeLessThan(3000)
})

test('long reviews have a bounded extra budget independent of diagnostics',async()=>{
 const {reviewLimits}=await import('./manager')
 expect(reviewLimits('Judge the entire port against Kotlin')).toEqual({maxTokens:12288,total:1200000})
 expect(reviewLimits('Diagnose this failed candidate')).toEqual({maxTokens:8192,total:600000})
})
