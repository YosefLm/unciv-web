// Original: core/src/com/unciv/models/skins/SkinConfig.kt
// Original: core/src/com/unciv/ui/components/fonts/MipmappedFontTexture.kt
import {platform} from './platform'
import {check,out} from './worker'
import {test,expect} from 'bun:test'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
const skin=`pub struct SkinElement {pub image: Option<str>, pub tint: Option<u32>, pub alpha: Option<f32>, pub foreground_color: Option<u32>, pub icon_color: Option<u32>}
pub fn SkinElement.empty() -> SkinElement { .{image:.None,tint:.None,alpha:.None,foreground_color:.None,icon_color:.None} }
pub struct SkinConfig {pub base_color:u32,pub clear_color:u32,pub default_variant_tint:Option<u32>,pub fallback_skin:Option<str>,pub skin_variants:Map<str,SkinElement>}
pub fn SkinConfig.new(n:u64) -> SkinConfig { .{base_color:0x004085bf,clear_color:0x000033ff,default_variant_tint:.None,fallback_skin:.Some("Minimal"),skin_variants:Map.with_capacity(n)} }
pub fn SkinConfig.defaults() -> SkinConfig { SkinConfig.new(16) }
pub fn SkinConfig.duplicate(s:SkinConfig) -> SkinConfig { .{base_color:s.base_color,clear_color:s.clear_color,default_variant_tint:s.default_variant_tint.clone(),fallback_skin:s.fallback_skin.clone(),skin_variants:s.skin_variants.clone()} }
pub fn SkinConfig.merged(s:SkinConfig,o:SkinConfig) -> SkinConfig {
 let r=o.duplicate()
 r.skin_variants=s.skin_variants.clone()
 for k in o.skin_variants.keys_view() {
  if o.skin_variants.lookup_str(k) is .Some(item) { r.skin_variants.insert(k.clone(),item) }
 }
 r
}`
const font=`@derive(Copy)
pub enum FontOp { Invalidate, Bind(i32), Upload(i32,i32,i32), Generate, Load(i32), DisposeTexture, DisposePixmap }
pub struct MipmappedFontTexture {pub dirty:bool,pub disposed:bool}
pub fn MipmappedFontTexture.new() -> MipmappedFontTexture { .{dirty:false, disposed:false} }
pub fn MipmappedFontTexture.upload_glyph(mut t:MipmappedFontTexture,p:i32,x:i32,y:i32) -> Vec<FontOp> {
 t.dirty=true
 [.Invalidate,.Bind(-1),.Upload(p,x,y)]
}
pub fn MipmappedFontTexture.bind(mut t:MipmappedFontTexture,u:i32) -> Vec<FontOp> {
 if t.dirty { t.dirty=false; return [.Invalidate,.Bind(u),.Generate] }
 [.Invalidate,.Bind(u)]
}
pub fn MipmappedFontTexture.prepare_for_draw(mut t:MipmappedFontTexture,u:i32) -> Vec<FontOp> {
 if t.dirty { return t.bind(u) }
 []
}
pub fn MipmappedFontTexture.load(mut t:MipmappedFontTexture,d:i32) -> Vec<FontOp> {
 t.dirty=false
 [.Load(d)]
}
pub fn MipmappedFontTexture.dispose(mut t:MipmappedFontTexture) -> Vec<FontOp> {
 if t.disposed { return [] }
 t.disposed=true
 [.DisposeTexture,.DisposePixmap]
}`
for(const [name,code,from,to] of [['SkinConfig',skin,'Minimal','Wrong'],['MipmappedFontTexture',font,'.Bind(u),.Generate','.Bind(0),.Generate']]){
 test(name+' contract rejects incorrect behavior',async()=>{
  const path=Object.keys(platform).find(f=>f.endsWith('/'+name+'.kt'))!
  const dir=mkdtempSync(join(out,'platform-'))
  expect(await check(dir,code,path,platform[path][1])).toBe('contract-pass')
  expect(await check(join(dir,'mutant'),code.replace(from,to),path,platform[path][1])).toBe('test-failed')
 },90000)
}
