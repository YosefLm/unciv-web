// Original: tests/src/com/unciv/utils/LongPriorityQueueTest.kt
// Original: core/src/com/unciv/utils/LongPriorityQueue.kt
// Original: core/src/com/unciv/models/Counter.kt
// Original: tests/src/com/unciv/logic/SerializationTests.kt
// Original: core/src/com/unciv/ui/screens/civilopediascreen/CivilopediaHistory.kt
// Original: tests/src/com/unciv/ui/CivilopediaHistoryTests.kt
// Original: core/src/com/unciv/models/UncivSound.kt
// Original: tests/src/com/unciv/models/UncivSoundTest.kt
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {root,out,read,save,digest,check} from './worker'

const queue='core/src/com/unciv/utils/LongPriorityQueue.kt'
const sound='core/src/com/unciv/models/UncivSound.kt'
const counter='core/src/com/unciv/models/Counter.kt'
const history='core/src/com/unciv/ui/screens/civilopediascreen/CivilopediaHistory.kt'
function load(path:string){return read(join(root,'blood',path)).replaceAll('\r\n','\n')}
function body(file:string,source:string,namespace:string){
 const text=load(namespace+'/'+file+'.blood')
 if(!text.startsWith('// Original: '+source+'\n')||!text.includes('\nnamespace '+namespace+'\n'))throw Error('Unexpected port header '+file)
 const marker='\nnamespace '+namespace+'\n'
 return text.slice(text.indexOf(marker)+marker.length).trim()
}
export const originalPorts=[
 {
  source:queue,
  abi:'LongPriorityQueue with default or custom ordering, array and collection insertion, polling and heap-order snapshots',
  get code(){return '// Original: '+queue+'\nnamespace candidate\n\n'+body('queue',queue,'queue')},
  test:'let q = LongPriorityQueue.new(1)\nq.add(3)\nq.add(-1)\nassert q.poll() == -1\nassert q.poll() == 3\nassert q.size() == 0'
 },
 {
  source:sound,
  abi:'UncivSound file_name and registry in Kotlin companion property order',
  get code(){return '// Original: '+sound+'\nnamespace candidate\n\n'+body('sound',sound,'rules')},
  test:'let custom = UncivSound { file_name: "custom" }\nassert custom.file_name == "custom"\nassert SOUND_SILENT.file_name == ""\nassert BUILT_IN_SOUNDS.len == 19'
 },
 {
  source:counter,
  abi:'Counter<K> with JSON serialization for string keys and missing-key default zero',
  get code(){return '// Original: '+counter+'\nnamespace candidate\n\n'+body('counter',counter,'counter')+'\n\n'+body('json',counter,'counter')},
  test:'let c: Counter<str> = Counter.new()\nassert c.get("missing") == 0\nc.add("Food", 5)\nc.add("Food", -5)\nassert c.is_empty()\nassert encode(c) == "{}"'
 },
 {
  source:history,
  abi:'CivilopediaHistory with category enum, ruleset names, page snapshots and callback navigation',
  get code(){return '// Original: '+history+'\nnamespace candidate\n// Category dependency: core/src/com/unciv/ui/screens/civilopediascreen/CivilopediaCategories.kt\n'+body('history',history,'civilopedia')},
  test:'let h = CivilopediaHistory.new()\nh.set_ruleset("G&K", [])\nh.push(.Technology, "Mining", 3.0)\nh.set_context(["G&K"])\nassert h.count() == 1\nh.set_ruleset("G&K", ["Mod"])\nassert h.is_empty()'
 }
]
const specs=[
 {
  source:queue,namespace:'queue',file:'queue_tests.blood',
  original:'tests/src/com/unciv/utils/LongPriorityQueueTest.kt',methods:4,tests:4,
  ktHash:'d601eb387b4ae274bff1381c26066e213157b9a777c8d630d6065135784ea7a8',
  suiteHash:'d931948054eb54097c0d862e6ebe415e24176866c62a8be0517125958d5a8680'
 },
 {
  source:sound,namespace:'rules',file:'sound_tests.blood',
  original:'tests/src/com/unciv/models/UncivSoundTest.kt',methods:1,tests:1,
  ktHash:'5d64a0bcb856c75694c8f2a4484949c1eb75fd21ff557b0f34dccb8dd837c638',
  suiteHash:'40cd5da92272a4dea0a00a6e88dd2030f7a984b0aabc5d3e11a769183c547f9f'
 },
 {
  source:counter,namespace:'counter',file:'counter_tests.blood',
  original:'tests/src/com/unciv/logic/SerializationTests.kt',methods:1,tests:10,
  target:'test Counter(String) serialization roundtrip',
  ktHash:'9225dfbe0f87dea9415516a08e6067c6d59c1309b6f4b751aad2c51fbc36f7f7',
  suiteHash:'a5e4197f451ff3be4d3cd0603115e47e6e5e8ddc5392b32ff02d238b7af9814e'
 },
 {
  source:history,namespace:'civilopedia',file:'civilopediahistorytests_tests.blood',
  original:'tests/src/com/unciv/ui/CivilopediaHistoryTests.kt',methods:15,tests:15,
  ktHash:'d0663ae8b18a19aba2e73629a99b8a95d418f2b80d52de19c11f6502827db6cf',
  suiteHash:'b3357cbb43da3481450f0061074cd61197958ed84b1fbbda20265e6f39c95444'
 }
]

export async function runOriginal(source:string,dir:string):Promise<string[]>{
 const spec=specs.find(s=>s.source===source)
 if(!spec)return []
 const kt=read(join(out,'source',spec.original)).replaceAll('\r\n','\n')
 const tests=load(spec.namespace+'/'+spec.file)
 if(digest(kt)!==spec.ktHash||digest(tests)!==spec.suiteHash)throw Error('Original test data changed for '+spec.original)
 const active=Array.from(kt.matchAll(/^[ \t]*@Test[ \t]*\n[ \t]*fun (?:\x60([^\x60]+)\x60|([A-Za-z_]\w*))\(/gm),m=>m[1]??m[2])
 const expected=active.filter(name=>!spec.target||name===spec.target).map(name=>spec.original+'#'+name)
 const methods=Array.from(tests.matchAll(/^\/\/ KotlinTest: (.+)\ntest "/gm),m=>m[1])
 if(methods.length!==spec.methods||new Set(methods).size!==spec.methods||JSON.stringify(expected)!==JSON.stringify(methods)||(tests.match(/^test "/gm)??[]).length!==spec.tests)throw Error('Original method inventory mismatch for '+source)
 const loc=mkdtempSync(join(dir,'original-suite-'))
 for(const f of ['candidate.blood','package.blood'])save(join(loc,f),read(join(dir,'pkg',f)))
 save(join(loc,spec.file),tests.replace('namespace '+spec.namespace,'namespace candidate'))
 // The two exhaustive queue methods visit all 40320 permutations each.
 const seconds=source===queue?600:90
 const proc=Bun.spawn(['wsl.exe','-d','Ubuntu-24.04','--','env','BLOOD_NO_VERDICT_CACHE=1','timeout',String(seconds+30),'/opt/unciv-tools/blood','test','--engine','vm','--timeout',String(seconds)],{cwd:loc,stdout:'pipe',stderr:'pipe'})
 const [a,b,status]=await Promise.all([new Response(proc.stdout).text(),new Response(proc.stderr).text(),proc.exited])
 save(join(dir,'original.log'),a+b)
 const n=spec.tests
 if(status!==0||!(a+b).includes('picked='+n+' executed='+n+' passed='+n+' failed=0 skipped=0 refused=0'))throw Error('VM suite failed for '+source+' exit '+status+' '+(a+b).slice(-600))
 return methods
}
if(import.meta.main){
 for(const port of originalPorts){
  const dir=mkdtempSync(join(out,'port-probe-'))
  const result=await check(dir,port.code,port.source,port.test)
  console.log(dir,port.source,result)
  if(result!=='contract-pass')throw Error('Candidate contract did not pass')
  console.log((await runOriginal(port.source,dir)).length,'verified original methods')
 }
}
