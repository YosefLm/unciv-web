// Original: settings.gradle.kts
import {expect,test} from 'bun:test'
import {codingQueue,order} from './continuous'
test('platform files follow dependency order and exclude test, tool and dedicated suite inputs',()=>{
 const job=(path:string,group=0,deps:string[]=[])=>({path,group,deps,bytes:900,status:'pending',external:[]})
 const core='core/src/testlib/Context.kt'
 const desktop='desktop/src/testlib/App.kt'
 const covered='android/src/testlib/Theme.kt'
 const plan=[job(desktop,1,[core]),job(core),job(covered),job('tests/src/Example.kt'),job('web/validation/run/Main.kt'),job('buildSrc/src/main/Tool.kt'),job('web/src/main/kotlin/Start.kt',2,[desktop])]
 const jobs=codingQueue(order(plan),{[covered]:['tests/src/testlib/ThemeTest.kt']})
 expect(jobs.map(j=>j.path)).toEqual([core,desktop,plan[6].path])
 expect(jobs[1].deps).toEqual([core])
})

import {consumeReload} from './continuous'
import {mkdtempSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {out} from './worker'
test('reload only acknowledges the exact controller and slot once',()=>{
 const base=mkdtempSync(join(out,'reload-test-'))
 const path=join(base,'slot-1.reload')
 writeFileSync(path,'1234\n')
 expect(consumeReload(base,0,1234)).toBe(false)
 expect(consumeReload(base,1,5678)).toBe(false)
 expect(existsSync(path)).toBe(true)
 expect(consumeReload(base,1,1234)).toBe(true)
 expect(consumeReload(base,1,1234)).toBe(false)
})

import {piConfig,translator} from './worker'
import {manager} from './manager'
test('both Pi slots use the remote NemoChonk model and its advertised capacity',()=>{
 const provider=piConfig(translator).providers.unciv
 expect(translator).toBe('nemochonk-mtp')
 expect(translator).not.toBe(manager)
 expect(provider.baseUrl).toBe('http://10.1.0.9:4000/v1')
 expect(provider.models[0].id).toBe(translator)
 expect(provider.models[0].contextWindow).toBe(262144)
})
