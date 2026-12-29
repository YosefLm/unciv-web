// Original: buildSrc/src/main/kotlin/BuildConfig.kt
import {test,expect} from 'bun:test'
import {cpSync,mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {check,digest,out,read,root,save} from './worker'
import {configSource,contracts} from './contracts'

test('isolated suite replays exact tests and rejects stale, redirected and altered candidates',async()=>{
 const stage=mkdtempSync(join(out,'persist-'))
 for(const item of ['blood/oneshot','blood/rules','blood/queue','blood/counter','blood/civilopedia','web/build/oneshot/0e86d086/source/tests/src','core/src/com/unciv/utils/LongPriorityQueue.kt','core/src/com/unciv/models/UncivSound.kt','core/src/com/unciv/models/Counter.kt','core/src/com/unciv/ui/screens/civilopediascreen/CivilopediaHistory.kt',configSource,'core/src/com/unciv/models/TutorialTrigger.kt']){
  cpSync(join(root,item),join(stage,item),{recursive:true})
 }
 const work=join(stage,'web/build/oneshot/0e86d086','check')
 const body=read(join(root,'blood/rules/build_config.blood')).replace('namespace rules','namespace candidate')
 const test=contracts[configSource][1]
 expect(await check(work,body,configSource,test)).toBe('contract-pass')
 const candidate=read(join(work,'pkg/candidate.blood'))
 const row={dir:work,source:configSource,sha256:digest(candidate),status:'contract-pass',test,methods:[]}
 const {integrate,runSuite,verifiedReceipt}=await import(join(stage,'blood/oneshot/integrate.ts'))
 await expect(integrate({...row,dir:root})).rejects.toThrow('Invalid package path')
 await expect(integrate({...row,status:'typechecked'})).rejects.toThrow('Unverified')
 await expect(integrate({...row,source:'../file.kt'})).rejects.toThrow('Invalid original')
 await expect(integrate({...row,sha256:'bad'})).rejects.toThrow('hash mismatch')
 await expect(integrate({...row,test:'assert true'})).rejects.toThrow('assertions')
 const dest=await integrate(row)
 expect(await integrate(row)).toBe(dest)
 expect(verifiedReceipt(row)).toBe(true)
 expect(verifiedReceipt({...row,test:'changed'})).toBe(false)
 expect(await runSuite()).toEqual({packages:1,storedMethods:0,standalone:4,standaloneMethods:21,originalMethods:21})
 const path=join(dest,'candidate.blood')
 expect(read(path)).toBe(candidate)
 save(path,candidate+'// changed\n')
 expect(verifiedReceipt(row)).toBe(false)
 await expect(runSuite()).rejects.toThrow('hash mismatch')
 await expect(integrate(row)).rejects.toThrow('hash mismatch')
 expect(read(path)).toBe(candidate+'// changed\n')
},120000)
