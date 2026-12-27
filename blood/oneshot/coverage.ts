// Original: tests/src/com/unciv/logic/map/FixedPointMovementTest.kt
import {advise} from './manager'
import {join,basename} from 'node:path'
import {existsSync,mkdirSync,rmSync,appendFileSync} from 'node:fs'
import {out,root,read,save,digest,generate,check,prepareReads,getPacket} from './worker'
export const fixed='core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt'
const folder=join(out,'coverage')
const rules=join(root,'blood/movement')
export const fixedBody=()=>read(join(rules,'fixed_point.blood')).replace('namespace movement','namespace candidate')
export async function runMovement(dir:string){
 const pkg=join(dir,'pkg')
 const tests=read(join(rules,'movement_tests.blood')).replace('namespace movement','namespace candidate')
 const methods=Array.from(tests.matchAll(/^\/\/ KotlinTest: (.+)$/gm),m=>m[1].trim())
 const count=(tests.match(/^test "/gm)||[]).length
 if(methods.length!==12||count!==14)throw Error('Movement test inventory changed')
 const loc=join(dir,'movement-suite')
 for(const f of ['package.blood','candidate.blood'])save(join(loc,f),read(join(pkg,f)))
 save(join(loc,'movement_tests.blood'),tests)
 const proc=Bun.spawn(['wsl.exe','-d','Ubuntu-24.04','--','env','BLOOD_NO_VERDICT_CACHE=1','timeout','120','/opt/unciv-tools/blood','test','--engine','vm','--timeout','90'],{cwd:loc,stdout:'pipe',stderr:'pipe'})
 const [a,b,status]=await Promise.all([new Response(proc.stdout).text(),new Response(proc.stderr).text(),proc.exited])
 save(join(dir,'original.log'),a+b)
 if(status!==0||!(a+b).includes('picked=14 executed=14 passed=14 failed=0 skipped=0 refused=0'))throw Error('Movement suite failed '+(a+b).slice(-650))
 return methods
}
export const coveragePath=(source:string)=>join(folder,digest(source).slice(0,20))
export function validateVectors(answer:string){
 const list=JSON.parse(answer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))
 if(!Array.isArray(list)||list.length<4||list.length>24||!list.every(x=>Array.isArray(x)&&x.length===2&&Number.isInteger(x[0])&&Math.abs(x[0])<500&&x[1]===x[0]*30)||new Set(list.map(x=>x[0])).size!==list.length||!list.some(x=>x[0]<0)||!list.some(x=>x[0]>0))throw Error('Invalid Muse vectors')
 return list.map(([n,b])=>'assert FixedPointMovement.from_int('+n+').bits == '+b).join('\n')
}
export async function propose(source:string,model:string,request=generate){
 const dir=coveragePath(source)
 const kt=read(join(out,'source',source))
 const tests:string[]=JSON.parse(read(join(out,'test-inputs.json')))[source]??[]
 const refs=tests.slice(0,8).map(t=>t+'\n'+read(join(t.startsWith('blood/')?root:join(out,'source'),t)).slice(0,8000)).join('\n')
 const goal=source===fixed?'Return only a JSON array of 6 distinct [integerMovement, expectedRawBits] pairs for from_int. Include positive and negative integers in [-499,499].': 'Return only JSON with keys abi, assertions, references. For top-level constant-only files give abi as an array of {name,type,value}, using i64 milliseconds for durations, and assertions as strings with one direct equality per name. Supply Blood VM assertions for the Kotlin behavior and name the exact original methods used. No implementation. If unsupported explain the missing dependency in a JSON blocked field.'
 const guidance=source===fixed?await advise(fixed,'Prioritize cases for Muse to test on signed integer movement conversion. Include important edge cases.','Known ABI FixedPointMovement.from_int(value: i32).bits'):''
 const cachedInput=getPacket(source,kt,tests)
 const prompt='// Original: '+source+'\n'+goal+'\nManager guidance within these constraints: '+guidance+'\n'+(cachedInput?.code??kt)+'\n'+(cachedInput?.interfaces??'')+'\nLinked tests:\n'+(cachedInput?.examples??refs)
 if(Buffer.byteLength(prompt)>240000)throw Error('Source needs decomposition')
 prepareReads(dir,source,tests)
 save(join(dir,'source.kt'),kt)
 save(join(dir,'tests.txt'),refs)
 save(join(dir,'interfaces.txt'),goal)
 save(join(dir,'coverage.txt'),goal)
 if(cachedInput)save(join(dir,'packet.json'),{packetKey:cachedInput.key})
 const saved=join(dir,'proposal.json')
 const previous=existsSync(saved)?JSON.parse(read(saved)):null
 const response=previous?.promptHash===digest(prompt)?previous:await request(dir,model,prompt)
 save(saved,{...response,promptHash:digest(prompt)})
 const review=await advise(source,'Review the proposed tests against Kotlin. Flag incorrect expectations, missing cases and the most useful next test.',response.answer)
 if(review)save(join(dir,'manager-review.txt'),review)
 if(source===fixed){
  const test=validateVectors(response.answer)
  const reference=fixedBody()
  if(await check(join(dir,'baseline'),reference,source,test)!=='contract-pass')throw Error('Baseline failed')
  const methods=await runMovement(join(dir,'baseline'))
  if(await check(join(dir,'mutant'),reference.replace('value * BASE','value + BASE'),source,test)!=='test-failed')throw Error('Mutation survived')
  save(join(dir,'approved.json'),{source,test,methods,hash:digest(reference)})
  return 'validated against scale 30, reference, mutant and 12 original methods'
 }
 return 'proposal only, independent reference required'
}
export async function coverageJob(source:string,model:string){
 const dir=coveragePath(source)
 mkdirSync(folder,{recursive:true})
 if(existsSync(join(dir,'done.json')))return false
 try{mkdirSync(dir+'.lock')}catch(e:any){if(e.code==='EEXIST')return false;throw e}
 save(join(dir+'.lock','pid'),String(process.pid))
 let status=''
 try{status=await propose(source,model)}catch(e){status='held '+String(e).slice(0,220)}
 save(join(dir,'done.json'),{source,status})
 appendFileSync(join(root,'progress.md'),'\n'+new Date().toISOString()+' · Muse test coverage '+source+' — '+status+'\n')
 rmSync(dir+'.lock',{recursive:true,force:true})
 return true
}
