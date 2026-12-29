// Original: core/src/com/unciv/utils/LongPriorityQueue.kt
import {expect,test} from 'bun:test'
import {queueSurface} from './surface'
import {read} from './worker'
test('the passing partial queue is rejected before dependency release',()=>{
 expect(()=>queueSurface(read('core/src/com/unciv/utils/LongPriorityQueue.kt'),'pub fn LongPriorityQueue.add(value: i64)')).toThrow(/removeIf/)
 const api='    fun removeIf(predicate: P)\n    operator fun get(i: Int)'
 expect(()=>queueSurface(api,'pub fn LongPriorityQueue.remove_if(p: P)\npub fn LongPriorityQueue.get(i: i32)')).not.toThrow()
 expect(()=>queueSurface(api,'// pub fn LongPriorityQueue.get(i: i32)')).toThrow()
})

test('Kotlin clone must use a legal Blood duplicate method',()=>{
 const api='    fun clone(): LongPriorityQueue'
 expect(()=>queueSurface(api,'pub fn LongPriorityQueue.duplicate(q: LongPriorityQueue)')).not.toThrow()
 expect(()=>queueSurface(api,'pub fn LongPriorityQueue.clone(q: LongPriorityQueue)')).toThrow(/duplicate/)
})
