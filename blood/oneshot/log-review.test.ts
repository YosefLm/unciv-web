// Original: core/src/com/unciv/utils/Log.kt
import {test,expect} from 'bun:test'
import {logSource,logSections,reviewLog} from './log-review'
const kt=await Bun.file(logSource).text()
const p={abi:'host',test:'all assertions',before:'a',after:'b',code:'filter\npub struct BackendState {}'}
test('Log slices retain every Kotlin line and Blood byte',async()=>{
 const sections=logSections(kt,p)
 expect(sections.length).toBe(2)
 expect(sections.map(x=>x.code).join('')).toBe(p.code)
 expect(kt.split('\n').every(line=>sections.some(x=>x.kt.includes(line)))).toBe(true)
 let calls=0
 const reviewed=await reviewLog(kt,p,async(_,data)=>{
  expect(JSON.parse(data)).not.toHaveProperty('after')
  expect(JSON.parse(data).test).toBe(p.test)
  calls++
  return 'ACCEPT'
 })
 expect(calls).toBe(2)
 expect(reviewed).toBe(true)
 expect(await reviewLog(kt,{...p,code:"unsplit"},async()=>"ACCEPT")).toBe(false)
})
test('Log rejects failed or unavailable section reviews',async()=>{
 for(const answer of ['','REJECT defect','ACCEPT with caveats']){
  let calls=0
  await expect(reviewLog(kt,p,async()=>++calls===1?'ACCEPT':answer)).rejects.toThrow()
  expect(calls).toBe(2)
 }
})
