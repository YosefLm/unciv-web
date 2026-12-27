// Original: tests/build.gradle.kts
import {expect,test} from 'bun:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {splitDraft} from './split'
test('real Kotlin PSI preserves complete functions, checks coverage and resumes cached chunks',async()=>{
 const base=mkdtempSync(join(tmpdir(),'blood-split-'))
 const kt='class A {\r\n val s=""" } 😅 """\r\n'+[1,2].map(i=>'fun f'+i+'(): Int { /*'+'x'.repeat(8200)+'*/ fun local() = 1\n return local() }').join('\r\n')+'\r\n}'
 const header='// Original: A.kt\nnamespace candidate\n'
 const seen:string[]=[]
 let incomplete=true
 const request=async (_:string,model:string,prompt:string)=>{
  seen.push(prompt)
  const id=prompt.match(/^\/\/ Unit (\d+)$/m)?.[1]
  const answer=header+(!id?'pub struct A { s: str }':id==='2'&&incomplete?'':'// Unit '+id+'\npub fn A.f'+id+'(self: A) -> i32 { 1 }')
  return {answer,usage:{}}
 }
 try{
  const run=()=>splitDraft('test','A.kt',kt,'',base,request)
  expect(await run()).toStartWith('BLOCKED')
  expect(seen.length).toBe(3)
  expect(seen[0]).toContain('😅')
  expect(seen[1]).toContain('return local() }')
  expect(seen.every(s=>Buffer.byteLength(s)<=14500)).toBe(true)
  incomplete=false
  const draft=await run()
  expect(seen.length).toBe(4)
  expect(draft.match(/namespace candidate/g)).toHaveLength(1)
  expect(draft).toContain('A.f2')
  expect(await splitDraft('test','A.kt','fun f() { /*'+'x'.repeat(15000)+'*/ }','',base,request)).toStartWith('BLOCKED')
  expect(seen.length).toBe(4)
 }finally{rmSync(base,{recursive:true,force:true})}
},60000)
