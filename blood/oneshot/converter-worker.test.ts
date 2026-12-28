// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {validate} from './converter-worker'
test('scope compiler output to a single typed template',()=>{
 const json=(template:string)=>JSON.stringify({template})
 expect(validate('Enum',json('pub enum $name { $entries }'))).toContain('$entries')
 expect(validate('Int',json('pub const $name: i32 = $value'))).toContain('i32')
 for(const t of ['pub const $name: i64 = $value','pub const $name: i32 = 0','pub const $name: i32 = $value\npub fn f() {}']){
  expect(()=>validate('Int',json(t))).toThrow()
 }
 expect(()=>validate('Unknown',json('pub const $name: undefined = $value'))).toThrow()
})
