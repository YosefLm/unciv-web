// Original: core/src/com/unciv/models/ruleset/unique/UniqueFlag.kt
// Source-derived fallback checks for Kotlin leaves without dedicated JUnit methods.
// These are not added to the original-test counts.
const checks: Record<string,[string,string]> = {}
function leaf(path:string,abi:string,tests:string[]) {
  checks["core/src/com/unciv/"+path]=[abi,tests.join("\n")]
}
function flags(name:string,variants:string[],sets:Record<string,string[]>) {
  const tests:string[]=[]
  for(const [factory,values] of Object.entries(sets)){
    tests.push(`let s_${factory}: Vec<${name}> = ${name}.${factory}()`,`assert s_${factory}.len() == ${values.length}`)
    values.forEach((v,i)=>tests.push(`assert s_${factory}[${i}] is .${v}`))
  }
  variants.forEach((v,i)=>tests.push(`assert ${name}.${v}.ordinal() == ${i}`))
  return tests
}
// Original: core/src/com/unciv/models/ruleset/unique/UniqueFlag.kt
leaf("models/ruleset/unique/UniqueFlag.kt",
  "pub enum UniqueFlag with ordinal(self) -> i32. Static methods set_of_hidden_to_users(), set_of_no_conditionals(), set_of_hidden_no_conditionals() return Vec<UniqueFlag> in EnumSet iteration order.",
  flags("UniqueFlag",["HiddenToUsers","NoConditionals","AcceptsSpeedModifier","AcceptsGameProgressModifier"],{
    set_of_hidden_to_users:["HiddenToUsers"],set_of_no_conditionals:["NoConditionals"],set_of_hidden_no_conditionals:["HiddenToUsers","NoConditionals"]
  }))
// Original: core/src/com/unciv/ui/audio/MusicTrackChooserFlags.kt
leaf("ui/audio/MusicTrackChooserFlags.kt",
  "pub enum MusicTrackChooserFlags with ordinal(self) -> i32. Static methods default_flags(), set_play_default(), set_select_nation(), set_specific(), set_next_turn(), none() return Vec<MusicTrackChooserFlags> in EnumSet iteration order. Use actual initializers over comments.",
  flags("MusicTrackChooserFlags",["PrefixMustMatch","SuffixMustMatch","SlowFade","PlaySingle","PlayDefaultFile"],{
    default_flags:["SuffixMustMatch"],set_play_default:["PlaySingle","PlayDefaultFile"],set_select_nation:["PrefixMustMatch"],
    set_specific:["PrefixMustMatch","SuffixMustMatch"],set_next_turn:["PrefixMustMatch","SlowFade"],none:[]
  }))
// Original: core/src/com/unciv/models/ruleset/tile/ResourceType.kt
leaf("models/ruleset/tile/ResourceType.kt",
  "pub enum ResourceType with color(self) -> str and get_color(self) -> [u8; 4] in RGBA byte order. Supply exact GDX Color.valueOf channels.",
  ["Luxury","Strategic","Bonus"].flatMap((v,i)=>{
    const hex=["ffd800","c14d00","a8c3c9"][i]
    return [`assert ResourceType.${v}.color() == "#${hex}"`,`let c${i}: [u8; 4] = ResourceType.${v}.get_color()`,
      ...[0,1,2,3].map(j=>`assert c${i}[${j}] == ${parseInt((hex+"ff").slice(2*j,2*j+2),16)}`)]
  }))
// Original: core/src/com/unciv/ui/components/extensions/TimeExtensions.kt
leaf("ui/components/extensions/TimeExtensions.kt",
  "Two top-level pub functions duration_is_larger_than and instant_is_larger_than, each (seconds: i64, nanos: i32, other_seconds: i64, other_nanos: i32) -> bool. Inputs use normalized java.time seconds/nanos.",
  ["duration","instant"].flatMap(type=>[
    [0,0,0,0],[-1,999999999,0,0],[0,0,-1,999999999],[-4,7,-4,8],[-2,900,-2,899],[1,8,1,8],
    [-1234567890123,0,1234567890123,1],[1234567890123,0,-1234567890123,1]
  ].map(([x,y,a,b])=>`assert ${type}_is_larger_than(${x}, ${y}, ${a}, ${b}) == ${x>a || (x===a && y>b)}`)))
// Original: core/src/com/unciv/models/translations/CompletionPercentage.kt
leaf("models/translations/CompletionPercentage.kt",
  "pub struct CompletionPercentage, top-level pub const ZERO and COMPLETE. Static of(translated:i32,total:i32) and parse(text:str) -> Option<CompletionPercentage>. Methods whole() -> i32, file(), display(), to_string() -> str, compare_to(other:CompletionPercentage) -> i32.",
  [
    'assert ZERO.whole() == 0 && COMPLETE.whole() == 100',
    'assert ZERO.compare_to(COMPLETE) < 0 && COMPLETE.compare_to(ZERO) > 0 && ZERO.compare_to(ZERO) == 0',
    ...[[0,1],[-9,1],[1,0],[2,-1],[4,3],[1,3],[989,1000],[99,100],[99999,100000],[2147483646,2147483647]].flatMap(([n,d],i)=>{
      const t=d<=0||n>=d?1000:n<=0?0:Math.trunc(1000*n/d)
      const whole=Math.trunc(t/10),file=whole+"."+t%10
      return [`let p${i} = CompletionPercentage.of(${n}, ${d})`,`assert p${i}.whole() == ${whole}`,
        `assert p${i}.file() == "${file}" && p${i}.to_string() == "${file}" && p${i}.display() == "${t>=990 && t<1000?file:whole}"`]
    }),
    ...Object.entries({" 98 ":"98.0","0":"0.0","98.29":"98.2","99.0x":"99.0","100.00":"100.0"}).flatMap(([input,value],i)=>[
      `let .Some(parsed${i}) = CompletionPercentage.parse("${input}") else { assert false; return }`,
      `assert parsed${i}.file() == "${value}"`
    ]),
    ...["100.1","101","-1","98.","","99.a",".2"].map(input=>`assert CompletionPercentage.parse("${input}").is_none()`)
  ])

// Original: core/src/com/unciv/logic/map/mapgenerator/Perlin.kt
// Expected IEEE-754 results obtained by compiling and running the pinned Kotlin on JVM.
// Check the native hash wrap at a negative cube boundary and both octave accumulators.
const perlin:number[][]=[
 [0,0,0,0,0,0,0,0],
 [-0.125,0.25,0.75,0.3738530837872531,0.1254565833324988,0.1254565833324988,0.19656207131308948,0.19656207131308948],
 [255.875,0.25,0.75,0.3738530837872531,0.023224261565569917,0.32093153503843047,-0.049492326225256046,0.14986242626968757],
 [4.875,5.25,-7.5,0.07775754481554031,0.3599532313100106,0.37363095851286754,0.1674093439455003,0.42149319949407976],
 [-16.125,-240.5,0.375,0.38246296625584364,-0.05698535196682562,0.16138016035773114,0.11273025288445515,0.12385578399343931],
]
const f=(n:number)=>Number.isInteger(n)?n.toFixed(1):n.toString()
leaf("logic/map/mapgenerator/Perlin.kt",
  "Top-level pub fn noise(x:f64,y:f64,z:f64) -> f64. Also pub fn noise3d and ridged_noise3d taking (x:f64,y:f64,z:f64,n_octaves:i32,persistence:f64,lacunarity:f64,scale:f64) -> f64. Preserve evaluation order.",
  perlin.flatMap(([x,y,z,base,normal,ridged,custom,customRidged])=>{
    const xyz=[x,y,z].map(f).join(", ")
    return [`assert noise(${xyz}) == ${f(base)}`,
      `assert noise3d(${xyz}, 3, 0.5, 2.0, 10.0) == ${f(normal)}`,
      `assert ridged_noise3d(${xyz}, 3, 0.5, 2.0, 10.0) == ${f(ridged)}`,
      `assert noise3d(${xyz}, 5, 0.75, 1.5, 8.0) == ${f(custom)}`,
      `assert ridged_noise3d(${xyz}, 5, 0.75, 1.5, 8.0) == ${f(customRidged)}`]
  }))
// Original: core/src/com/unciv/models/ruleset/validation/TextSimilarity.kt
// JVM oracle includes asymmetric tie breaking, UTF-16 lengths and the reversed pass.
const distances:[string,string,number,number][]=[
 ["","xyz",1,2/3],["abc","",1,2/3],["abc","abc",0,0],["ABC","abc",3,1],
 ["apple","ample",2,0.2],["on [] tiles","in [] tiles",14,1/11],["ab","ba",1,0.5],
 ["abc","bac",2,1/3],["bac","abc",2,1/3],["aaac","aca",2,4/7],
 ["abc","aXbc",1,2/7],["aXbc","abc",1,2/7],["aba","ba",2,0],["ba","aba",1,0],
 ["Été","été",1,1/3],["😀","",1,1],
]
leaf("models/ruleset/validation/TextSimilarity.kt",
  "Top-level pub fn get_text_distance(a:str,b:str) -> i32, pub fn get_relative_text_distance(a:str,b:str) -> f64. Kotlin uses UTF-16 units and reversed() preserves surrogate pairs.",
  ['assert get_text_distance("", "") == 0','let nan = get_relative_text_distance("", "")','assert nan != nan',
    ...distances.flatMap(([a,b,n,ratio])=>[
      `assert get_text_distance("${a}", "${b}") == ${n}`,
      `assert get_relative_text_distance("${a}", "${b}") == ${f(ratio)}`
    ])
  ])


// Original: core/src/com/unciv/models/TutorialTrigger.kt
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const triggers=readFileSync(join(import.meta.dir,'../../core/src/com/unciv/models/TutorialTrigger.kt'),'utf8')
const pairs=[...triggers.matchAll(/^    (\w+)\("([^"]+)"\),?\r?$/gm)]
if(!pairs.length||pairs.length!==triggers.split('("').length-2)throw Error('Unrecognized trigger declaration')
leaf("models/TutorialTrigger.kt",
 "Public enum TutorialTrigger, exact Kotlin variants. Dotted ordinal() -> i32, value() -> str, is_civilopedia() -> bool. Derive Copy and Eq.",
 pairs.flatMap(([,name,value],i)=>[
 'assert TutorialTrigger.'+name+'.ordinal() == '+i,
 'assert TutorialTrigger.'+name+'.value() == "'+value+'"',
 'assert TutorialTrigger.'+name+'.is_civilopedia() == '+!value.startsWith('_')
 ]))
// Original: core/src/com/unciv/models/translations/TranslationEntry.kt
leaf("models/translations/TranslationEntry.kt",
 "Public struct TranslationEntry with public entry: str, translations: Map<str, str>. Public dotted TranslationEntry.new(entry: str) -> TranslationEntry. Keep full mutable map API via translations. Clone entry.",
 ['let t = TranslationEntry.new("Buy [unit]")','assert t.entry == "Buy [unit]"',
 'assert t.translations.is_empty()', 't.translations.insert("fr", "acheter")',
 't.translations.insert("en", "buy")','t.translations.insert("fr", "Acheter")',
 'assert t.translations.len() == 2','assert t.translations.lookup_str("FR") is .None',
 'let .Some(v) = t.translations.lookup_str("fr") else { assert false; return }',
 'assert v == "Acheter"', 'assert t.entry == "Buy [unit]"',
 'assert TranslationEntry.new("").translations.is_empty()'])
// Original: core/src/com/unciv/ui/screens/devconsole/DevConsoleResponse.kt
leaf("ui/screens/devconsole/DevConsoleResponse.kt",
 "Public DevConsoleResponse with color: ResponseColor (enum Green, Red, Gold), message: Option<str>, is_ok: bool. Dotted factories success() for OK, ok(message: str), error(message: str), hint(message: str). Clone borrowed strings.",
 ['let plain = DevConsoleResponse.success()', 'assert plain.message is .None','assert plain.color is .Green','assert plain.is_ok',
 ...['ok','error','hint'].flatMap((f,i)=>[
 'let r_'+f+' = DevConsoleResponse.'+f+'("'+(i?'note':'')+'")',
 'assert r_'+f+'.color is .'+['Green','Red','Gold'][i],
 'assert r_'+f+'.is_ok == '+(i===0),
 'let .Some(v_'+f+') = r_'+f+'.message else { assert false; return }',
 'assert v_'+f+' == "'+(i?'note':'')+'"'
 ])])
export const leaves=checks
