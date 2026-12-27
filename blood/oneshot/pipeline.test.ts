// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {schedule} from './pipeline'
import {read} from './worker'
import {join} from 'node:path'
test('do not unlock dependent, cyclic or unsupported work',()=>{
 const leaf={path:'a.kt',deps:[],external:[],bytes:45,status:'unstarted',group:0}
 const queue=schedule([leaf,{...leaf,group:1,path:'b.kt',deps:['a.kt']},
 {...leaf,group:2,path:'c.kt'},{...leaf,group:2,path:'d.kt'},
 {...leaf,group:3,path:'e.kt',external:['com.badlogic.gdx']},
 {...leaf,group:4,path:'f.kt',bytes:0},{...leaf,group:5,path:'g.kt',bytes:15000},
 {...leaf,group:6,path:'h.kt',status:'standalone translation'}])
 expect(queue.map(x=>x.reason)).toEqual(['','dependencies','cycle','cycle','external','empty','needs-split'])
})
test('Pi launchers inherit model reasoning defaults',()=>{
 for(const file of ['worker.ts','../pi-worker.ps1','pipeline.ts']){
  expect(read(join(import.meta.dir,file))).not.toMatch(/--thinking|thinkingLevel|reasoning_effort|enable_thinking/)
 }
})
