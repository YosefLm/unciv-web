// Original: core/src/com/unciv/logic/multiplayer/apiv2/Conf.kt
import {expect,test} from 'bun:test'
import {constantPlan} from './validate'
test('accept only complete constant proposals matching Kotlin, never arbitrary assertion code',()=>{
 const kt='internal val INTERVAL = Duration.ofMinutes(15)'
 const abi=[{name:'INTERVAL',type:'i64',value:900000}]
 const assertions=['assert INTERVAL == 900_000','assert false']
 expect(constantPlan(kt,{abi,assertions})?.test).toBe('assert INTERVAL == 900000')
 expect(constantPlan(kt+'\nfun extra() = 1',{abi,assertions})).toBeUndefined()
 expect(constantPlan(kt,{abi,assertions:[]})).toBeUndefined()
 expect(constantPlan(kt,{abi:[{...abi[0],value:15}],assertions})).toBeUndefined()
})
