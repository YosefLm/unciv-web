// Original: core/src/com/unciv/ui/images/ImageWithCustomSize.kt
// Original: core/src/com/unciv/ui/components/NonTransformGroup.kt
// Original: core/src/com/unciv/ui/components/input/ClickableCircle.kt
// Original: core/src/com/unciv/ui/images/ClippingImage.kt
import {observations} from './ui-observations'
export const ui:Record<string,[string,string]>={}
const add=(file:string,abi:string,checks:string[])=>{
 if(!checks.length)throw Error('Empty oracle '+file)
 ui['core/src/com/unciv/ui/'+file+'.kt']=[abi,checks.join('\n')]
}
const rows=(type:string)=>observations.filter(s=>s.startsWith(type+' ')).map(s=>s.split(' ').slice(1))
add('images/ImageWithCustomSize',
'Use a public ImageWithCustomSize struct. The renderer supplies sizes as f32 and the drawable and texture-region constructors use the same metrics. Dotted new(width:f32,height:f32,has_drawable:bool,min_width:f32,min_height:f32) -> ImageWithCustomSize. Dotted pref_width() and pref_height() on receiver return f32. Preserve independent dimensions.',
rows('image').flatMap(([present,w,h,pw,ph],i)=>[
 'let img'+i+' = ImageWithCustomSize.new('+[w,h,present,'17.5','8.25'].join(', ')+')',
 'assert img'+i+'.pref_width() == '+pw,'assert img'+i+'.pref_height() == '+ph]))
add('components/NonTransformGroup',
'Represent the Scene2D boundary with a render command. Public NonTransformGroup.new() -> NonTransformGroup with is_transform: bool. Dotted draw(batch: i32, parent_alpha: f32) on receiver returns a DrawChildren struct with public batch: i32 (opaque handle, 0 means null), parent_alpha: f32. Forward child drawing without an extra transform. No GPU imports.',
['let group = NonTransformGroup.new()',...rows('group').flatMap(([transform,op,batch,a],i)=>{
 if(op!=='children')throw Error('Unexpected draw command')
 const id=batch==='true'?'37':'0'
 return ['assert group.is_transform == '+transform,'let cmd'+i+': DrawChildren = group.draw('+id+', '+a+')','assert cmd'+i+'.batch == '+id,'assert cmd'+i+'.parent_alpha == '+a]
})])
add('components/input/ClickableCircle',
'Use a public ClickableCircle with public is_transform: bool and touchable: bool. Dotted new(size:f32), resized(width:f32,height:f32) on receiver returns updated ClickableCircle. hit(x:f32,y:f32,touchable:bool) on receiver returns bool (self vs null). Retain no-op draw and debug bounds as renderer-neutral geometry with guard booleans. Preserve Float math.',
['let circle = ClickableCircle.new(10.0)','assert circle.touchable','assert !circle.is_transform','assert circle.hit(5.0,5.0,true)',
...rows('circle').map(([w,h,x,y,t,result])=>'assert circle.resized('+w+', '+h+').hit('+x+', '+y+', '+t+') == '+result)])
if(rows('clip')[0]?.join(' ')!=='false flush')throw Error('Unexpected detached clip behavior')
add('images/ClippingImage',
'Represent drawing as ordered commands. Public fn clip_draw(parent_width:f32,parent_height:f32,parent_alpha:f32,clip_succeeds:bool) -> Vec<ClipCommand>. Public enum ClipCommand { Flush, Begin(f32,f32,f32,f32), Draw(f32), End }. Begin takes x,y,width,height. Emit Begin even if it fails, then only continue on success.',
['let off = clip_draw(40.0,30.0,0.25,false)','assert off.len() == 2','assert off[0] is .Flush','assert off[1] is .Begin(_,_,_,_)',
'let on = clip_draw(52.5,10.0,0.75,true)','assert on.len() == 5','assert on[0] is .Flush','let .Begin(x,y,w,h) = on[1] else { assert false; return }','assert x == 0.0 && y == 0.0 && w == 52.5 && h == 10.0','let .Draw(alpha) = on[2] else { assert false; return }','assert alpha == 0.75','assert on[3] is .Flush','assert on[4] is .End'])
