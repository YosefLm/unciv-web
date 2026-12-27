// Original: core/src/com/unciv/utils/EnumLookup.kt
// Original: core/src/com/unciv/models/ImmutableColor.kt
// Source-derived VM contracts. These checks cover lookup and value semantics. Graphics integration requires libGDX tests.
const enumChecks = `let values: Vec<str> = ["War", "Peace", "Gold", "war"]
let original = EnumLookup.new_default(values)
values.push("Trade")
let .Some(w) = original.safe_value_of("War") else { assert false; return }
assert w == "War"
assert original.is_valid("war")
assert original.safe_value_of("WAR") is .None
assert !original.is_valid(" War")
assert !original.is_valid("Trade")
let names = original.names()
assert names.len() == 4
assert names[0] == "War"
assert names[1] == "Peace"
assert names[2] == "Gold"
assert names[3] == "war"
let ids: Vec<i32> = [3, 5, 4, 7, 8]
let aliases = EnumLookup.new(ids, { i => if i == 5 { "other" } else if i == 4 { "" } else { "same" } })
let keys = aliases.names()
assert keys.len() == 3
assert keys[0] == "same"
assert keys[1] == "other"
assert keys[2] == ""
assert aliases.is_valid("")
assert aliases.safe_value_of("Same") is .None
let .Some(last) = aliases.safe_value_of("same") else { assert false; return }
assert last == 8
let .Some(blank) = aliases.safe_value_of("") else { assert false; return }
assert blank == 4
let none: Vec<str> = []
let empty = EnumLookup.new_default(none)
assert empty.names().len() == 0
assert empty.safe_value_of("") is .None
assert !empty.is_valid("")`
const rejected = [
  ["set_color","other: Option<Color>",".Some(other)"],
  ["set_rgba","r: f32, g: f32, b: f32, a: f32","0.0, 0.25, 0.5, 0.75"],
  ["set_packed","rgba: i32","-1"],
  ["add","other: Option<Color>",".None"],
  ["mul_color","other: Option<Color>",".Some(other)"],
  ["mul_rgba","r: f32, g: f32, b: f32, a: f32","0.0, 0.25, 0.5, 0.75"],
  ["mul_scalar","scalar: f32","1.0"],
  ["sub","other: Option<Color>",".Some(other)"],
  ["premultiply_alpha","",""],
  ["lerp_color","target: Option<Color>, t: f32",".None, 0.0"],
  ["lerp_rgba","r: f32, g: f32, b: f32, a: f32, t: f32","0.0, 0.25, 0.5, 0.75, 1.0"]
] as const

const colorChecks = [
  "let source = Color { r: 0.25, g: 0.5, b: 0.75, a: 1.0 }",
  "let c = ImmutableColor.new(source)",
  "source.g = 0.0",
  "let other = c.cpy()",
  "assert other.r == 0.25 && other.g == 0.5 && other.b == 0.75 && other.a == 1.0",
  "other.r = 0.0",
  "assert c.cpy().r == 0.25",
  "let expected = \"ImmutableColor cannot be modified - use .cpy() first to create a mutable copy\"",
  ...rejected.flatMap(([name,,args])=>[
    `let err_${name} = try { let _ = c.${name}(${args})?; "accepted" } catch { UnsupportedOperationException { message } => message }`,
    `assert err_${name} == expected`
  ]),
  "let final_copy = c.cpy()",
  "assert final_copy.r == 0.25 && final_copy.g == 0.5 && final_copy.b == 0.75 && final_copy.a == 1.0"
].join('\n')

export const extra:Record<string,[string,string]> = {
  'core/src/com/unciv/utils/EnumLookup.kt': [
    'Public struct EnumLookup<E> storing Map<str, E> and ordered distinct keys Vec<str>. '+
    'Dotted new<E: std.Clone>(values: Vec<E>, key: E -> str) -> EnumLookup<E> for any enum with a name or custom callback. '+
    'Dotted new_default(values: Vec<str>) -> EnumLookup<str> for enum names already converted to strings, identity key. '+
    'Generic dotted safe_value_of<E: std.Clone>(lookup: EnumLookup<E>, name: str) -> Option<E>, is_valid<E>(lookup: EnumLookup<E>, name: str) -> bool and names<E>(lookup: EnumLookup<E>) -> Vec<str>. '+
    'Use lookup_str and contains_str on Map. Clone stored keys and values. Duplicate keys update the value but retain first insertion order.',
    enumChecks
  ],
  'core/src/com/unciv/models/ImmutableColor.kt': [
    'Use a value type for libGDX Color in the isolated VM. Public @derive(Copy) Color struct with public r,g,b,a: f32 fields, ImmutableColor storing a private Color snapshot, UnsupportedOperationException struct with public message: str. '+
    'Public dotted ImmutableColor.new(c: Color) -> ImmutableColor and cpy(c: ImmutableColor) -> Color, preserving independent copies. '+
    'Each rejected modifier is public dotted with first parameter c: ImmutableColor and remaining parameters listed below. Return type -> Color fails { UnsupportedOperationException }. '+
    'Use a shared helper that executes fail UnsupportedOperationException { message: "..." } with the exact Kotlin message and propagate using ?. '+
    rejected.map(([name,params])=>name+'('+params+')').join(', '),
    colorChecks
  ]
}
