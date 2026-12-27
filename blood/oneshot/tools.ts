// Original: web/BUILDING.md
// Pi extension for the repair turn. No caller-selected paths or commands.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
export default function install(pi:any){
 const read=(name:string)=>readFileSync(join(process.cwd(),name),'utf8')
 const text=(value:string)=>({content:[{type:'text',text:value}],details:{}})
 let calls=0
 pi.registerTool({name:'read_input',label:'Read assigned file',description:'Read your assigned Kotlin source, dependency interfaces, or tests. Tests are paginated, starting at page 0.',
 parameters:{type:'object',properties:{part:{type:'string',enum:['source','interfaces','tests']},page:{type:'integer',minimum:0}},required:['part'],additionalProperties:false},
 async execute(_:string,p:any){if(p.part==='tests'){
   const data=read('tests.txt'),page=p.page??0
   if(!Number.isSafeInteger(page)||page<0)return text('Invalid page')
   return text('Page '+page+' of '+Math.ceil(data.length/4500)+' (zero based)\n'+data.slice(page*4500,(page+1)*4500))
  }
  return text(read(p.part==='source'?'source.kt':'interfaces.txt'))}})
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
