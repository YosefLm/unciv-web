// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {advance,interval} from './pace'
import {translator} from './worker'
const pass=(slot:number,source:string,acceptedAt=interval)=>({slot,source,model:translator,generatedSlot:slot,generatedModel:translator,generatedAt:1,acceptedAt})
test('one agent cannot compensate for another or claim older files',()=>{
 const start=advance(undefined,0,[pass(0,'old')])
 const s=advance(start,interval,[pass(0,'old'),pass(0,'one'),pass(0,'two'),pass(1,'one')])
 expect(s.slots.map(m=>m.history[0].files)).toEqual([['one','two'],[]])
 expect(s.slots.map(m=>m.mode)).toEqual(['compact','diagnostic'])
})
test('exclude manager work, unknown attribution, stale passes and cross-worker replays',()=>{
 const s=advance(advance(undefined,0,[]),interval,[
  {...pass(1,'A'),generatedModel:'codex'}, {...pass(1,'B'),generatedSlot:0},
  {...pass(1,'C'),generatedAt:undefined},pass(0,'D',0),pass(1,'E',interval+1)])
 expect(s.seen).toEqual([])
})
test('catch up independent exact five-minute windows and deduplicate across restarts',()=>{
 const rows=[pass(1,'A',interval+1),pass(0,'B',interval),pass(1,'C',interval)]
 const s=advance(advance(undefined,0,[]),2*interval+30000,rows)
 expect(s.slots.map(m=>m.history.map(w=>w.files))).toEqual([[['B'],[]],[['C'],['A']]])
 expect(advance(s,3*interval,[pass(1,'B',3*interval)]).slots[1].history[2].files).toEqual([])
})
