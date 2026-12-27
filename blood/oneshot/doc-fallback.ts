// Original: web/BUILDING.md
import {appendFileSync,existsSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {root,out,read,save,digest} from './worker'
import {museDocs} from './prefix'
export function reused(rows:any[],hash:string){
 return Array.isArray(rows)&&rows.some(r=>r.mode==='repeat'&&r.hash===hash&&!r.error&&r.input>0&&r.output>0&&r.cached>=r.input/2)
}
if(import.meta.main){
 const deadline=Date.parse(process.argv[2])
 if(!Number.isFinite(deadline))throw Error('Supply ISO deadline')
 const result=join(out,'muse-compare.json'),state=join(out,'fallback-'+deadline+'.json')
 const note=(message:string)=>{
  save(state,{deadline:new Date(deadline).toISOString(),message})
  appendFileSync(join(root,'progress.md'),'\n'+new Date().toISOString()+' · '+message+'\n')
  console.log(message)
 }
 const hash=digest(museDocs('full'))
 note('Muse 42K fallback armed for '+new Date(deadline).toISOString()+' unless the full repeat reuses at least half of its input tokens.')
 while(Date.now()<deadline)await Bun.sleep(Math.min(30000,Math.max(0,deadline-Date.now())))
 let success=false
 try{
  if(existsSync(result)&&statSync(result).mtimeMs>=deadline-3600000)
   success=reused(JSON.parse(read(result)),hash)
 }catch{}
 if(success)note('Full Muse repeat demonstrated reuse. Skipping 42K fallback.')
 else{
  note('Full repeat did not demonstrate sufficient reuse by the deadline. Starting the 42K Muse comparison.')
  const run=Bun.spawn([process.execPath,join(import.meta.dir,'doc-bench.ts'),'--42k'],{cwd:root,stdout:'inherit',stderr:'inherit'})
  const status=await run.exited
  note(status===0?'Muse 42K comparison completed. See muse-42k-bench.json.':'Muse 42K comparison failed. See blood-doc-fallback session output.')
  process.exitCode=status
 }
}
