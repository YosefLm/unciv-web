// Original: web/BUILDING.md
import {online} from './warm'
import {repairNext} from './repair'
import {reviewNext} from './audit'
import {escalate} from './escalate'
import {join} from 'node:path'
import {existsSync,appendFileSync,readdirSync,statSync,unlinkSync,rmdirSync,mkdirSync} from 'node:fs'
import {out,root,read,save,models,digest} from './worker'
const base=join(out,'tested',models[0])
type Proc={id:number,parent:number,name:string,cmd:string,age:number}
const command=(args:string[])=>Bun.spawnSync(args,{cwd:root,timeout:20000,windowsHide:true})
function ps(script:string){
 const result=Bun.spawnSync(['pwsh','-NoProfile','-NonInteractive','-Command',script],{cwd:root,timeout:45000,windowsHide:true})
 if(result.exitCode!==0)throw Error('Windows process query failed')
 return result.stdout.toString().trim()
}
function inventory():Proc[]{
 return JSON.parse(ps("$ErrorActionPreference='Stop'; $now=Get-Date; $rows=@(Get-CimInstance Win32_Process -Filter \"Name='bun.exe' OR Name='pi.exe' OR Name='node.exe' OR Name='loom-serve.exe'\" | ForEach-Object { @{id=$_.ProcessId;parent=$_.ParentProcessId;name=$_.Name;cmd=$_.CommandLine;age=[int]($now-$_.CreationDate).TotalSeconds} }); ConvertTo-Json -Compress -InputObject $rows"))
}
const stamp=()=>new Date().toISOString()
function note(text:string){
 appendFileSync(join(root,'progress.md'),'\n'+stamp()+' · Local watchdog '+text+'\n')
}
function alive(pid:number){
 try{process.kill(pid,0);return true}catch(e:any){return e.code!=='ESRCH'}
}
export function releaseDead(dir:string,live=alive){
 if(!existsSync(dir))return
 for(const item of readdirSync(dir,{withFileTypes:true})){
  if(!item.isDirectory()||!(/^(?:slot-[01]|scheduler|gate-\d+|[a-f0-9]{20}(?:\.json)?)\.lock$/).test(item.name))continue
  const lock=join(dir,item.name),file=join(lock,'pid')
  if(Date.now()-statSync(lock).mtimeMs<15000)continue
  if(existsSync(file)){
   const pid=Number(read(file))
   if(!Number.isSafeInteger(pid)||pid<1||live(pid))continue
   unlinkSync(file)
  }
  if(readdirSync(lock).length===0)rmdirSync(lock)
 }
}
// Retain only a fingerprint of the visible output. Ignore the animated status footer.
export function activityTracker(){
 const last=new Map<number,{pid:number,hash:string,at:number}>()
 return (slot:number,pid:number,pane:string,now:number)=>{
  const visible=pane.trimEnd().split(/\r?\n/).slice(0,-5).join('\n').trim()
  if(!visible)return 0
  const hash=digest(visible)
  const old=last.get(slot)
  if(!old||old.pid!==pid||old.hash!==hash){
   last.set(slot,{pid,hash,at:now})
   return 0
  }
  return Math.floor((now-old.at)/1000)
 }
}
const idleFor=activityTracker()
function piFor(rows:Proc[],slot:number){
 const group=rows.filter(p=>['pi.exe','node.exe'].includes(p.name)&&p.cmd?.includes(join(out,'native-'+slot)+' ')&&p.cmd.includes('oneshot\\pi.ts'))
 return group.filter(p=>!group.some(parent=>parent.id===p.parent))
}
export function decide(rows:Proc[],slot:number,ageLimit=2100){
 const workers=rows.filter(p=>p.name==='bun.exe'&&p.cmd?.replaceAll('\\','/').endsWith(' blood/oneshot/continuous.ts '+slot))
 const pis=piFor(rows,slot)
 if(workers.length>1||pis.length>1)return 'duplicate'
 if(pis.some(p=>p.age>ageLimit))return 'timeout'
 if(workers.length)return pis.length?'running':'controller only'
 if(pis.length)return 'draining'
 return 'restart'
}
function mux(...args:string[]){return command(['psmux',...args])}
export function atPrompt(pane:string,cursor:string){
 const pos=/^pwsh (\d+) (\d+)$/.exec(cursor.trim())
 const prompt='PS '+root+'>'
 return !!pos&&Number(pos[1])===prompt.length+1&&pane.split(/\r?\n/)[Number(pos[2])]?.trimEnd()===prompt
}
export function launch(session:string,line:string){
 const has=mux('has-session','-t',session)
 if(has.exitCode!==0){
  if(mux('new-session','-d','-s',session,'-c',root,'pwsh','-NoProfile').exitCode!==0)return false
  Bun.sleepSync(500)
 }
 const deadline=Date.now()+(has.exitCode===0?0:10000)
 do{
 const pane=mux('capture-pane','-t',session,'-p').stdout.toString().trimEnd()
 const cursor=mux('list-panes','-t',session,'-F','#{pane_current_command} #{cursor_x} #{cursor_y}').stdout.toString()
 if(atPrompt(pane,cursor))return mux('send-keys','-t',session,line,'Enter').exitCode===0
 if(Date.now()>=deadline)return false
 Bun.sleepSync(300)
 }while(true)
}
export function monitor(){
 const rows=inventory()
 if(import.meta.main){
  void online('remote').catch(e=>console.error('Remote NemoChonk warm-up',String(e)))
  void online('nemo',rows.find(r=>r.name==='loom-serve.exe')?.id).catch(e=>console.error('Nemo warm-up',String(e)))
 }
 releaseDead(base)
 releaseDead(join(out,'coverage'))
 const states=[]
 const reconnect:number[]=[]
 const idleSeconds:number[]=[]
 for(const slot of [0,1]){
  const session='blood-pilot-'+slot
  const roots=piFor(rows,slot)
  const stale=roots.filter(p=>p.name==='node.exe'&&!rows.some(r=>r.id===p.parent)&&p.age>1800)
  for(const p of stale)command(['taskkill.exe','/PID',String(p.id),'/T','/F'])
  const current=rows.filter(r=>!stale.includes(r))
  let action=decide(current,slot)
  const child=piFor(current,slot)[0]
  const idle=child?idleFor(slot,child.id,mux('capture-pane','-t',session,'-p').stdout.toString(),Date.now()):0
  idleSeconds.push(idle)
  if(action==='running'&&idle>=720)action='timeout'
  if(action==='timeout'&&child){
   note('slot '+slot+' Pi timeout after '+child.age+'s, unchanged output '+idle+'s. Requesting recovery.')
   if(child.cmd.includes(join(out,'native-'+slot))){
    // Signal only the timed-out process tree. Escape can abort a newer request.
    command(['taskkill.exe','/PID',String(child.id),'/T','/F'])
   }
  }
  if(action==='restart'){
   const missing=mux('has-session','-t',session).exitCode!==0
   const launched=launch(session,'Clear-Host; bun blood/oneshot/continuous.ts '+slot)
   action=launched?'restarted':'waiting for safe prompt'
   if(launched&&missing)reconnect.push(slot)
   if(launched)note('restarted slot '+slot+' from its checkpoint.')
  }
  states.push(action)
 }
 if(reconnect.length)command(['wt.exe','-w','new','--maximized','new-tab','--title','NemoChonk 0 - Blood','--suppressApplicationTitle','psmux','attach-session','-t','blood-pilot-0',';','split-pane','-V','--title','NemoChonk 1 - Blood','--suppressApplicationTitle','psmux','attach-session','-t','blood-pilot-1'])
 const ledger=join(base,'verified.json')
 const count=existsSync(ledger)?JSON.parse(read(ledger)).length:0
 const status={time:stamp(),pid:process.pid,states,count,idleSeconds}
 save(join(out,'watchdog.json'),status)
 console.log(status.time,states.join(', '),count,'passing')
}
if(import.meta.main){
 const lock=join(out,'watchdog.lock')
 mkdirSync(out,{recursive:true})
 try{mkdirSync(lock)}catch{
  const file=join(lock,'pid')
  if(!existsSync(file)||alive(Number(read(file))))process.exit(0)
  unlinkSync(file);rmdirSync(lock);mkdirSync(lock)
 }
 save(join(lock,'pid'),String(process.pid))
 let consulting=false,reviewing=false,repairing=false
 try{
  while(!existsSync(join(out,'watchdog.stop'))){
   try{monitor()}catch(e){console.error(stamp(),String(e))}
   if(!reviewing){
    reviewing=true
    void reviewNext().catch(e=>console.error(stamp(),String(e))).finally(()=>{reviewing=false})
   }
   if(!repairing){
    repairing=true
    void repairNext().catch(e=>console.error(stamp(),String(e))).finally(()=>{repairing=false})
   }
   if(!consulting){
    consulting=true
    void escalate().catch(e=>console.error(String(e))).finally(()=>{consulting=false})
   }
   await Bun.sleep(30000)
  }
  while(repairing)await Bun.sleep(500)
 }finally{unlinkSync(join(lock,'pid'));rmdirSync(lock)}
}
