// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {syntaxLine,replaceLine,borrowTargets,applyBorrowEdits} from './syntax-line'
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
test('ownership edits require the exact compiler line set',()=>{
 const code='header\nnamespace\nfirst\nsecond\nuntouched'
 const log=['first','second'].map((name,i)=>'[access] rejected moved_read_param: cannot move out of read parameter `'+name+'` at candidate.blood:'+(i+3)+':3').join('\n')
 const targets=borrowTargets(log,code)
 expect(targets.map(t=>t.n)).toEqual([3,4])
 expect(borrowTargets(log.replaceAll('candidate.blood','contract_tests.blood'),code)).toEqual([])
 const edits=[{n:3,replacement:'one'},{n:4,replacement:'two'}]
 expect(applyBorrowEdits(code,targets,JSON.stringify({edits}))).toBe('header\nnamespace\none\ntwo\nuntouched')
 for(const invalid of [edits.slice(1),[edits[0],edits[0]],[edits[0],{n:5,replacement:'bad'}]])
  expect(()=>applyBorrowEdits(code,targets,JSON.stringify({edits:invalid}))).toThrow()
})
