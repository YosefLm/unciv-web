// Original: web/BUILDING.md
// Pi extension for the repair turn. No caller-selected paths or commands.
import {compactMarkdown} from './minify'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {appendFileSync,realpathSync} from 'node:fs'
import {dirname,relative,isAbsolute,join} from 'node:path'
import {execFileSync} from 'node:child_process'
export default function install(pi:any,readOnly=false){
 const read=(name:string)=>readFileSync(join(process.cwd(),name),'utf8')
 const text=(value:string)=>({content:[{type:'text',text:value}],details:{}})
 const root=realpathSync(join(dirname(fileURLToPath(import.meta.url)),'../..'))
 let docs:Record<string,string>|undefined
 let calls=0
 pi.registerTool({name:'read_input',label:'Read assigned file',description:'Read your assigned Kotlin source, dependency interfaces, or tests. Use files for the list of allowed Kotlin dependencies, full linked tests and Blood examples. Use file with name from that list. Pages start at zero. part docs lists Blood 0.0.25 paths. Add name for exact file or query for literal case-insensitive grep. Optional prefix limits search e.g. pkg/ui/.',
 parameters:{type:'object',properties:{part:{type:'string',enum:['source','interfaces','tests','files','file','docs']},query:{type:'string'},prefix:{type:'string'},name:{type:'string'},page:{type:'integer',minimum:0}},required:['part'],additionalProperties:false},
 async execute(_:string,p:any){if(p.part==='docs'){
   const page=p.page??0
   if(!Number.isSafeInteger(page)||page<0)return text('Invalid page')
   docs??=JSON.parse(readFileSync(join(root,'web/build/blood-docs-0.0.25.json'),'utf8')) as Record<string,string>
   if(p.name&&!Object.hasOwn(docs,p.name))return text('Unknown document')
   const paths=p.name?[p.name]:Object.keys(docs).filter(k=>k.startsWith(p.prefix??''))
   if(process.env.BLOOD_RESPONSE)appendFileSync(process.env.BLOOD_RESPONSE+'.docs.log',JSON.stringify({at:Date.now(),name:p.name,prefix:p.prefix,search:!!p.query})+'\n')
   const q=p.query?.trim().toLowerCase()
   if(!q){
    const data=p.name?(p.name.endsWith('.md')?compactMarkdown(docs[p.name]):docs[p.name]):paths.join('\n')
    return text('Page '+page+' of '+Math.ceil(data.length/4500)+'\n'+data.slice(page*4500,page*4500+4500))
   }
   let count=0
   const hits:string[]=[]
   for(const path of paths){
    const body=docs[path]
    if(!body.toLowerCase().includes(q))continue
    let line=0
    for(const value of body.split('\n')){
     line++
     const at=value.toLowerCase().indexOf(q)
     if(at<0||count++<page*12)continue
     hits.push(path+':'+line+' '+value.slice(Math.max(0,at-60),at+160))
     if(hits.length===12)return text(hits.join('\n')+'\nUse next page for more.')
    }
   }
   return text(hits.join('\n')||'No matches')
  }
  if(['tests','files','file'].includes(p.part)){
   const files=p.part==='tests'?{}:JSON.parse(read('readable.json'))
   if(p.part==='file'&&(!Object.hasOwn(files,p.name)||typeof p.name!=='string'))return text('File not assigned')
   if(p.part==='file'){
    const rel=relative(root,realpathSync(files[p.name]))
    if(isAbsolute(rel)||rel.startsWith('..')||/(^|[\\/])skills?([\\/.]|$)/i.test(rel)||!/[.](kt|blood)$/i.test(rel))return text('File not assigned')
   }
   const data=p.part==='tests'?read('tests.txt'):p.part==='files'?Object.keys(files).join('\n'):readFileSync(files[p.name],'utf8')
   const page=p.page??0
   if(!Number.isSafeInteger(page)||page<0)return text('Invalid page')
   return text('Page '+page+' of '+Math.ceil(data.length/4500)+' (zero based)\n'+data.slice(page*4500,(page+1)*4500))
  }
  return text(read(p.part==='source'?'source.kt':'interfaces.txt'))}})
 if(readOnly)return
 for(const mode of ['check','test'])pi.registerTool({
 name:'blood_'+mode,label:'Blood '+mode,description:'Check ownership and types'+(mode==='test'?' and run available VM checks':'')+' on your proposed complete Blood source. Max 3 checks per repair.',
 parameters:{type:'object',properties:{code:{type:'string'}},required:['code'],additionalProperties:false},
 async execute(_:string,p:any){
  if(++calls>3||p.code.length>40000)return text('Limit reached. Return your final code.')
  const dir=join(process.cwd(),'attempt-'+calls)
  mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'proposed.txt'),p.code)
  try{return text(execFileSync('bun',[process.env.BLOOD_TOOL!,mode,dir],{encoding:'utf8',timeout:100000,windowsHide:true}).slice(-1400))}
  catch{return text('Check unavailable. Return best candidate, no claims of success.')}
 }})
}
