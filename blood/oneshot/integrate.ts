// Original: tests/build.gradle.kts
// Reproducible, isolated VM regression packages. These are not application bindings.
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readdirSync,realpathSync,renameSync,writeFileSync} from 'node:fs'
import {basename,join,relative,isAbsolute,resolve,sep} from 'node:path'
import {check,digest,models,out,read,root,save} from './worker'
import {originalPorts} from './original-suites'
import {originals} from './contracts'

const suite=join(root,'blood','candidate_suite')
const files=['candidate.blood','contract_tests.blood','package.blood']
type Row={source:string,dir:string,status:string,sha256:string,test:string,methods:string[]}
type Entry={source:string,code:string,test:string,methods:string[]}
const directory=(source:string)=>basename(source,'.kt')+'-'+digest(source).slice(0,16)

function inside(base:string,path:string){
 const name=relative(base,path)
 if(!name||name==='..'||name.startsWith('..'+sep)||isAbsolute(name))throw Error('Invalid package path')
 let current=base
 for(const part of name.split(sep)){
  current=join(current,part)
  if(lstatSync(current).isSymbolicLink())throw Error('Linked package path')
 }
 if(realpathSync(current)!==resolve(current))throw Error('Redirected package path')
 return current
}

function validateSource(source:string){
 if(!/^(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+\.kt$/.test(source))throw Error('Invalid original path')
 const base=existsSync(join(root,source))?root:join(out,'source')
 if(!lstatSync(inside(base,join(base,source))).isFile())throw Error('Missing original')
}

function packageFiles(entry:Entry){
 const ref='// Original: '+entry.source+'\n'
 return [entry.code,ref+'namespace candidate\ntest "reference behavior" {\n'+entry.test+'\n}\n',ref+'Package { name: "candidate", caps: [] }\n']
}

function readPackage(dir:string){
 return files.map(f=>read(inside(dir,join(dir,f))))
}
function verifyContents(entry:Entry,contents:string[]){
 const expected=packageFiles(entry)
 if(!entry.code.startsWith('// Original: '+entry.source+'\n')||
   !entry.test.trim()||expected.some((v,i)=>v!==contents[i]))throw Error('Invalid package reference, manifest or assertions for '+entry.source)
}
function receipt(entry:Entry){
 return '# Original: '+entry.source+'\n'+JSON.stringify({hashes:packageFiles(entry).map(digest),methods:entry.methods})+'\n'
}

async function replay(entry:Entry){
 mkdirSync(out,{recursive:true})
 inside(root,out)
 const work=mkdtempSync(join(out,'regression-'))
 const status=await check(work,entry.code,entry.source,entry.test)
 if(status!=='contract-pass')throw Error(entry.source+' failed VM verification: '+status+' in '+work)
 verifyContents(entry,readPackage(join(work,'pkg')))
 const methods=await originals(entry.source,work)
 if(JSON.stringify(methods)!==JSON.stringify(entry.methods))throw Error('Original method inventory changed for '+entry.source)
 return work
}

function existing(dir:string):Entry{
 inside(root,dir)
 if(readdirSync(dir).sort().join(',')!==[...files,'receipt.sha256'].sort().join(','))throw Error('Unexpected regression package files')
 const contents=readPackage(dir)
 const meta=read(inside(dir,join(dir,'receipt.sha256')))
 const source=meta.split('\n')[0].slice('# Original: '.length)
 validateSource(source)
 if(directory(source)!==basename(dir))throw Error('Package directory does not match original')
 const methods=JSON.parse(meta.split('\n')[1]).methods
 const test=contents[1].split('\n').slice(3,-2).join('\n')
 const entry={source,code:contents[0],test,methods}
 verifyContents(entry,contents)
 if(receipt(entry)!==meta)throw Error('Regression package hash mismatch for '+source)
 return entry
}

// Reuse the exact replay audit for the throughput meter. Source, code,
// tests, manifest and the original method list must all match the receipt.
export function verifiedReceipt(row:Row){
 try{
  if(row.status!=='contract-pass'||!row.test?.trim()||!Array.isArray(row.methods))return false
  const entry=existing(join(suite,directory(row.source)))
  return entry.source===row.source&&digest(entry.code)===row.sha256&&entry.test===row.test&&
   JSON.stringify(entry.methods)===JSON.stringify(row.methods)
 }catch{return false}
}

export async function integrate(row:Row){
 if(row.status!=='contract-pass'||!row.test?.trim()||!Array.isArray(row.methods))throw Error('Unverified ledger row')
 validateSource(row.source)
 inside(root,out)
 const pkg=inside(out,join(row.dir,'pkg'))
 const contents=readPackage(pkg)
 const entry={source:row.source,code:contents[0],test:row.test,methods:row.methods}
 if(digest(entry.code)!==row.sha256)throw Error('Candidate hash mismatch')
 verifyContents(entry,contents)
 const work=await replay(entry)
 inside(root,join(root,'blood'))
 if(!existsSync(suite))mkdirSync(suite,{recursive:true})
 inside(root,suite)
 const dest=join(suite,directory(entry.source))
 const stage=join(work,'publish')
 mkdirSync(stage)
 files.forEach((name,i)=>writeFileSync(join(stage,name),contents[i],{flag:'wx'}))
 writeFileSync(join(stage,'receipt.sha256'),receipt(entry),{flag:'wx'})
 if(!existsSync(dest)){
  try{renameSync(stage,dest)}catch(error){if(!existsSync(dest))throw error}
 }
 if(receipt(existing(dest))!==receipt(entry))throw Error('Refusing to replace prior regression for '+entry.source)
 return dest
}

export async function runSuite(){
 inside(root,suite)
 const dirs=readdirSync(suite).filter(f=>f!=='.gitattributes')
 if(!dirs.length)throw Error('Empty candidate regression suite')
 const seen=new Set<string>(),methods=new Set<string>()
 const count=(keys:string[])=>{for(const key of keys){if(methods.has(key))throw Error("Duplicate original "+key);methods.add(key)}}
 for(const dir of dirs){
  const entry=existing(join(suite,dir))
  await replay(entry)
  seen.add(entry.source)
  count(entry.methods)
  console.log('VM passed',entry.source)
 }
 const storedMethods=methods.size
 let standalone=0
 for(const port of originalPorts){
  if(seen.has(port.source))continue
  const dir=mkdtempSync(join(out,'standalone-'))
  if(await check(dir,port.code,port.source,port.test)!=='contract-pass')throw Error('Contract failed for '+port.source)
  const keys=await originals(port.source,dir)
  if(!keys.length)throw Error('Missing original methods for '+port.source)
  count(keys)
  standalone++
  console.log('Standalone VM passed',port.source,keys.length)
 }
 const summary={packages:dirs.length,storedMethods,standalone,standaloneMethods:methods.size-storedMethods,originalMethods:methods.size}
 // Persist only a completed replay. The live candidate ledger excludes standalone suites.
 save(join(out,'last-vm-replay.json'),{at:new Date().toISOString(),...summary,methods:[...methods].sort()})
 return summary
}

if(import.meta.main){
 if(process.argv[2]==='--import'){
  const rows:Row[]=JSON.parse(read(join(out,'tested',models[0],'verified.json')))
  if(!rows.length||new Set(rows.map(r=>r.source)).size!==rows.length)throw Error('Missing or duplicate verified rows')
  for(const row of rows)console.log('VM verified and stored',await integrate(row))
 }else if(process.argv.length===2)console.log(await runSuite())
 else throw Error('Usage: bun blood/oneshot/integrate.ts [--import]')
}
