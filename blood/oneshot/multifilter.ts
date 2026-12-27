// Original: tests/src/com/unciv/logic/MultiFilterTests.kt
// Original: core/src/com/unciv/logic/MultiFilter.kt
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {root,read,save,digest} from './worker'

export const abi='pub struct MultiFilter {} with public static methods is_and(str) -> bool, is_not(str) -> bool, get_and_filters(str) -> Vec<str>, get_not_filter(str) -> str, get_all_single_filters(str) -> Vec<str>, multi_filter(input: str, predicate: str -> bool) -> bool, evaluate(input: str, predicate: str -> bool, validating: bool) -> bool. Use evaluate for the three-argument form.'

// Capability-free predicate projections. verifyOriginal runs the full linked tests below.
export const test=String.raw`
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#testSplitTerms
assert MultiFilter.multi_filter("{A} {B}", { t => t == "A" || t == "B" })
assert !MultiFilter.multi_filter("{A} {B}", { t => t == "A" })
assert !MultiFilter.multi_filter("{A} {B}", { t => t == "B" })
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#testNotTerm
assert MultiFilter.multi_filter("non-[B]", { t => t == "A" })
assert !MultiFilter.multi_filter("non-[A]", { t => t == "A" })
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#testSplitNotTerm
assert MultiFilter.multi_filter("{non-[A]} {non-[B]}", { t => t == "C" })
assert !MultiFilter.multi_filter("{non-[A]} {non-[B]}", { t => t == "A" })
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#testParameterTypeSplits
assert MultiFilter.evaluate("{Wounded} {Barbarian}", { t => t == "Wounded" || t == "Barbarian" }, true)
assert !MultiFilter.evaluate("{Wounded} {NONEXISTANTFILTER}", { t => t == "Wounded" || t == "Barbarian" }, true)
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#testParameterNonFilters
assert MultiFilter.evaluate("non-[Wounded]", { t => t == "Wounded" }, true)
assert MultiFilter.evaluate("{non-[Wounded]} {Barbarian}", { t => t == "Wounded" || t == "Barbarian" }, true)
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#testParameterTypeSplitsWorkWithMultipleLevels
assert MultiFilter.evaluate("{Wounded} {Melee} {Land}", { t => t == "Wounded" || t == "Melee" || t == "Land" }, true)
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#test a complete Unique with a complex multi-filter is parsed and validated correctly
assert MultiFilter.get_all_single_filters("non-[{non-[Resisting]} {non-[Razing]} {non-[Coastal]}]") == ["Resisting","Razing","Coastal"]
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#test cityFilter combining two non-filters
let both = "{non-[Puppeted]} {non-[Razing]}"
assert MultiFilter.multi_filter(both, { t => false })
assert !MultiFilter.multi_filter(both, { t => t == "Razing" })
assert !MultiFilter.multi_filter(both, { t => t == "Puppeted" })
assert !MultiFilter.multi_filter(both, { t => t == "Razing" || t == "Puppeted" })
// KotlinTest: tests/src/com/unciv/logic/MultiFilterTests.kt#test cityFilter negating a combined filter
let neither = "non-[{Puppeted} {Resisting}]"
assert MultiFilter.multi_filter(neither, { t => false })
assert MultiFilter.multi_filter(neither, { t => t == "Puppeted" })
assert MultiFilter.multi_filter(neither, { t => t == "Resisting" })
assert !MultiFilter.multi_filter(neither, { t => t == "Puppeted" || t == "Resisting" })
`

// Compile the exact candidate bytes as a separate no-capability dependency.
// The VM cannot use SystemFs. Substitute immutable original data at the read sites.
export async function verifyOriginal(dir:string) {
 const src=join(dir,'pkg','candidate.blood')
 const code=read(src)
 if(!code.startsWith('// Original: core/src/com/unciv/logic/MultiFilter.kt\n'))throw Error('MultiFilter reference mismatch')
 const work=mkdtempSync(join(dir,'original-'))
 save(join(work,'blood/workspace.blood'),'Workspace { members: ["candidate", "filters", "basics"] }')
 const pkg=join(work,'blood','filters')
 const basics=join(root,'blood','basics')
 const rules='android/assets/jsons/Civ V - Gods & Kings'
 const literal=(name:string)=>JSON.stringify(read(join(root,rules,name+'.json')))
 const entries=['UnitPromotions','Nations','Units','UnitTypes','Eras']
 const raw='match file { '+entries.map(n=>JSON.stringify(n)+' => '+literal(n)).join(', ')+', _ => "" }'
 mkdirSync(join(work,'blood','basics'),{recursive:true})
 for(const name of readdirSync(basics)){
  if(name==='unique-types.tsv'||(name.endsWith('.blood')&&!name.endsWith('_tests.blood')))
   copyFileSync(join(basics,name),join(work,'blood','basics',name))
 }
 save(join(work,'blood/candidate/candidate.blood'),code)
 save(join(work,'blood/candidate/package.blood'),'Package { name: "candidate", caps: [] }\n')
 save(join(pkg,'package.blood'),`Package {
  name: "filters"
  caps: []
  deps: [
   Dep { name: "candidate", source: .Path { path: "../candidate" } },
   Dep { name: "basics", source: .Path { path: "../basics" } }
  ]
 }`)
 let count=0
 const methods:string[]=[]
 for(const name of ['city','parameters','gnk_tests','filters_tests','city_tests','parameter_tests','validation_tests']){
  const body=read(join(root,'blood/filters',name+'.blood'))
   .replaceAll('provide { std.sys.SystemFs } {','if true {')
   .replaceAll(' needs { std.sys.Fs } fails { std.sys.IoError,',' fails {')
   .replace('std.sys.Fs.read_text("$root/$file.json")?',()=>raw)
   .replace('std.sys.Fs.read_text("$root/Techs.json")?',()=>literal('Techs'))
   .replace('std.sys.Fs.read_text("../basics/unique-types.tsv")?',()=>JSON.stringify(read(join(basics,'unique-types.tsv'))))
   .replace('std.sys.Fs.read_text("../../'+rules+'/Buildings.json")?',()=>literal('Buildings'))
  methods.push(...Array.from(body.matchAll(/^\/\/ KotlinTest: tests\/src\/com\/unciv\/logic\/MultiFilterTests\.kt#(.+)$/gm),m=>m[1]))
  count+=(body.match(/^test "/gm)??[]).length
  save(join(pkg,name+'.blood'),body.replace(/\bMultiFilter\./g,'candidate.MultiFilter.'))
 }
 if(new Set(methods).size!==9||count<9)throw Error('Incomplete MultiFilter test inventory')
 const p=Bun.spawn(['wsl.exe','-d','Ubuntu-24.04','--','env','BLOOD_NO_VERDICT_CACHE=1','timeout','-k','3','120','/opt/unciv-tools/blood','test','--engine','vm','--timeout','40','-k','filters.'],{cwd:pkg,stdout:'pipe',stderr:'pipe',stdin:'ignore'})
 const [o,e,status]=await Promise.all([new Response(p.stdout).text(),new Response(p.stderr).text(),p.exited])
 save(join(dir,'original.log'),o+e)
 if(status!==0||!(o+e).includes('picked='+count+' executed='+count+' passed='+count+' failed=0 skipped=0 refused=0'))throw Error('MultiFilter original tests failed: '+(o+e).slice(-700))
 if(read(src)!==code)throw Error('Candidate changed during verification')
 const evidence={methods,count,sha256:digest(code)}
 save(join(work,'result.json'),evidence)
 return evidence
}
