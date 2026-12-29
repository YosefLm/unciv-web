// Original: core/src/com/unciv/utils/LongPriorityQueue.kt
import {expect,test} from 'bun:test'
import {queueSurface} from './surface'
import {read} from './worker'
test('the passing partial queue is rejected before dependency release',()=>{
 expect(()=>queueSurface(read('core/src/com/unciv/utils/LongPriorityQueue.kt'),read('blood/queue/queue.blood'))).toThrow(/removeIf/)
 const api='    fun removeIf(predicate: P)\n    operator fun get(i: Int)'
 expect(()=>queueSurface(api,'pub fn LongPriorityQueue.remove_if(p: P)\npub fn LongPriorityQueue.get(i: i32)')).not.toThrow()
 expect(()=>queueSurface(api,'// pub fn LongPriorityQueue.get(i: i32)')).toThrow()
})
