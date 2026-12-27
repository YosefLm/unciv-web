// Original: tests/build.gradle.kts
import {expect,test} from 'bun:test'
import {out,read,getPacket} from './worker'
test('cached source packets preserve evidence and reject changed Kotlin',()=>{
 const links=JSON.parse(read(out+'/test-inputs.json'))
 for(const file of ['logic/MultiFilter','models/skins/SkinConfig','utils/EnumLookup']){
  const k='core/src/com/unciv/'+file+'.kt'
  const kt=read(out+'/source/'+k)
  const packet=getPacket(k,kt,links[k])
  expect(packet?.code).toBe(kt.replaceAll('\r\n','\n'))
  expect(getPacket(k,kt+' ',links[k])).toBeUndefined()
  if(file==='logic/MultiFilter')expect(packet?.examples).toContain('MultiFilterTests.kt')
  if(file==='models/skins/SkinConfig')expect(packet?.interfaces).toContain('Constants.kt')
 }
})
