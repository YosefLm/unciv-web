// Original: tests/src/com/unciv/logic/SerializationTests.kt
// Original: tests/src/com/unciv/ui/CivilopediaHistoryTests.kt
// Original: tests/src/com/unciv/models/UncivSoundTest.kt
import {expect,test} from 'bun:test'
import {join} from 'node:path'
import {mkdtempSync} from 'node:fs'
import {check,read,out} from './worker'
import {originalPorts,runOriginal} from './original-suites'

for(const port of originalPorts){
 const isCounter=port.source.endsWith('/Counter.kt')
 const isSound=port.source.endsWith('/UncivSound.kt')
 const [before,after]=isSound
  ?['SOUND_COIN,','SOUND_CLICK,']
  :isCounter
  ?['result.put(key, value)','result.put(key, value + 1)']
  :['MAX_DEPTH: u64 = 50','MAX_DEPTH: u64 = 49']
 test('original method replay detects candidate-only mutation for '+port.source,async()=>{
  const dir=mkdtempSync(join(out,'original-probe-'))
  const code=port.code
  expect(await check(dir,code,port.source,port.test)).toBe('contract-pass')
  const ids=await runOriginal(port.source,dir)
  expect(new Set(ids).size).toBe(isCounter||isSound?1:15)
  const mutant=join(dir,'mutant')
  expect(code.split(before).length).toBe(2)
  // Both faults pass the smoke contract. Only the ported suite exercises them.
  expect(await check(mutant,code.replace(before,after),port.source,port.test)).toBe('contract-pass')
  await expect(runOriginal(port.source,mutant)).rejects.toThrow('VM suite failed')
  const log=read(join(mutant,'original.log'))
  expect(log).toContain('assertion_failed')
  expect(log).toContain(isSound?'built in sound registry matches companion sound properties and order':isCounter?'String counters serialize in insertion order and round trip':'capacityIncludesCurrentAndForwardEntries')
 },240000)
}
