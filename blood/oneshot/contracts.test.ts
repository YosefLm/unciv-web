// Original: tests/src/com/unciv/logic/MultiFilterTests.kt
import {expect,test} from 'bun:test'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {check,out,root,read} from './worker'
import {contracts,multiSource,originals} from './contracts'
import {verifyBatch} from './gate'

test('compiler-only rows cannot enter the 50-file verification',async()=>{
 await expect(verifyBatch([{source:'a.kt',sha256:null,status:'typechecked',test:'',dir:out}],out)).rejects.toThrow('Untested batch member')
})
test('the original suite actually observes candidate negation',async()=>{
 const body=read(join(root,'blood/filters/multi_filter.blood')).replace('namespace filters','namespace candidate')
 const good=mkdtempSync(join(out,'suite-pass-'))
 expect(await check(good,body,multiSource,contracts[multiSource][1])).toBe('contract-pass')
 const methods=await originals(multiSource,good)
 expect(new Set(methods).size).toBe(9)
 const bad=mkdtempSync(join(out,'suite-fail-'))
 const mutant=body.replace('else { !result }','else { result }')
 expect(mutant).not.toBe(body)
 expect(await check(bad,mutant,multiSource,contracts[multiSource][1])).toBe('test-failed')
 await expect(originals(multiSource,bad)).rejects.toThrow('MultiFilter original tests failed')
 expect(read(join(bad,'original.log'))).toContain('testNotTerm')
},300000)
