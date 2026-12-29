// Original: tests/build.gradle.kts
import {join} from 'node:path'
import {existsSync,mkdtempSync,mkdirSync} from 'node:fs'
import {guidance,policy} from './pace'
import {context,folder} from './coding'
import {check,read,save,digest,generate,prepareReads,root,out} from './worker'
import {logSource,reviewLog} from './log-review'
import {advise} from './manager'
import {dedicatedSuite,originals} from './contracts'
type Draft={abi:string,code:string,test:string,before:string,after:string}
export function parse(source:string,answer:string):Draft{
 const p=JSON.parse(answer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))
 if(p.blocked)throw Error('Missing dependency: '+String(p.blocked).slice(0,300))
 for(const k of ['abi','code','test','before','after'])if(typeof p[k]!=='string'||!p[k].trim())throw Error('Missing '+k)
 if(p.code.length>40000||p.test.length>16000)throw Error('Requires decomposition')
 if(!p.code.startsWith('// Original: '+source+'\nnamespace candidate\n'))throw Error('Source or namespace mismatch')
 if(!/\bpub\s+(?:fn|struct|enum|trait|const)\b/.test(p.code))throw Error('No public API')
 if(p.code.split(p.before).length!==2||p.before===p.after||p.before.length>240||p.after.length>240)throw Error('Require a unique semantic change')
 if(/\b(fn|extern|test|unsafe|import|namespace|return|while|loop|Package|fail)\b|[@{};]/i.test(p.test.replace(/"(?:[^"\\\r\n]|\\.)*"/g,'""')))throw Error('Use only straight-line lets and assertions')
 p.test=p.test.replace(/^(\s*)assert\(/gm,'$1assert (')
 const lines=p.test.split('\n').map((l:string)=>l.trim()).filter(Boolean)
 if(lines.some((l:string)=>! /^(let |assert |[a-zA-Z_]\w*\.)/.test(l)))throw Error('Unsupported assertion syntax')
 if(new Set(lines.filter((l:string)=>/^assert /.test(l)&&!/^assert (true|false|\d+\s*==)/.test(l))).size<4)throw Error('Need four distinct behavioral assertions')
 return p
}
export async function exercise(source:string,answer:string,run:string){
 const p=parse(source,answer)
 const baseline=join(run,'baseline'),mutant=join(run,'mutant')
 const status=await check(baseline,p.code,source,p.test)
 if(status!=='contract-pass'){
  const log=join(baseline,status==='test-failed'?'test.log':'check.log')
  throw Error(status+' '+(existsSync(log)?read(log).slice(0,1300):''))
 }
 const wrong=p.code.replace(p.before,()=>p.after)
 const broken=await check(mutant,wrong,source,p.test)
 if(broken!=='test-failed'||!read(join(mutant,'test.log')).includes('assertion_failed'))throw Error('Mutation must compile and fail an assertion. Got '+broken)
 return p
}
export async function codeJob(source:string,model:string,slot:number,group:number,replayOnly=false){
 if(dedicatedSuite(source))throw Error('Dedicated suite adapter required')
 const dir=folder(source)
 mkdirSync(dir,{recursive:true})
 const {prompt,kt,key:packetKey,links}=context(source)
 const key=digest(JSON.stringify(['whole-v1',model,packetKey,prompt]))
 const draft=join(dir,'draft.json')
 let prev=existsSync(draft)?JSON.parse(read(draft)):null
 const run=mkdtempSync(join(dir,'trial-'))
 let feedback=''
 try{
  if(!prev||prev.source!==source||prev.key!==key||prev.retry){
   if(replayOnly)throw Error("No matching repair draft")
   if(prev?.key===key&&prev?.retry)feedback='\nPrevious attempt (data):\n'+prev.answer.slice(0,16000)+'\nFix this problem: '+prev.retry
   prepareReads(run,source,links)
   save(join(run,'source.kt'),kt)
   save(join(run,'interfaces.txt'),prompt.split('Kotlin:')[0])
   save(join(run,'tests.txt'),links.map((f:string)=>'--- '+f+'\n'+read(join(f.startsWith('blood/')?root:join(out,'source'),f))).join('\n'))
   save(join(run,'coverage.txt'),'Construct implementation, tests and a mutation.')
   save(join(run,'coding.txt'),source)
   const mode=policy()
   save(join(run,'strategy.json'),{mode,at:Date.now()})
   const response=await generate(run,model,prompt+feedback+'\n'+guidance(mode))
   prev={source,key,provider:model,answer:response.answer}
   save(draft,prev)
  }
  const p=await exercise(source,prev.answer,run)
  const methods=await originals(source,join(run,'baseline'))
  const evidence=JSON.stringify(p)
  if(evidence.length+kt.length>100000)throw Error('Full review requires splitting')
  const reviewed=source===logSource && await reviewLog(kt,p,(task,part)=>advise(source,task,part))
  const scope=reviewed
   ? 'Judge the entire port for integration. Two separate reviews checked the exact baseline sections. Focus on interactions across the tag/filter and backend boundary, host obligations, tests and mutation. Flag any defect anywhere. Give one decisive verdict.'
   : 'Judge the entire port against the Kotlin including edge cases and host boundaries.'
  const verdict=await advise(source,scope+' Return ACCEPT only if correct, tests meaningfully exercise the source and mutation reflects a real bug. Otherwise return REJECT and first defect. The code field is the baseline under review. The before and after fields describe a deliberately broken mutation tested separately. Never treat after as shipped code.',evidence)
  if(!verdict)throw Error('No review available')
  save(join(run,'review.txt'),verdict)
  if(!/^ACCEPT[.!]?$/i.test(verdict.trim()))throw Error('Review: '+verdict.slice(0,400))
  const pkg=join(run,'baseline')
  const row={source,model:prev.provider,slot,group,dir:pkg,methods,test:p.test,sha256:digest(read(join(pkg,'pkg/candidate.blood'))),status:'contract-pass',evidence:'model-reviewed mutation test'}
  save(join(run,'result.json'),row)
  return row
 }catch(e){
  const reason=String(e).slice(0,1600)
  if(prev&&prev.key===key&&!reason.includes('No review available'))save(draft,{...prev,retry:reason})
  save(join(run,'error.json'),{source,reason})
  throw e
 }
}
if(import.meta.main){
 const source=process.argv[2]
 const p=folder(source)
 const draft=JSON.parse(read(join(p,'draft.json')))
 const test=await exercise(source,draft.answer,mkdtempSync(join(p,'probe-')))
 console.log('Baseline and mutation verified',source,test.abi)
}
