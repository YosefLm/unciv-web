// Original: core/src/com/unciv/utils/StringExtensions.kt
import {test,expect} from 'bun:test'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {out} from './worker'
import {parse,exercise} from './code-job'
import {stringPort} from './string-port'
const draft={...stringPort,before:'units > 36',after:'units >= 36',test:[
 'assert is_uuid("01234567-89ab-cdef-0123-456789abcdef")',
 'assert is_uuid("1-2-3-4-5")',
 'assert !is_uuid("")',
 'assert !is_uuid("g-2-3-4-5")'
].join('\n')}
const {source}=draft
test('reject invalid references, repeated checks and empty mutations',()=>{
 for(const patch of [{after:draft.before},{test:'assert true\n'.repeat(4)},{code:'namespace candidate'}])
  expect(()=>parse(source,JSON.stringify({...draft,...patch}))).toThrow()
})
test('real UUID baseline passes and compiled boundary mutation fails',async()=>{
 await exercise(source,JSON.stringify(draft),mkdtempSync(join(out,'uuid-validation-')))
},120000)

test('quoted test domains and header names are data, declarations remain forbidden',()=>{
 const value={...draft,test:'let host = "example.test"\nlet header = "X-Test"\n'+draft.test}
 expect(parse(source,JSON.stringify(value)).test).toContain('example.test')
 expect(()=>parse(source,JSON.stringify({...value,test:value.test+'\ntest "escape" {}'}))).toThrow()
})
