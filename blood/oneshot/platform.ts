// Original: core/src/com/unciv/models/skins/SkinConfig.kt
// Original: core/src/com/unciv/Constants.kt
// Original: core/src/com/unciv/ui/components/fonts/MipmappedFontTexture.kt
export const platform:Record<string,[string,string]>={
 'core/src/com/unciv/models/skins/SkinConfig.kt':[
 'Packed RGBA8888 colors use u32. Public SkinConfig fields base_color, clear_color, default_variant_tint: Option<u32>, fallback_skin: Option<str>, skin_variants: Map<str,SkinElement>. Public SkinElement with all five nullable Kotlin fields using snake_case (image str, alpha f32, colors u32). Dotted SkinConfig.new(capacity: u64), defaults(), duplicate() on receiver and merged(other: SkinConfig) on receiver return SkinConfig. merged is functional updateConfig. Static SkinElement.empty() returns all fields None. Implement deep value copies. Constants.defaultFallbackSkin is "Minimal".',
 `let original = SkinConfig.defaults()
assert original.base_color == 0x004085bf
assert original.clear_color == 0x000033ff
assert original.default_variant_tint is .None
let .Some(fallback) = original.fallback_skin else { assert false; return }
assert fallback == "Minimal"
assert original.skin_variants.is_empty()
let e = SkinElement.empty()
assert e.image is .None && e.tint is .None && e.alpha is .None
assert e.foreground_color is .None && e.icon_color is .None
original.skin_variants.insert("kept", SkinElement.empty())
original.skin_variants.insert("change", SkinElement.empty())
let copy = original.duplicate()
original.skin_variants.clear()
assert copy.skin_variants.len() == 2
let other = SkinConfig.new(3)
other.base_color = 3
other.clear_color = 9
other.fallback_skin = .None
other.default_variant_tint = .Some(7)
let replacement = SkinElement.empty()
replacement.alpha = .Some(0.25)
other.skin_variants.insert("change", replacement)
other.skin_variants.insert("new", SkinElement.empty())
let merged = copy.merged(other)
assert merged.base_color == 3 && merged.clear_color == 9
assert merged.fallback_skin is .None
let .Some(color) = merged.default_variant_tint else { assert false; return }
assert color == 7
assert merged.skin_variants.len() == 3
let .Some(item) = merged.skin_variants.lookup_str("change") else { assert false; return }
let .Some(a) = item.alpha else { assert false; return }
assert a == 0.25
assert copy.skin_variants.len() == 2
assert copy.base_color == 0x004085bf`],
 'core/src/com/unciv/ui/components/fonts/MipmappedFontTexture.kt':[
 'Represent GL actions by ordered commands for a host renderer. Public MipmappedFontTexture.new() with public dirty,disposed bool fields. All methods mutate receiver and return Vec<FontOp>. Public enum FontOp { Invalidate, Bind(i32), Upload(i32,i32,i32), Generate, Load(i32), DisposeTexture, DisposePixmap }. upload_glyph(pixmap_handle:i32,x:i32,y:i32), bind(unit:i32) (-1 for default binding), prepare_for_draw(unit:i32), load(data_handle:i32), dispose(). Upload models base level, Load models full texture reload.',
 `let t = MipmappedFontTexture.new()
assert !t.dirty && !t.disposed
assert t.prepare_for_draw(2).is_empty()
let first = t.upload_glyph(12,3,8)
assert first.len() == 3 && first[0] is .Invalidate
let .Bind(default_unit) = first[1] else { assert false; return }
assert default_unit == -1
let .Upload(p,x,y) = first[2] else { assert false; return }
assert p == 12 && x == 3 && y == 8
assert t.dirty
assert t.upload_glyph(13,4,7).len() == 3
let ops = t.prepare_for_draw(3)
assert ops.len() == 3 && ops[0] is .Invalidate && ops[2] is .Generate
let .Bind(u) = ops[1] else { assert false; return }
assert u == 3
assert !t.dirty
assert t.prepare_for_draw(3).is_empty()
assert t.bind(1).len() == 2
assert t.upload_glyph(14,1,1).len() == 3
let load_ops = t.load(42)
assert load_ops.len() == 1 && load_ops[0] is .Load(_)
assert !t.dirty
let close = t.dispose()
assert close.len() == 2 && close[0] is .DisposeTexture && close[1] is .DisposePixmap
assert t.disposed
assert t.dispose().is_empty()`]
}
