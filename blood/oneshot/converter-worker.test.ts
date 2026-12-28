// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {join} from 'node:path'
import {mkdtempSync} from 'node:fs'
import {out,digest,save} from './worker'
import {nextJob,validate} from './converter-worker'
test('scope compiler output to a single typed template',()=>{
 const json=(template:string)=>JSON.stringify({template})
 expect(validate('Enum',json('pub enum $name { $entries }'))).toContain('$entries')
 expect(validate('Int',json('pub const $name: i32 = $value'))).toContain('i32')
 for(const t of ['pub const $name: i64 = $value','pub const $name: i32 = 0','pub const $name: i32 = $value\npub fn f() {}']){
  expect(()=>validate('Int',json(t))).toThrow()
 }
 expect(()=>validate('Unknown',json('pub const $name: undefined = $value'))).toThrow()
})

test('resorting PSI blockers cannot move a job or replay a draft in another slot',()=>{
 const dir=mkdtempSync(join(out,'partition-'))
 const jobs=Array.from({length:40},(_,i)=>({kind:'Property',path:i+'.kt'}))
 for(const job of jobs){
  const id=digest(JSON.stringify(job))
  const slot=nextJob([job],0,dir)?0:1
  expect(nextJob([job],1-slot,dir)).toBeUndefined()
  expect(nextJob([job],slot,dir)).toEqual(job)
  save(join(dir,'slot-'+(1-slot),id+'.json'+(slot?'.held':'')),{})
  expect(nextJob([job],slot,dir)).toBeUndefined()
 }
 for(const slot of [0,1])expect(nextJob(jobs.reverse(),slot,dir)).toBeUndefined()
})
