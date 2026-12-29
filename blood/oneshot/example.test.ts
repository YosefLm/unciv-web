// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {out} from './worker'
import {exercise} from './code-job'
import {bloodSkill} from './skill'
import {lesson,example} from './example'
for(const task of ['Log.kt','Time.kt','Response.kt'])test('real VM example for '+task,async()=>{
 const e=example(task)
 expect(e.kt.length).toBeGreaterThan(0)
 await exercise(e.original,e.answer,mkdtempSync(join(out,'demo-')))
 const demo=lesson(task,bloodSkill('coverage').instruction)
 expect(demo.prompt).toContain(e.answer)
 expect(demo.prompt.length).toBeLessThan(4000)
 expect(demo.prompt).toContain(e.kt)
 if(task==='Log.kt')expect(demo.hash).toBe(example('AndroidImagePacker.kt').hash)
},60000)
