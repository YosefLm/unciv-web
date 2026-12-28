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

test('a relocated pending suite can resume only with complete replacement links',()=>{
 const dir=mkdtempSync(join(out,'retry-test-'))
 const source='core/src/com/unciv/logic/map/mapgenerator/mapregions/MinorCivPlacer.kt'
 const status='held Error: ENOENT: open blood/pending/hex/start_bias_tests.blood'
 const record={source,status,attempt:1,next:10}
 const retry=join(dir,'retry.json')
 save(retry,record)
 expect(retryState(dir,source,1)).toBe('backoff')
 expect(retryState(dir,source,11)).toBe('ready')
 save(retry,{...record,source:'Unknown.kt'})
 expect(retryState(dir,'Unknown.kt',11)).toBe('held')
 save(retry,{...record,attempt:4})
 expect(retryState(dir,source,11)).toBe('held')
})
