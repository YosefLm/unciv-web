// Original: core/src/com/unciv/logic/multiplayer/apiv2/Conf.kt
import {join} from 'node:path'
import {existsSync,mkdtempSync} from 'node:fs'
import {check,digest,read,save,out} from './worker'
import {coveragePath} from './coverage'

// Only accept an entire file of recognized declarations. Never execute proposed test code.
export function constantPlan(kt:string,proposal:any){
 const rows:{name:string,type:string,value:string|number}[]=[]
 for(const raw of kt.split(/\r?\n/)){
  const line=raw.trim()
  if(!line||/^\/\*\*[^*]*\*\/$/.test(line)||/^package [\w.]+$/.test(line)||/^import (java\.time\.Duration|kotlin\.time\.Duration\.Companion\.seconds)$/.test(line))continue
  const m=/^(?:internal )?(?:const )?val ([A-Z][A-Z_0-9]*) = ("[a-zA-Z0-9 -]*"|[0-9][0-9_]*(?:L|\.seconds)?|Duration\.ofMinutes\([0-9]+\))$/.exec(line)
  if(!m)return
  const [,name,v]=m
  const factor=v.endsWith('.seconds')?1000:v.startsWith('Duration.')?60000:1
  const type=v.startsWith('"')?'str':factor!==1||v.endsWith('L')?'i64':'i32'
  const value=type==='str'?JSON.parse(v):Number(v.replace(/\D/g,''))*factor
  if(type!=='str'&&(!Number.isSafeInteger(value)||type==='i32'&&value>2147483647))return
  rows.push({name,type,value})
 }
 if(!rows.length||!Array.isArray(proposal?.abi)||proposal.abi.length!==rows.length||!Array.isArray(proposal.assertions))return
 const tests:string[]=[]
 for(const {name,type,value} of rows){
  const entry=proposal.abi.find((a:any)=>a?.name===name)
  const assertion='assert '+name+' == '+JSON.stringify(value)
  if(entry?.type!==type||entry.value!==value||!proposal.assertions.some((a:any)=>typeof a==='string'&&a.replace(/(?<=\d)_(?=\d)/g,'')===assertion))return
  tests.push(assertion)
 }
 const code=rows.map(r=>'pub const '+r.name+': '+r.type+' = '+JSON.stringify(r.value))
 const mutant=[...code]
 mutant[0]=mutant[0].split(' = ')[0]+' = '+(rows[0].type==='str'?'"wrong!"':rows[0].value===0?'1':'0')
 return {abi:'Public constants. Convert durations to i64 milliseconds. '+rows.map(r=>r.name+': '+r.type).join(', '),test:tests.join('\n'),ref:code.join('\n'),mutant:mutant.join('\n')}
}

export async function validateProposal(source:string):Promise<[string,string]|undefined>{
 const dir=coveragePath(source),proposal=join(dir,'proposal.json')
 if(!existsSync(proposal)||!existsSync(join(dir,'manager-review.txt')))return
 let data
 try{data=JSON.parse(JSON.parse(read(proposal)).answer)}catch{return}
 const kt=read(join(out,'source',source))
 const plan=constantPlan(kt,data)
 if(!plan)return
 const hash=digest('0.0.25'+source+kt+JSON.stringify(plan))
 const receipt=join(dir,'validated-'+hash+'.json')
 if(!existsSync(receipt)){
  const work=mkdtempSync(join(dir,'validation-'))
  if(await check(join(work,'reference'),plan.ref,source,plan.test)!=='contract-pass')return
  if(await check(join(work,'mutant'),plan.mutant,source,plan.test)!=='test-failed')return
  save(receipt,{source,hash,work,checks:plan.test.split('\n').length})
 }
 return [plan.abi,plan.test]
}
