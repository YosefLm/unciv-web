// Original: web/BUILDING.md
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

const hash=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex')
const lf=(s:string)=>s.replace(/\r\n?/g,'\n')
export function packet(root:string,source:string,kt:string,deps:string[],links:string[]){
 try{
  const cache=join(root,'.blood-cache')
  const manifest=JSON.parse(readFileSync(join(cache,'manifest.json'),'utf8'))
  const entry=manifest.files[source]
  if(!entry||!/^[a-f0-9]{64}$/.test(entry.key))return
  if(hash(lf(readFileSync(join(root,'blood/oneshot/skills/unciv-kt-to-blood/SKILL.md'),'utf8')))!==manifest.skill)return
  const paths=[source,...deps,...links]
  if(Object.keys(entry.hashes).length!==new Set(paths).size)return
  for(const name of paths){
   const path=join(root,name.startsWith('blood/')?'':'web/build/oneshot/0e86d086/source',name)
   if(hash(lf(name===source?kt:readFileSync(path,'utf8')))!==entry.hashes[name])return
  }
  const bytes=readFileSync(join(cache,entry.key+'.txt'))
  if(hash(bytes)!==entry.sha)return
  const [a,b,c]=entry.offsets
  const code=bytes.subarray(a,b).toString()
  if(code!==lf(kt))return
  return {key:entry.key,code,interfaces:bytes.subarray(b,c).toString().trim().slice(0,4000),examples:bytes.subarray(c).toString().trim().slice(0,8000)}
 }catch{return}
}
