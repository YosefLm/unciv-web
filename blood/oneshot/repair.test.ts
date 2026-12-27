// Original: tests/build.gradle.kts
import {expect,test} from 'bun:test'
import {due,references} from './repair'
test('third failure triggers escalation once, respecting backoff and terminal states',()=>{
 for(const count of [0,1,2,NaN])expect(due({count})).toBe(false)
 expect(due({count:3})).toBe(true)
 expect(due({count:4})).toBe(true)
 for(const extra of [{hold:true},{repaired:true},{next:101}])expect(due({count:3,...extra},100)).toBe(false)
 expect(due({count:3,next:101},101)).toBe(true)
})
test('repair context contains locally cached language and testing guides',()=>{
 const docs=references()
 expect(docs).toContain('docs/guide/language.md')
 expect(docs).toContain('docs/guide/testing.md')
 expect(docs.length).toBeGreaterThan(4000)
})
