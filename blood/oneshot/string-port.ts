// Original: core/src/com/unciv/utils/StringExtensions.kt
const source = "core/src/com/unciv/utils/StringExtensions.kt"
const abi = "Public Uuid with most/least u64 bit patterns. to_uuid_or_null(input: str) -> Option<Uuid>, is_uuid(input: str) -> bool and is_run_from_jar(specification_version: Option<str>) -> bool. Host supplies the runtime class package metadata."
const code = `// Original: core/src/com/unciv/utils/StringExtensions.kt
namespace candidate

@derive(Copy, Eq)
pub struct Uuid { pub most: u64, pub least: u64 }

// Character.digit(char, 16) uses the BMP. Supplementary digits in String are
// surrogate pairs and neither UTF-16 code unit is accepted by Long.parseLong.
priv fn uuid_digit(c: u32) -> Option<u64> {
    if c >= 48 && c <= 57 { return .Some((c - 48).to_u64()) }
    if c >= 65 && c <= 70 { return .Some((c - 55).to_u64()) }
    if c >= 97 && c <= 102 { return .Some((c - 87).to_u64()) }
    if c < 1632 { return .None }
    if c >= 65313 && c <= 65318 { return .Some((c - 65303).to_u64()) }
    if c >= 65345 && c <= 65350 { return .Some((c - 65335).to_u64()) }
    // Non-ASCII zero codepoints enumerated with JDK 21 Character.digit.
    let zeros: Vec<u32> = [1632, 1776, 1984, 2406, 2534, 2662, 2790, 2918,
        3046, 3174, 3302, 3430, 3558, 3664, 3792, 3872, 4160, 4240, 6112,
        6160, 6470, 6608, 6784, 6800, 6992, 7088, 7232, 7248, 42528, 43216,
        43264, 43472, 43504, 43600, 44016, 65296]
    for zero in zeros {
        if c < zero { return .None }
        if c - zero < 10 { return .Some((c - zero).to_u64()) }
    }
    .None
}

pub fn to_uuid_or_null(input: str) -> Option<Uuid> {
    // A valid input has at most 36 BMP characters and at most 108 UTF-8 bytes.
    if input.len() > 108 { return .None }
    let parts = input.split("-")
    if parts.len() != 5 { return .None }
    let fields: Vec<u64> = []
    let units: i32 = 4
    for part in parts {
        let first = true
        let digits: i32 = 0
        let value = 0u64
        for c in part.chars() {
            units += 1
            if units > 36 { return .None }
            if first && c == 43 { first = false; continue }
            first = false
            let digit = uuid_digit(c) ?? return .None
            if value > 576460752303423487 { return .None }
            value = value * 16 + digit
            digits += 1
        }
        if digits == 0 { return .None }
        fields.push(value)
    }
    let high = ((fields[0] & 4294967295) << 32) | ((fields[1] & 65535) << 16) | (fields[2] & 65535)
    let low = ((fields[3] & 65535) << 48) | (fields[4] & 281474976710655)
    .Some(Uuid { most: high, least: low })
}

pub fn is_uuid(input: str) -> bool { to_uuid_or_null(input) is .Some(_) }

// The host supplies the class package's specification version. An empty
// present version has the same semantics as any other non-null version.
pub fn is_run_from_jar(specification_version: Option<str>) -> bool {
    specification_version is .Some(_)
}`

// Java 21 UUID.fromString fixtures, represented using Long.toUnsignedString on
// getMostSignificantBits and getLeastSignificantBits. Keep the strings exact.
const accepted = [
  ["0-0-0-0-0", "0", "0"],
  ["a-B-3-4-5", "42950393859", "1125899906842629"],
  ["a1b2c3d4-ABCD-4321-9AcF-0099ff0Ff110", "11651590504143733537", "11155135463429239056"],
  ["ffffffff-ffff-ffff-ffff-ffffffffffff", "18446744073709551615", "18446744073709551615"],
  ["+1-+2-+3-+4-+5", "4295098371", "1125899906842629"],
  ["123456789-fffff-abcde-10000-0", "2541551407123643614", "0"],
  ["1-2-3-4-123456789abcd", "4295098371", "1164680903633869"],
  ["7fffffffffffffff-0-0-0-0", "18446744069414584320", "0"],
  ["0000000000000000000000000000-0-0-0-0", "0", "0"],
  ["00000000-0000-0000-0000-000000000000", "0", "0"],
  ["０１２３４５６７-８９ＡＢ-ＣＤＥＦ-０１２３-４５６７８９ａｂｃｄｅｆ", "81985529216486895", "81985529216486895"],
  ["٣-४-๕-౬-૭", "12885164037", "1688849860263943"]
]
const rejected = [
  "",
  "8000000000000000-0-0-0-0",
  "0-0-0-0-8000000000000000",
  "00000000000000000000000000000-0-0-0-0",
  "٣-४-฿-1-2",
  "𝟙-2-3-4-5",
  "a-b-c-d",
  "a-b-c-d-e-f",
  "a-b-c-d-e-",
  "-1-2-3-4",
  "1--3-4-5",
  "1-2-3-4-",
  "+-1-2-3-4",
  "++3-1-2-3-4",
  " 1-2-3-4-5",
  "1-2-3-4-5 ",
  "1-2-3-4-g",
  "1-2-3-4-0x01",
  "1-2-3-4-5+",
  "1-2-3-4-+",
  "{00000000-0000-0000-0000-000000000000}"
]
const test = [
  ...accepted.flatMap(([input,most,least])=>[
    'assert is_uuid('+JSON.stringify(input)+')',
    'assert to_uuid_or_null('+JSON.stringify(input)+') == .Some(Uuid { most: '+most+'u64, least: '+least+'u64 })'
  ]),
  ...rejected.flatMap(input=>[
    'assert !is_uuid('+JSON.stringify(input)+')',
    'assert to_uuid_or_null('+JSON.stringify(input)+') is .None'
  ]),
  // Package metadata absent from a classes directory, present in a JAR with Specification-Version.
  'assert !is_run_from_jar(.None)',
  'assert is_run_from_jar(.Some("1.2"))',
  'assert is_run_from_jar(.Some(""))'
].join('\n')

export const stringPort={source,abi,test,code}
