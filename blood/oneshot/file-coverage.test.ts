// Original: core/src/com/unciv/utils/Log.kt
// Original: buildSrc/src/main/kotlin/AndroidImagePacker.kt
import {expect,test} from 'bun:test'
import {checkFileCoverage} from './file-coverage'

const log='core/src/com/unciv/utils/Log.kt'
const pack='buildSrc/src/main/kotlin/AndroidImagePacker.kt'
// These are surface-only fixtures. VM behavior is checked independently.
const logAPI=[
 'pub fn Log.should_log(is_release: bool, only_log: str) -> bool { !is_release }',
 'pub fn log_debug(lazy: Lazy, first_non_log_frame: str) { remove_anonymous_suffix(first_non_log_frame) }',
 'pub fn Log.error_throwable(stack_trace: str) { emit(stack_trace) }',
 'pub fn softRequire(condition: bool, msg: str) -> Option<str> { .Some(msg) }',
 'pub fn Backend.getSystemInfo() -> str { "" }',
 'pub const DEFAULT: str = "Battle,Music,Sounds,Translations,WorkerAutomation,assignRegions,RoadBetweenCitiesAutomation,StageMouseOverDebug,DiplomacyAutomation"'
].join('\n')
const packAPI=[
 'pub fn AndroidImagePacker.packImages(mods: [Mod]) {',
 '  let config = settings(2048i32,8,"MipMapLinearLinear","TexturePacker.settings")',
 '  for item in mods { if item.hidden { continue }',
 '    if item.created > last_modified { plan_pack("Images", "game", config, on_error) }',
 '    if item.empty { delete("Atlases.json") }',
 '  }',
 '}'
].join('\n')

test('Log accepts host-filtered frames or local class filtering and recognizes both naming styles',()=>{
 expect(()=>checkFileCoverage(log,logAPI)).not.toThrow()
 expect(()=>checkFileCoverage(log,logAPI.replaceAll('first_non_log_frame','frame')+'\nlet skip = "com.unciv.utils.Log"')).not.toThrow()
 expect(()=>checkFileCoverage(log,logAPI.replaceAll('first_non_log_frame','class_name'))).toThrow(/first_non_log_frame/)
 expect(()=>checkFileCoverage(log,logAPI.replace('StageMouseOverDebug',''))).toThrow(/StageMouseOverDebug/)
 expect(()=>checkFileCoverage(log,logAPI.replace('lazy: Lazy','arg: str'))).toThrow(/lazy argument/)
})

test('Log rejects missing public API even if a comment or a string names it',()=>{
 const partial=logAPI.replace('pub fn softRequire','priv fn softRequire')
 expect(()=>checkFileCoverage(log,partial+'\n// pub fn soft_require()')).toThrow(/soft_require/)
 expect(()=>checkFileCoverage(log,partial+'\nlet text = "pub fn soft_require()"')).toThrow(/soft_require/)
 expect(()=>checkFileCoverage(log,partial+'\n/* pub fn soft_require() */')).toThrow(/soft_require/)
})

test('Packer requires complete workflow evidence beyond a settings helper',()=>{
 expect(()=>checkFileCoverage(pack,packAPI)).not.toThrow()
 expect(()=>checkFileCoverage(pack,'pub fn default_settings() {}')).toThrow(/pack_images/)
 expect(()=>checkFileCoverage(pack,packAPI.replace('item.created','item.stamp'))).toThrow(/creation AND modified/)
 expect(()=>checkFileCoverage(pack,packAPI.replace('delete','touch'))).toThrow(/deletion/)
 expect(()=>checkFileCoverage(pack,packAPI.replace('on_error','finish'))).toThrow(/per-mod failure/)
 expect(()=>checkFileCoverage(pack,packAPI.replace('item.hidden','item.flag'))).toThrow(/hidden mods/)
})

test('scope is limited to the exact pinned Kotlin paths',()=>{
 expect(()=>checkFileCoverage('other/Log.kt','')).not.toThrow()
 expect(()=>checkFileCoverage('other/AndroidImagePacker.kt','')).not.toThrow()
})
