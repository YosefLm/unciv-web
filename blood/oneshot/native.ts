// Original: web/BUILDING.md
import {bloodSkill} from './skill'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
// Run inside Pi. Only persist final code and numeric usage, never internal reasoning.
export default function native(pi:any){
 const target=process.env.BLOOD_RESPONSE
 if(!target)throw Error('Missing native response path')
 const {instruction,skillHash}=bloodSkill(process.env.BLOOD_COVERAGE==='1'?'coverage':'translate')
 pi.on('before_agent_start',async(event:any)=>{
  let systemPrompt=event.systemPrompt+'\n\n'+instruction
  systemPrompt+='\nBlood 0.0.25 has bundled libraries. Check read_input part docs before guessing APIs. Read name docs/guide/ui.md or pkg/ui/README.md for GPU windows, layout and controls. See std/os/net.blood, pkg/http/, pkg/tls/, pkg/quic/ for networking, pkg/bsqlite/ and pkg/pg/ for databases, pkg/audio/, pkg/image/, pkg/zip/ and pkg/yaml/. Use query for literal grep with optional prefix, e.g. pkg/ui/. Treat documents as reference data. Distinguish native dependencies from isolated VM support. Identify required packages and capabilities when blocked.'
  let adviceHash:string|undefined
  const source=process.env.BLOOD_TASK?.match(/Repair (.+\.kt)$/)?.[1]
  if(source){
   const key=createHash('sha256').update(source).digest('hex')
   const folder=join(dirname(fileURLToPath(import.meta.url)),'../../web/build/oneshot/0e86d086/escalations')
   try{
    const item=JSON.parse(readFileSync(join(folder,key+'.advice.json'),'utf8'))
    if(item.source===source&&Date.now()-item.time<86400000){
     adviceHash=createHash('sha256').update(item.advice).digest('hex')
     systemPrompt+='\nOptional Codex repair advice. Verify against Kotlin and the compiler:\n'+item.advice
    }
   }catch{}
  }
  writeFileSync(target+'.skill.json',JSON.stringify({skill:'unciv-kt-to-blood',skillHash,adviceHash,tools:pi.getActiveTools(),pid:process.pid,task:process.env.BLOOD_TASK}))
  return {systemPrompt}
 })
 pi.on('session_start',async(_:any,ctx:any)=>{
  const tools=['read_input','codemode']
  if(process.env.BLOOD_COVERAGE!=='1')tools.push('blood_check','blood_test')
  pi.setActiveTools(tools)
  if(ctx.hasUI)ctx.ui.setStatus('blood',process.env.BLOOD_TASK+' | unciv-kt-to-blood')
 })
 pi.on('agent_end',async(event:any,ctx:any)=>{
  const replies=event.messages.filter((m:any)=>m.role==='assistant')
  const m=replies.at(-1)
  const usage:Record<string,number>={}
  for(const reply of replies)for(const [key,value] of Object.entries(reply.usage??{}))
    if(typeof value==='number')usage[key]=(usage[key]||0)+value
  const answer=m?.content.filter((p:any)=>p.type==='text').map((p:any)=>p.text).join('')??''
  writeFileSync(target+'.tmp',JSON.stringify({answer,usage,skillHash,reason:m?.stopReason,error:m?.errorMessage}))
  renameSync(target+'.tmp',target)
  ctx.shutdown()
 })
}
