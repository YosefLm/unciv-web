// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {choose,order,retryWait} from './continuous'
import {models} from './worker'
test('require comparable scores before selecting both workers',()=>{
 const rows=(n:number)=>Array.from({length:10},(_,i)=>({source:String(i),status:i<n?'contract-pass':'check-failed'}))
 expect(choose([rows(9),rows(4)]).model).toBe(models[0])
 expect(()=>choose([rows(9),rows(9)])).toThrow()
 expect(()=>choose([rows(9),rows(4).slice(1)])).toThrow()
})
test('order dependency groups and reject missing sources',()=>{
 const a={path:'A',group:1,deps:['B'],external:[],bytes:10,status:'unstarted'}
 const b={...a,path:'B',group:0,deps:[]}
 expect(order([a,b])).toEqual([b,a])
 expect(()=>order([a])).toThrow()
 expect(()=>order([a,{...b,group:2}])).toThrow()
})

import {batchAction} from './continuous'
test('reserve the final slot, stop both at fifty and resume only after a green gate',()=>{
 expect(batchAction(48,1,false)).toBe('assign')
 expect(batchAction(49,1,false)).toBe('wait')
 expect(batchAction(50,0,false)).toBe('verify')
 expect(batchAction(50,0,true)).toBe('assign')
 expect(batchAction(99,1,false)).toBe('wait')
 expect(batchAction(100,0,false)).toBe('verify')
})

test('long inferences consume retry spacing while outages retain backoff',()=>{
 expect(retryWait(6,540000,'Error: Pi exit 0 length')).toBe(0)
 expect(retryWait(6,35000,'SyntaxError')).toBe(85000)
 expect(retryWait(0,0,'SyntaxError')).toBe(3000)
 for(const err of ['HTTP 429','ECONNREFUSED','service unavailable','rate limit'])
  expect(retryWait(7,540000,err)).toBe(120000)
})
