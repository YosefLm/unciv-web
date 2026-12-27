// Original: buildSrc/src/main/kotlin/AndroidImagePacker.kt
// Pure decision rules only. No original JUnit directly invokes this build tool.
// BasicTests.gamePngExists inspects existing assets and cannot establish packing parity.
export const abi = [
  "Translate the pure packer decisions only, leaving I/O and libGDX execution to the host.",
  "pub fn atlas_name(name: str, is_directory: bool) -> Option<str> implements imageFolders for a single child name.",
  "pub fn needs_repack(atlas_exists: bool, png_exists: bool, atlas_time: i64, name: str, modified: i64, created: i64) -> bool checks missing outputs or one input leaf from listTree.",
  "pub fn default_settings() -> Settings with public max_width, max_height, padding_x, padding_y (i32), combine_subdirectories, pot, fast, duplicate_padding (bool), filter_min and filter_mag (str enum names)."
].join(" ")

export const test = `
let s = default_settings()
assert s.max_width == 2048 && s.max_height == 2048
assert s.padding_x == 8 && s.padding_y == 8
assert s.combine_subdirectories && s.pot && s.fast && s.duplicate_padding
assert s.filter_min == "MipMapLinearLinear" && s.filter_mag == "MipMapLinearLinear"
let .Some(game) = atlas_name("Images", true) else { assert false; return }
assert game == "game"
let .Some(pack) = atlas_name("Images.Tilesets", true) else { assert false; return }
assert pack == "Tilesets"
let .Some(empty) = atlas_name("Images.", true) else { assert false; return }
assert empty == ""
assert atlas_name("Images", false) is .None
assert atlas_name("Images.Tilesets", false) is .None
assert atlas_name("images", true) is .None
assert atlas_name("Images.A.B", true) is .None
assert atlas_name("Images2", true) is .None
assert needs_repack(false, true, 10, "readme", 0, 0)
assert needs_repack(true, false, 10, "readme", 0, 0)
assert !needs_repack(true, true, 10, "a.png", 10, 10)
assert needs_repack(true, true, 10, "a.png", 11, 9)
assert needs_repack(true, true, 10, "a.jpg", 9, 11)
assert needs_repack(true, true, 10, "a.b.jpeg", 11, 10)
assert needs_repack(true, true, 10, "TexturePacker.settings", 9, 11)
assert !needs_repack(true, true, 10, "Other.settings", 20, 20)
assert !needs_repack(true, true, 10, "png", 20, 20)
assert !needs_repack(true, true, 10, "file.PNG", 20, 20)
assert !needs_repack(true, true, 10, "file.png.old", 20, 20)
assert needs_repack(true, true, 1700000000000, "a.png", 1700000000001, 0)
`
