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
