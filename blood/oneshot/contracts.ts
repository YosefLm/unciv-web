// Original: tests/build.gradle.kts
import {runOriginal} from './original-suites'
import {ui} from './ui'
import {platform} from './platform'
import {extra} from './extra'
import {leaves} from './leaves'
import {fixed,runMovement} from './coverage'
import * as constants from './constants'
import * as multi from './multifilter'
import {cases} from './bench'
import {join,basename} from 'node:path'
import {read,out} from './worker'
export const multiSource='core/src/com/unciv/logic/MultiFilter.kt'
export const configSource='buildSrc/src/main/kotlin/BuildConfig.kt'
export const constSource='core/src/com/unciv/Constants.kt'
import {interfaces} from './interfaces'
import {stringPort} from './string-port'
export const ports=[...interfaces,stringPort]
export const contracts:Record<string,[string,string]>={
 ...Object.fromEntries(ports.map(p=>[p.source,[p.abi,p.test]])), ...leaves, ...ui, ...extra, ...platform,
 [configSource]:['Public APP_NAME, APP_CODE_NUMBER, APP_VERSION and IDENTIFIER constants.',
 constants.pinnedAssertions('build_config_tests.blood')],
 [constSource]:[constants.abi,constants.test],
 [multiSource]:[multi.abi,multi.test],
}
export function register(plan:{path:string}[]){
 for(const x of plan){
  const key=basename(x.path,'.kt')
  if(x.path.startsWith('core/')&&Object.hasOwn(cases,key))contracts[x.path]=cases[key]
 }
}
export async function originals(source:string,dir:string){
 if(source===fixed)return runMovement(dir)
 if(source===multiSource)return (await multi.verifyOriginal(dir)).methods
 return runOriginal(source,dir)
}
export function dedicatedSuite(source:string,index=JSON.parse(read(join(out,'test-inputs.json')))){
 const links:string[]=index[source]??[]
 const key=basename(source,'.kt')
 return links.some(f=>[key+'Test.kt',key+'Tests.kt'].includes(basename(f)))
}
