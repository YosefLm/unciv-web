// Original: core/src/com/unciv/ui/components/NonTransformGroup.kt
// Original: core/src/com/unciv/ui/components/input/ClickableCircle.kt
// Original: core/src/com/unciv/ui/images/ClippingImage.kt
// Original: core/src/com/unciv/ui/images/ImageWithCustomSize.kt
import {test,expect} from 'bun:test'
import {check,out} from './worker'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {ui} from './ui'
const samples=[
 ['ImageWithCustomSize',`pub struct ImageWithCustomSize { w:f32, h:f32 }
pub fn ImageWithCustomSize.new(w:f32,h:f32,p:bool,m:f32,n:f32) -> ImageWithCustomSize {
 let x = if w > 0.0 { w } else if p { m } else { 0.0 }
 let y = if h > 0.0 { h } else if p { n } else { 0.0 }
 ImageWithCustomSize { w:x, h:y }
}
pub fn ImageWithCustomSize.pref_width(t: ImageWithCustomSize) -> f32 { t.w }
pub fn ImageWithCustomSize.pref_height(t: ImageWithCustomSize) -> f32 { t.h }`, 'w >','w >='],
 ['NonTransformGroup',`pub struct NonTransformGroup { pub is_transform: bool }
pub struct DrawChildren { pub batch:i32, pub parent_alpha:f32 }
pub fn NonTransformGroup.new() -> NonTransformGroup { NonTransformGroup { is_transform:false } }
pub fn NonTransformGroup.draw(g: NonTransformGroup,b:i32,a:f32) -> DrawChildren { DrawChildren { batch:b, parent_alpha:a } }`,'is_transform:false','is_transform:true'],
 ['ClickableCircle',`pub struct ClickableCircle { pub touchable: bool, pub is_transform: bool, w:f32,h:f32 }
pub fn ClickableCircle.new(s:f32) -> ClickableCircle { ClickableCircle {touchable:true,is_transform:false,w:s,h:s} }
pub fn ClickableCircle.resized(c:ClickableCircle,w:f32,h:f32) -> ClickableCircle { ClickableCircle {touchable:true,is_transform:false,w:w,h:h} }
pub fn ClickableCircle.hit(c:ClickableCircle,x:f32,y:f32,t:bool) -> bool {
 let dx=x-c.w*0.5
 let dy=y-c.h*0.5
 let r=if c.w>c.h { c.w } else { c.h }
 dx*dx+dy*dy < r*r*0.25
}`,' < r',' <= r'],
 ['ClippingImage',`@derive(Copy)
pub enum ClipCommand { Flush, Begin(f32,f32,f32,f32), Draw(f32), End }
pub fn clip_draw(w:f32,h:f32,a:f32,b:bool) -> Vec<ClipCommand> {
 if b { [.Flush,.Begin(0.0,0.0,w,h),.Draw(a),.Flush,.End] } else { [.Flush,.Begin(0.0,0.0,w,h)] }
}`,'.Draw(a)','.Draw(1.0)']
]
for(const [name,body,from,to] of samples)test(name+' matches UI observations and rejects a mutation',async()=>{
 const key=Object.keys(ui).find(f=>f.endsWith('/'+name+'.kt'))!
 const dir=mkdtempSync(join(out,'oracle-'))
 expect(await check(dir,body,key,ui[key][1])).toBe('contract-pass')
 expect(await check(join(dir,'mutant'),body.replace(from,to),key,ui[key][1])).toBe('test-failed')
},90000)
