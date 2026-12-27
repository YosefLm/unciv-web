// Original: web/BUILDING.md
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

export const skillPath=join(dirname(fileURLToPath(import.meta.url)),'skills/unciv-kt-to-blood/SKILL.md')
export function bloodSkill(role:'translate'|'coverage'|'manager'){
 const text=readFileSync(skillPath,'utf8')
 const body=text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,'').trim()
 const start=body.indexOf('## Before writing')
 const end=body.indexOf('## Validate the candidate')
 if(start<0||end<=start)throw Error('Missing shared Blood skill sections')
 const shared=body.slice(0,end).trim()
 const instruction=role==='translate'?body:shared+'\n\n'+(role==='coverage'?
  'Your role is test design. Derive expectations from Kotlin. Include discriminating boundaries and a case that rejects a plausible wrong implementation. Return only the requested JSON. No shell commands or claims of execution.':
  'Your role is local manager. Follow the requested decision format. For diagnostics, name the first failing construct and suggest the smallest correction using the examples above. For coverage review, distinguish original tests from new assertions. Flag weak tests and missing dependencies. Never claim execution or approval.')
 return {instruction,skillHash:createHash('sha256').update(text).digest('hex')}
}
