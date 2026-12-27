// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {warmer} from './warm'
import {shared,systemTail} from './prefix'
import {bloodSkill} from './skill'
test('one warm-up per server generation, including reconnect and concurrent ticks',async()=>{
 const calls:string[]=[]
 const prepare=warmer(async(name)=>{calls.push(name);await Bun.sleep(5);return {} as any})
 await Promise.all([prepare('muse','a'),prepare('muse','a'),prepare('nemo','1')])
 await prepare('muse','a')
 await prepare('nemo','2')
 await prepare('muse',null)
 await prepare('muse','a')
 expect(calls).toEqual(['muse','nemo','nemo','muse'])
})
test('retry failed preparation without marking ready',async()=>{
 let calls=0
 const prepare=warmer(async()=>{if(++calls===1)throw Error('offline');return {} as any})
 await expect(prepare('muse','a')).rejects.toThrow('offline')
 await prepare('muse','a')
 expect(calls).toBe(2)
})
test('shared prefix keeps roles and file-specific instructions outside static material',()=>{
 const prefix=shared()
 for(const word of ['docs/guide/testing.md','docs/guide/language.md','blood/filters/multi_filter.blood','blood/movement/fixed_point.blood','## Kotlin and Blood conversions'])expect(prefix).toContain(word)
 for(const role of ['manager','coverage','translate'] as const)expect(systemTail(bloodSkill(role).instruction)).not.toContain('## Kotlin and Blood conversions')
 expect(prefix).not.toContain('Your role is local manager.')
})
