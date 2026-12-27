// Original: web/BUILDING.md
import {originals} from './contracts'
import {join} from 'node:path'
import {appendFileSync, mkdirSync, mkdtempSync} from 'node:fs'
import {check, digest, log, read, root, save} from './worker'

type Row = {source:string, dir:string, status:string, sha256:string|null, test:string}

function candidate(row:Row) {
 const code=read(join(row.dir,'pkg','candidate.blood'))
 if(!row.sha256 || digest(code)!==row.sha256)throw Error('Candidate hash mismatch for '+row.source)
 if(!code.startsWith('// Original: '+row.source+'\n'))throw Error('Original reference mismatch for '+row.source)
 return code
}

// The isolated compiler checks the drafts. The browser exercises only the integrated port.
export async function verifyBatch(rows:Row[],dest:string){
 if(!rows.length || new Set(rows.map(x=>x.source)).size!==rows.length)throw Error('Empty or duplicate batch')
 mkdirSync(dest,{recursive:true})
 const run=mkdtempSync(join(dest,'verify-'))
 const report=join(run,'report.json')
 if(rows.some(x=>x.status!=='contract-pass'||!x.test.trim()))throw Error('Untested batch member')
 const passed=rows
 const results:{source:string,status:string,sha256:string|null}[]=[]
 const snapshot=(state:string)=>save(report,{state,assessed:rows.length,eligible:passed.length,results})
 log('Verification',run,passed.length,'eligible drafts of',rows.length)
 snapshot('checking')
 try{
  for(const [index,row] of passed.entries()){
   log('Rechecking',index+1,'/',passed.length,row.source)
   const isolated=join(run,String(index+1))
   const status=await check(isolated,candidate(row),row.source,row.test)
   if(status!==row.status)throw Error(row.source+' changed from '+row.status+' to '+status)
   if(digest(read(join(isolated,'pkg','candidate.blood')))!==row.sha256)throw Error('Compiler input changed for '+row.source)
   await originals(row.source,isolated)
   results.push({source:row.source,status,sha256:row.sha256})
   snapshot('checking')
  }
  snapshot('integrated build')
  const build=join(run,'build.log')
  const errors=join(run,'stderr.log')
  log('Verifying native tests and hybrid browser parity',build)
  const proc=Bun.spawn(['pwsh','-NoProfile','-File','blood/run.ps1','-Verify'],{
   cwd:root, stdin:'ignore', stdout:'pipe', stderr:'pipe'
  })
  const capture=async (stream:ReadableStream<Uint8Array>,file:string)=>{
   for await(const chunk of stream)appendFileSync(file,chunk)
  }
  const heartbeat=setInterval(()=>log('Integrated verification running',build),30000)
  try{
   const [code]=await Promise.all([proc.exited,capture(proc.stdout,build),capture(proc.stderr,errors)])
   if(code!==0)throw Error('Integrated verification failed with exit '+code+' in '+run)
  }finally{clearInterval(heartbeat)}
  const images=new Set([...read(build).matchAll(/^([^\r\n]+\.png) SHA-256 [0-9a-f]{64}\r?$/gm)].map(x=>x[1]))
  if(images.size<19)throw Error('Incomplete browser verification in '+build)
  for(const row of passed)candidate(row)
  snapshot('passed')
  log('Verified',results.length,'isolated candidates and',images.size,'integrated browser checkpoints')
 }catch(error){
  snapshot('failed: '+String(error))
  throw error
 }
}
