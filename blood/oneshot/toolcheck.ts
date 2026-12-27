// Original: tests/build.gradle.kts
import {check,read} from './worker'
import {join} from 'node:path'
const [mode,dir]=process.argv.slice(2)
const {source,test}=JSON.parse(read('task.json'))
const status=await check(dir,read(join(dir,'proposed.txt')),source,mode==='test'?test:'')
console.log(status)
if(mode==='test'&&!test)console.log('No independent fixture registered. Typecheck only.')
