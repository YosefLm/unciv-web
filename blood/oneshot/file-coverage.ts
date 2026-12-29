// Original: core/src/com/unciv/utils/Log.kt
// Original: buildSrc/src/main/kotlin/AndroidImagePacker.kt

// A cheap omission check before compilation. It does not replace exercising
// the candidate, mutation checks or reviewing the actual behavior.
const logger='core/src/com/unciv/utils/Log.kt'
const packer='buildSrc/src/main/kotlin/AndroidImagePacker.kt'

function inspect(code:string){
 // Exclude comments and literals from API/identifier matching. Keep strings
 // separately so URLs and comments cannot stand in for a declaration.
 const literals:string[]=[]
 const body=code.replace(/\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,s=>{
  if(s[0]==='"'||s[0]==="'")literals.push(s.slice(1,-1))
  return ' '
 })
 const lower=(s:string)=>s.replaceAll('_','').toLowerCase()
 const api=[...body.matchAll(/^\s*pub\s+fn\s+((?:\w+\.)?\w+)\s*(?:<[^\n{]*>)?\s*\(/gm)].map(m=>lower(m[1]))
 const names=(body.match(/[a-zA-Z_]\w*/g)??[]).map(lower)
 return {
  fn:(re:RegExp)=>api.some(name=>re.test(name)),
  id:(re:RegExp)=>names.some(name=>re.test(name)),
  literal:(text:string)=>literals.some(v=>v.includes(text)),
  constant:(n:string)=>new RegExp('\\b'+n+'(?:[iu](?:32|64))?\\b').test(body)
 }
}

export function checkFileCoverage(source:string,code:string):void{
 if(source!==logger&&source!==packer)return
 const {fn,id,literal,constant}=inspect(code)
 const missing:string[]=[]
 const requirePart=(present:boolean,repair:string)=>{if(!present)missing.push(repair)}
 if(source===logger){
  requirePart(fn(/shouldlog|canlog|logenabled|enabledfor/),'public should_log(tag) with the release and tag gates')
  requirePart(fn(/debug/)&&fn(/error/),'public debug and error paths (errors always log)')
  requirePart(fn(/softrequire/),'public soft_require returning the message on success or emitting error and returning None')
  requirePart(fn(/systeminfo|sysinfo/),'public backend system info access')
  const defaults=['Battle','Music','Sounds','Translations','WorkerAutomation','assignRegions',
   'RoadBetweenCitiesAutomation','StageMouseOverDebug','DiplomacyAutomation']
  const omitted=defaults.filter(s=>!literal(s))
  requirePart(!omitted.length,'default noLog exclusions '+omitted.join(', '))
  requirePart(id(/release/)&&id(/enable|onlylog|allow|include/),'release and onlyLog filtering')
  requirePart(id(/lazy|defer|lambda|resolver|thunk|supplier|invoke|callback|evaluate/),'lazy argument evaluation after filtering')
  requirePart(id(/throwable|stacktrace|exception|traceback/),'throwable stack trace messages')
  requirePart(literal('com.unciv.utils.Log')||id(/outside(log|frame)|nonlog(frame|caller)|externalcaller/),
   'caller selection from host frames skipping class names containing "com.unciv.utils.Log", or an explicit first_non_log_frame host input')
  requirePart(id(/anonymous|suffix/)||literal('$')||constant('36'),'anonymous class $digits suffix stripping')
 }else{
  requirePart(fn(/packimages|imagepacker|packall|packassets|planpack|buildplan|^pack$|^plan$/),
   'public pack_images entry point planning both base and mod operations')
  requirePart(id(/mod(s|directory|dir|folder|entry|input|path|root|pack)?$/)||literal('mods'),'mods traversal')
  requirePart(id(/hidden|visible/),'skip hidden mods')
  requirePart(id(/failure|error|continueon|catch|exception|besteffort|recover/),'per-mod failure isolation and continuation')
  requirePart(literal('Images')&&literal('game'),'Images and Images.<extension> folder mapping with game default')
  requirePart((constant('2048')||constant('0x800'))&&(constant('8')||constant('0x08'))&&(literal('MipMapLinearLinear')||id(/mipmaplinearlinear/)),
   'default settings including 2048 bounds, padding 8 and MipMapLinearLinear')
  requirePart(literal('TexturePacker.settings')||id(/settingsfile|customsettings|settingsoverride|overridesettings/),
   'per-folder TexturePacker.settings override')
  requirePart(id(/creat|birth|ctime/)&&id(/modif|mtime|lastwrite/),'creation AND modified time comparisons')
  requirePart(id(/delete|remove|unlink/)&&(literal('Atlases.json')||id(/manifest|atlaslist|atlasesjson/)),
   'sorted Atlases.json write and deletion for the empty case')
 }
 if(missing.length)throw Error(source.split('/').pop()+' incomplete. Add '+missing.join('; ')+'. Preserve the entire file and rerun tests.')
}
