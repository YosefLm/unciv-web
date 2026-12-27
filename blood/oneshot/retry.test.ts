// Original: tests/build.gradle.kts
import {test,expect} from 'bun:test'
import {mkdtempSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {retryState} from './coverage'
import {out,save,read} from './worker'
test('timeout receipts never count as proposals and retry with a limit',()=>{
 const dir=mkdtempSync(join(out,'retry-test-'))
 const done=join(dir,'done.json'),source='Example.kt'
 expect(retryState(dir,source)).toBe('new')
 for(let i=1;i<=4;i++){
  save(done,{source,status:'held Error: Pi request timed out after 30 minutes'})
  expect(retryState(dir,source,0)).toBe(i===4?'held':'backoff')
  expect(existsSync(done)).toBe(false)
  expect(JSON.parse(read(join(dir,'retry.json'))).attempt).toBe(i)
  expect(retryState(dir,source,Number.MAX_SAFE_INTEGER)).toBe(i===4?'held':'ready')
 }
 save(done,{source,status:'proposal only, independent reference required'})
 expect(retryState(dir,source)).toBe('done')
})
