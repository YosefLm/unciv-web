// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {warmer} from './warm'
import {shared,systemTail,modelPrefix,museDocs} from './prefix'
import {bloodSkill} from './skill'
test('one warm-up per server generation, including reconnect and concurrent ticks',async()=>{
 const calls:string[]=[]
 const prepare=warmer(async(name)=>{calls.push(name);await Bun.sleep(5);return {} as any})
 await Promise.all([prepare('remote','a'),prepare('remote','a'),prepare('nemo','1')])
 await prepare('remote','a')
 await prepare('nemo','2')
 await prepare('remote',null)
 await prepare('remote','a')
 expect(calls).toEqual(['remote','nemo','nemo','remote'])
})
test('retry failed preparation without marking ready',async()=>{
 let calls=0
 const prepare=warmer(async()=>{if(++calls===1)throw Error('offline');return {} as any})
 await expect(prepare('remote','a')).rejects.toThrow('offline')
 await prepare('remote','a')
 expect(calls).toBe(2)
})
test('shared prefix keeps roles and file-specific instructions outside static material',()=>{
 const prefix=shared()
 for(const word of ['docs/guide/testing.md','docs/guide/language.md','blood/filters/multi_filter.blood','blood/movement/fixed_point.blood','## Kotlin and Blood conversions'])expect(prefix).toContain(word)
 for(const role of ['manager','coverage','translate'] as const)expect(systemTail(bloodSkill(role).instruction)).not.toContain('## Kotlin and Blood conversions')
 expect(prefix).not.toContain('Your role is local manager.')
})

test('only full-size Muse gets the selected documentation; guides are not duplicated',()=>{
 const id='muse-glimmer-1.5-30b'
 expect(modelPrefix('NemoChonk-Nano-95B-A7B-Preview',1048576,'full')===shared()).toBe(true)
 expect(modelPrefix(id,32768,'full')===shared()).toBe(true)
 const full=modelPrefix(id,1048576,'full'),focus=museDocs('focused')
 expect(full.length).toBeGreaterThan(900000)
 expect(focus.length).toBeLessThan(full.length/2)
 for(const p of [full,focus]){
  expect(p.startsWith(shared(true))).toBe(true)
  expect(p.split('\ndocs/guide/language.md\n').length).toBe(2)
  expect(p.includes('\npkg/ui/README.md\n')).toBe(true)
  expect(p.includes('\npkg/http/README.md\n')).toBe(true)
 }
 expect(full.includes('\npkg/arrow/README.md\n')).toBe(true)
 expect(focus.includes('\npkg/arrow/README.md\n')).toBe(false)
})

import {reused} from './doc-fallback'
test('fallback requires a successful repeat of the same full prefix with substantial reuse',()=>{
 const good={mode:'repeat',hash:'full',input:251405,cached:249856,output:32}
 expect(reused([good],'full')).toBe(true)
 for(const patch of [{mode:'cold'},{mode:'focused-repeat'},{hash:'old'},{output:0},{cached:4096},{error:'failure'}])
  expect(reused([{...good,...patch}],'full')).toBe(false)
 expect(reused([],'full')).toBe(false)
 const core=museDocs('42k')
 expect(core.includes('pkg/http/README.md')).toBe(true)
 expect(core.includes('pkg/ui/README.md')).toBe(true)
 expect(core.length).toBeLessThan(museDocs('focused').length)
})
