// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {syntaxLine,replaceLine} from './syntax-line'
test('restrict edits to the exact compiler line in the implementation',()=>{
 const code='// Original: A.kt\nnamespace candidate\nfirst\nsecond'
 const msg='Error: check-failed [load] rejected syntax_error: invalid at candidate.blood:3:4'
 expect(syntaxLine(msg,code)).toBe(2)
 expect(syntaxLine(msg.replace('candidate','contract_tests'),code)).toBe(-1)
 expect(syntaxLine(msg.replace(':3:',':2:'),code)).toBe(-1)
 expect(replaceLine(code,2,'{"replacement":"changed"}')).toBe(code.replace('first','changed'))
 for(const replacement of ['first','', 'a\nb','// disabled'])
  expect(()=>replaceLine(code,2,JSON.stringify({replacement}))).toThrow()
})
