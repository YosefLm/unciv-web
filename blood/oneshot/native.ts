// Original: web/BUILDING.md
import {writeFileSync,renameSync} from 'node:fs'
// Run inside Pi. Only persist final code and numeric usage, never internal reasoning.
export default function native(pi:any){
 const target=process.env.BLOOD_RESPONSE
 if(!target)throw Error('Missing native response path')
 pi.on('session_start',async(_:any,ctx:any)=>{
  ctx.ui.setStatus('blood',process.env.BLOOD_TASK)
 })
 pi.on('agent_end',async(event:any,ctx:any)=>{
  const replies=event.messages.filter((m:any)=>m.role==='assistant')
  const m=replies.at(-1)
  const usage:Record<string,number>={}
  for(const reply of replies)for(const [key,value] of Object.entries(reply.usage??{}))
    if(typeof value==='number')usage[key]=(usage[key]||0)+value
  const answer=m?.content.filter((p:any)=>p.type==='text').map((p:any)=>p.text).join('')??''
  writeFileSync(target+'.tmp',JSON.stringify({answer,usage,reason:m?.stopReason,error:m?.errorMessage}))
  renameSync(target+'.tmp',target)
  ctx.shutdown()
 })
}
