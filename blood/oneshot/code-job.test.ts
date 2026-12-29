// Original: core/src/com/unciv/utils/StringExtensions.kt
import {test,expect} from 'bun:test'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {digest,out} from './worker'
import {retainDraft,repairFeedback,unmergedRepair,logRepairData,generationFailure,parse,exercise,replayFormatFailure,appendLogRepair} from './code-job'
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

// Original: core/src/com/unciv/utils/Log.kt
test('lazy resolver clone argument is preserved exactly and no block is permitted',()=>{
 const callback='let result = Log.errorf(log, tag, msg, args, { key => key.clone() }, "main", "now")'
 const encode=(line:string)=>JSON.stringify({...draft,test:line+'\n'+draft.test})
 expect(parse(source,encode(callback)).test).toBe(callback+'\n'+draft.test)
 for(const body of ['key => other.clone()', 'key => key.clone(); return', 'key => { key.clone() }',
          'key => fail()', 'key => key.clone() } test "escape" {', 'key => key.clone()\nreturn'])
  expect(()=>parse(source,encode(callback.replace('key => key.clone()',body)))).toThrow()
 expect(()=>parse(source,JSON.stringify({...draft,test:callback}))).toThrow()
})
test('only matching parser refusals may reuse a newly accepted response',()=>{
 const prev={source,key:'k',provider:'nemo',answer:JSON.stringify(draft),retry:'Error: Use only straight-line lets and assertions'}
 expect(replayFormatFailure(source,'nemo','k',prev)).toBe(true)
 for(const patch of [{retry:'Error: test-failed'},{retry:'Error: Review: REJECT'},{key:'changed'},
     {source:'other'},{provider:'another'},{answer:'not JSON'}])
  expect(replayFormatFailure(source,'nemo','k',{...prev,...patch})).toBe(false)
})

test('a bounded same-source repair preserves all old assertions and the chosen mutation',()=>{
 const file='core/src/com/unciv/utils/Log.kt'
 // Synthetic surface for exercising patch assembly only. The job runs both VM builds.
 const base={abi:'surface fixture',code:[
  '// Original: '+file,'namespace candidate',
  'pub fn should_log(release: bool, only_log: str) -> bool { !release }',
  'pub fn debug(lazy: str) {}','pub fn error_throwable(stack_trace: str) {}',
  'pub fn soft_require() {}','pub fn system_info() {}','pub fn suffix() {}',
  'pub const FILTERS: str = "Battle Music Sounds Translations WorkerAutomation assignRegions RoadBetweenCitiesAutomation StageMouseOverDebug DiplomacyAutomation"',
 ].join('\n'),test:draft.test,before:'!release',after:'release'}
 const patch={abi:'caller',code:'pub fn caller(first_non_log_frame: str) -> str { first_non_log_frame.clone() }',
  test:'assert caller("A") == "A"',before:base.before,after:base.after}
 const merged=JSON.parse(appendLogRepair(file,base,JSON.stringify(patch)))
 expect(merged.code).toBe(base.code+'\n\n'+patch.code)
 expect(merged.test).toBe(base.test+'\n'+patch.test)
 expect(merged.before).toBe(base.before)
 for(const problem of [{before:'other'},{after:'other'},{code:'pub fn unrelated() {}'},
   {test:'assert true\nreturn'},{code:patch.code.repeat(100)}]){
   expect(()=>appendLogRepair(file,base,JSON.stringify({...patch,...problem}))).toThrow()
 }
 expect(()=>appendLogRepair(source,base,JSON.stringify(patch))).toThrow()
})

test('provider interruptions do not replace repair diagnostics',()=>{
 for(const msg of ['Pi exit 0 length','Pi exit 0 error Connection error','Pi request timed out after 30 minutes','Native Pi closed without response, exit 1'])
  expect(generationFailure('Error: '+msg)).toBe(true)
 for(const msg of ['Log.kt incomplete','test-failed','Review: reject','Missing dependency: Pi exit 0'])
  expect(generationFailure('Error: '+msg)).toBe(false)
})

// Original: core/src/com/unciv/utils/Log.kt
test('append-only repair receives exact caller logic, declarations and original mutation',()=>{
 const kt='unrelated\nprivate fun getTag(): Tag {\n caller\n}\nprivate fun removeAnonymousSuffix(x:String)=x'
 const base={abi:'Log',code:'pub struct Tag { pub name: str }\npub fn tag() -> Tag { secret }',test:'assert preserved',before:'a',after:'b'}
 const data=logRepairData(kt,base,'missing caller')
 expect(data.kotlinExcerpt).toBe(kt.slice(10))
 expect(data.existingAPI).toBe('pub struct Tag { pub name: str }\npub fn tag() -> Tag')
 expect(data.before).toBe(base.before)
 expect(data.after).toBe(base.after)
 expect(logRepairData('changed',base,'error').base).toEqual(base)
})

test('a rejected patch must not be counted as a merged repair',()=>{
 const incremental={baseHash:digest('original')}
 expect(unmergedRepair({incremental,answer:'original'})).toBe(true)
 expect(unmergedRepair({incremental,answer:'original + patch'})).toBe(false)
 expect(unmergedRepair({answer:'original'})).toBe(false)
})

// Original: buildSrc/src/main/kotlin/AndroidImagePacker.kt
test('packer fixture repair preserves the tail of a large test and spells out the parser constraints',()=>{
 const body='x'.repeat(19000)+'last assertion'
 const error='Error: Use only straight-line lets and assertions'
 const feedback=repairFeedback('buildSrc/src/main/kotlin/AndroidImagePacker.kt',body,error)
 expect(feedback).toContain('last assertion')
 expect(feedback).toContain('Settings and HostFile')
 expect(feedback).toContain('No braces, multiline expressions')
 expect(repairFeedback('other.kt',body,error)).not.toContain('HostFile')
})

// Original: core/src/com/unciv/utils/Log.kt
test('formatter repair separates integer arguments from string conversion failures',()=>{
 const advice=repairFeedback('core/src/com/unciv/utils/Log.kt','draft','Review: REJECT formatter')
 expect(advice).toContain('integer 7 yields 0007')
 expect(advice).toContain('string "7" it throws IllegalFormatConversionException')
 expect(repairFeedback('other.kt','draft','Review: REJECT')).not.toContain('Locale.ROOT')
})
test('malformed tool replies cannot replace a matching repair draft',()=>{
 const prev={key:'a',retry:'Review: REJECT'}
 expect(retainDraft('[TOOL_CALLS] name',prev,'a')).toBe(true)
 expect(retainDraft('TOOL_CALLS name',prev,'b')).toBe(false)
 expect(retainDraft('{"code":"TOOL_CALLS"}',prev,'a')).toBe(false)
})

test('compiler repairs retain full source and group later failing lines without carrying stale errors',()=>{
 const log=[8,13,13].map(n=>'[check] rejected type_mismatch: expected str at candidate.blood:'+n+':2').join('\n')
 const answer='x'.repeat(17000)+'tail'
 const feedback=repairFeedback('A.kt',answer,'Error: check-failed',log)
 expect(feedback).toContain('tail')
 expect(feedback).toContain('type_mismatch expected str lines 8,13')
 expect(feedback).not.toContain('8,13,13')
 expect(repairFeedback('A.kt',answer,'Review: reject',log)).not.toContain('type_mismatch')
})
