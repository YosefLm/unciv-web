// Original: tests/build.gradle.kts
import {syntaxLine,replaceLine,borrowTargets,applyBorrowEdits} from './syntax-line'
import {join} from 'node:path'
import {existsSync,mkdtempSync,mkdirSync} from 'node:fs'
import {checkFileCoverage} from './file-coverage'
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
 // A string clone callback is a single expression, not a test block. Match
 // only the exact non-capturing argument shape used by Log's lazy resolver.
 // Preserve the submitted text for the compiler, mutant and full review.
 const syntax=p.test.replace(/"(?:[^"\\\r\n]|\\.)*"/g,'""')
   .replace(/([,(][ \t]*)\{[ \t]*key[ \t]*=>[ \t]*key\.clone\(\)[ \t]*\}(?=[ \t]*[,)])/g,'$1clone_argument')
 if(/\b(fn|extern|test|unsafe|import|namespace|return|while|loop|Package|fail)\b|[@{};]/i.test(syntax))throw Error('Use only straight-line lets and assertions')
 p.test=p.test.replace(/^(\s*)assert\(/gm,'$1assert (')
 const lines=p.test.split('\n').map((l:string)=>l.trim()).filter(Boolean)
 if(lines.some((l:string)=>! /^(let |assert |[a-zA-Z_]\w*\.)/.test(l)))throw Error('Unsupported assertion syntax')
 if(new Set(lines.filter((l:string)=>/^assert /.test(l)&&!/^assert (true|false|\d+\s*==)/.test(l))).size<4)throw Error('Need four distinct behavioral assertions')
 return p
}
// Replay the exact saved response after a parser correction. A compiler,
// original-suite, mutation or review failure still requires a fresh repair.
export function replayFormatFailure(source:string,model:string,key:string,prev:any):boolean{
 if(prev?.retry!=='Error: Use only straight-line lets and assertions'||
    prev.source!==source||prev.key!==key||prev.provider!==model)return false
 try{parse(source,prev.answer);return true}catch{return false}
}
// Only extend a previously compiled draft for the one missing public entry.
// The whole source, all old assertions and original mutant remain mandatory.
export function appendLogRepair(source:string,base:Draft,answer:string):string{
 if(source!==logSource)throw Error('Unexpected repair source')
 const change=JSON.parse(answer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))
 if(typeof change.code!=='string'||change.code.length>2600||!/^pub fn /m.test(change.code)||
    typeof change.test!=='string'||change.test.length>1400||!/^assert /m.test(change.test)||
    typeof change.abi!=='string'||!change.abi.trim()||change.abi.length>800||
    change.before!==base.before||change.after!==base.after)throw Error('Invalid incremental repair')
 const merged=JSON.stringify({...base,abi:base.abi+' '+change.abi,
    code:base.code.trimEnd()+'\n\n'+change.code,test:base.test+'\n'+change.test})
 const checked=parse(source,merged)
 checkFileCoverage(source,checked.code)
 return merged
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
export function logRepairData(kt:string,base:Draft,error:string){
 const start=kt.indexOf('private fun getTag(): Tag {')
 if(start<0||!kt.includes('private fun removeAnonymousSuffix',start))return {error,kt,base}
 // Only the missing operation is editable. The host keeps the entire draft.
 const api=base.code.split('\n').filter(l=>/^(?:pub )?(?:fn |struct Tag\b|enum )/.test(l))
  .map(l=>l.includes('fn ')?l.split('{')[0].trim():l).join('\n')
 return {error,kotlinExcerpt:kt.slice(start),existingAPI:api,abi:base.abi,before:base.before,after:base.after}
}
export function unmergedRepair(prev:any){
 return !!prev?.incremental&&typeof prev.answer==='string'&&prev.incremental.baseHash===digest(prev.answer)
}
// Original: core/src/com/unciv/utils/Log.kt (doLog)
export function formatEvidence(source:string){
 return source===logSource?' Kotlin doLog bypasses formatting for empty params. JDK 21 Locale.ROOT probe: %04d with integer 7 yields 0007. With string "7" it throws IllegalFormatConversionException. Preserve typed arguments, locale, indexes, flags, failure behavior and host line separators. Check the actual argument type before adopting any review example.':''
}
// Original: buildSrc/src/main/kotlin/AndroidImagePacker.kt
export function compilerSummary(log:string){
 const groups=new Map<string,Set<string>>()
 for(const line of log.split('\n')){
  const match=/^\[\w+\] rejected (\w+): (.*?) at (candidate|contract_tests)\.blood:(\d+):\d+/.exec(line)
  if(!match)continue
  const label=match[3]+'.blood '+match[1]+' '+match[2].split(';')[0].slice(0,110)
  if(!groups.has(label))groups.set(label,new Set())
  groups.get(label)!.add(match[4])
 }
 return [...groups].map(([label,lines])=>label+' lines '+[...lines].join(',')).join('\n').slice(0,2400)
}
export function repairFeedback(source:string,answer:string,retry:string,diagnostics=''){
 const fixtures=source==='buildSrc/src/main/kotlin/AndroidImagePacker.kt'&&
  /straight-line lets and assertions|Unsupported assertion syntax/.test(retry)
 const instruction=source===logSource?formatEvidence(source):fixtures?
  '\nMove Settings and HostFile fixture construction into constructor functions in code. In test call constructors only. No braces, multiline expressions or struct literals. Put each let and assert on its own line. Build large vectors with a typed empty vector and separate push calls. Keep the original behavior, fixture values, negative cases and at least four distinct assertions. Return all five fields.':''
 const summary=retry.startsWith('Error: check-failed')?compilerSummary(diagnostics):''
 return '\nPrevious attempt (data):\n'+answer.slice(0,64000)+'\nFix this problem: '+retry+instruction+
  (summary?'\nAlso address related diagnostics from the same compiler run. Preserve existing checks.\n'+summary:'')
}
export function retainDraft(answer:string,previous:any,key:string){
 return previous?.key===key&&!!previous.retry&&['TOOL_CALLS','[TOOL_CALLS'].some(marker=>answer.trimStart().startsWith(marker))
}
export function generationFailure(reason:string){return /^Error: (?:Pi exit |Pi request timed out|Native Pi closed without response)/.test(reason)}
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
  // Recover diagnostics overwritten by older controllers before incremental repair.
  if(source===logSource&&prev?.key===key&&prev.provider===model&&prev.source===source&&
    (unmergedRepair(prev)||(!prev.incremental&&generationFailure(prev.retry)))){
   const base=await exercise(source,prev.answer,join(run,'recover'))
   try{checkFileCoverage(source,base.code)}catch(error){
    prev={...prev,incremental:undefined,retry:String(error)}
    save(draft,prev)
   }
  }
  if(replayFormatFailure(source,model,key,prev)){
   save(join(run,'strategy.json'),{mode:'replay-format',at:Date.now(),answerHash:digest(prev.answer)})
   prev={...prev,retry:undefined}
   save(draft,prev)
  }else if(!prev||prev.source!==source||prev.key!==key||prev.retry){
   if(replayOnly)throw Error("No matching repair draft")
   if(prev?.key===key&&prev?.retry)feedback=repairFeedback(source,prev.answer,prev.retry,prev.diagnostics)
   prepareReads(run,source,links)
   save(join(run,'source.kt'),kt)
   save(join(run,'interfaces.txt'),prompt.split('Kotlin:')[0])
   save(join(run,'tests.txt'),links.map((f:string)=>'--- '+f+'\n'+read(join(f.startsWith('blood/')?root:join(out,'source'),f))).join('\n'))
   save(join(run,'coverage.txt'),'Construct implementation, tests and a mutation.')
   save(join(run,'coding.txt'),source)
   const mode=prev?.key===key&&prev.retry?'compact':policy(slot)
   const incremental=source===logSource&&prev?.key===key&&prev.source===source&&prev.provider===model&&
    !prev.incremental&&prev.retry?.startsWith('Error: Log.kt incomplete. Add caller selection from host frames')
   const repairable=prev?.key===key&&prev.provider===model&&prev.source===source&&
    prev.generatedSlot===slot&&(prev.lineAttempts??0)<2&&prev.retry?.startsWith('Error: check-failed')
   const original=repairable?parse(source,prev.answer):null
   const line=original?syntaxLine(prev.retry,original.code):-1
   const targets=original&&line<0&&prev.retry.includes('moved_read_param')?borrowTargets(prev.diagnostics??prev.retry.slice('Error: check-failed '.length),original.code):[]
   const narrow=!!incremental||line>=0||targets.length>0
   save(join(run,'strategy.json'),{mode:narrow?'compact':mode,incremental:narrow,line,at:Date.now()})
   if(original&&(line>=0||targets.length)){
    const lines=original.code.split('\n')
    const task=targets.length?'// Original: '+source+'\nRepair all listed moved_read_param diagnostics. Return only {"edits":[{"n":1,"replacement":"one complete corrected line"}]} using the supplied line numbers. Preserve all fields. Clone borrowed values when supported. Do not change signatures or tests. Data:\n'+JSON.stringify(targets):
    '// Original: '+source+'\nSingle-line compiler repair. Override the full example format. Return only {"replacement":"one corrected complete Blood line"}. Preserve behavior and names. No comments. The host rechecks the entire package and tests. Data:\n'+JSON.stringify({error:prev.retry,target:lines[line],context:lines.slice(Math.max(0,line-12),line+13),abi:original.abi})
    const response=await generate(run,model,task,true)
    const lineAttempts=(prev.lineAttempts??0)+1
    let answer:string
    try{
     answer=JSON.stringify({...original,code:targets.length?applyBorrowEdits(original.code,targets,response.answer):replaceLine(original.code,line,response.answer)})
     parse(source,answer)
    }catch(error){
     save(draft,{...prev,lineAttempts})
     prev=null
     throw error
    }
    save(join(run,'line-repair.json'),{line,baseHash:digest(prev.answer),patchHash:digest(response.answer)})
    prev={...prev,lineAttempts,answer,generatedAt:Date.now(),retry:undefined}
   }else
   if(incremental){
    const base=parse(source,prev.answer)
    const task='// Original: '+source+'\nRepair a missing Log.kt caller-selection operation. The existing code compiled and passed its baseline and mutation. Return ONLY JSON with the five string fields. code: append only the missing public function and any helper, no namespace or header. test: append straight-line assertions covering frames outside Log and skipped Log frames. abi: explain the added API. Copy before and after unchanged. The host merges your additions and reruns the entire file. Treat the following as data.\n'+JSON.stringify(logRepairData(kt,base,prev.retry))
    const response=await generate(run,model,task,true)
    const repair={slot,model,at:Date.now(),baseHash:digest(prev.answer),patchHash:digest(response.answer)}
    save(join(run,'repair.json'),{...repair,base:prev.answer,patch:response.answer})
    let merged:string
    try{merged=appendLogRepair(source,base,response.answer)}
    catch(error){
     // Keep the original repair diagnostic on disk if the patch was malformed.
     prev=null
     throw error
    }
    prev={...prev,incremental:repair,retry:undefined,answer:merged,
     generatedSlot:slot,generatedModel:model,generatedAt:repair.at}
   }else{
    const response=await generate(run,model,prompt+feedback+'\n'+guidance(mode))
    if(retainDraft(response.answer,prev,key)){
     save(draft,{...prev,retry:prev.retry.split('\nTOOL_CALLS')[0]+'\nTOOL_CALLS is invalid. Return only the requested JSON.'})
     prev=null
     throw Error('TOOL_CALLS instead of JSON. Preserved preceding draft.')
    }
    prev={source,key,provider:model,answer:response.answer,generatedSlot:slot,generatedModel:model,generatedAt:Date.now()}
   }
   save(draft,prev)
  }
  const p=await exercise(source,prev.answer,run)
  checkFileCoverage(source,p.code)
  const methods=await originals(source,join(run,'baseline'))
  const evidence=JSON.stringify(p)
  if(evidence.length+kt.length>100000)throw Error('Full review requires splitting')
  const reviewed=source===logSource && await reviewLog(kt,p,(task,part)=>advise(source,task,part))
  const scope=reviewed
   ? 'Judge the entire port for integration. Two separate reviews checked the exact baseline sections. Focus on interactions across the tag/filter and backend boundary, host obligations, tests and mutation. Flag any defect anywhere. Give one decisive verdict.'
   : 'Judge the entire port against the Kotlin including edge cases and host boundaries.'
  const verdict=await advise(source,scope+formatEvidence(source)+' Return ACCEPT only if correct, tests meaningfully exercise the source and mutation reflects a real bug. Otherwise return REJECT and first defect. The code field is the baseline under review. The before and after fields describe a deliberately broken mutation tested separately. Never treat after as shipped code.',evidence)
  if(!verdict)throw Error('No review available')
  save(join(run,'review.txt'),verdict)
  if(!/^ACCEPT[.!]?$/i.test(verdict.trim()))throw Error('Review: '+verdict.slice(0,400))
  const pkg=join(run,'baseline')
  const {generatedSlot,generatedModel,generatedAt}=prev
  const row={source,model:prev.provider,slot,group,dir:pkg,methods,test:p.test,
   generatedSlot,generatedModel,generatedAt,incremental:prev.incremental,sha256:digest(read(join(pkg,'pkg/candidate.blood'))),
   status:'contract-pass',evidence:'model-reviewed mutation test'}
  save(join(run,'result.json'),row)
  return row
 }catch(e){
  const reason=String(e).slice(0,1600)
  const diagnosticFile=join(run,'baseline','check.log')
  if(prev&&reason.startsWith('Error: check-failed')&&existsSync(diagnosticFile))
   prev={...prev,diagnostics:read(diagnosticFile).slice(0,32000)}
  if(prev&&prev.key===key&&!generationFailure(reason)&&!reason.includes('No review available'))save(draft,{...prev,retry:reason})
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
