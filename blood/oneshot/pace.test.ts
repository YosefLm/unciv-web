// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {advance,interval} from './pace'
test('five minute windows count new production sources once and never promote candidate evidence',()=>{
 const base=advance(undefined,0,['A'],['x'])
 expect(advance(base,interval-1,['A'],['x'])).toBe(base)
 const missed=advance(base,interval,['A'],['x','y'])
 expect(missed.mode).toBe('compact')
 expect(missed.history[0].files).toEqual([])
 expect(missed.history[0].candidates).toEqual(['y'])
 const pass=advance(missed,2*interval,['A','B','B'],['x','y'])
 expect(pass.mode).toBe('compact')
 expect(pass.history[1].files).toEqual(['B'])
 const failed=advance(pass,3*interval,[],[])
 expect(failed.mode).toBe('diagnostic')
 const restart=advance(failed,4*interval,['A','B'],['x','y'])
 expect(restart.history[3].files).toEqual([])
 expect(restart.mode).toBe('compact')
})
test('a single pass after a ten minute stall misses target',()=>{
 const base=advance(undefined,0,[],[])
 expect(advance(base,2*interval,['A'],[]).mode).toBe('compact')
})
