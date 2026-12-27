// Original: tests/build.gradle.kts
// Public ABI hints and private checks are kept separate. Never send assertions to Pi.
const personalities = ["Friendly", "Neutral", "Hostile", "Irrational"]
const directions = ["TopRight", "BottomRight", "Bottom", "BottomLeft", "TopLeft", "Top"]

// Enum pattern tests do not require candidates to derive Eq or Copy.
function optionCase(expression: string, variant: string, index: number) {
    return `let .Some(v${index}) = ${expression} else { assert false; return }
assert v${index} is .${variant}`
}

function updateKeyChecks() {
    // Long.mix multiplies as a signed JVM Long and sign-extends its Int argument.
    const checks: string[] = []
    for (const seed of [0n, 2n, 3n, 4n, -9876543210n, (1n << 63n) - 1n, -(1n << 63n)]) {
        const mix = (value: number) => BigInt.asIntN(64, seed * 31n + BigInt(value))
        for (const value of [0, -1, -3, 42, 2147483647, -2147483648]) {
            checks.push(`assert mix_int(${seed}, ${value}) == ${mix(value)}`)
            checks.push(`assert mix_hash(${seed}, .Some(${value})) == ${mix(value)}`)
        }
        checks.push(`assert mix_hash(${seed}, .None) == ${mix(0)}`)
        checks.push(`assert mix_bool(${seed}, true) == ${mix(1)}`)
        checks.push(`assert mix_bool(${seed}, false) == ${mix(0)}`)
    }
    return checks.join("\n")
}

function activationChecks() {
    // Original: core/src/com/unciv/ui/components/input/ActivationTypes.kt
    // DoubleRightClick deliberately has tapCount 1 in the pinned Kotlin source.
    const rows: [string, number, number, string?][] = [
        ["Keystroke", 0, 0, "Tap"], ["Tap", 1, 0, "Keystroke"],
        ["Doubletap", 2, 0], ["Tripletap", 3, 0],
        ["RightClick", 1, 1, "Longpress"], ["DoubleRightClick", 1, 1],
        ["Longpress", 0, 0, "RightClick"],
    ]
    const checks = ["let gestures: Vec<ActivationTypes> = ActivationTypes.gestures()", "assert gestures.len() == 6"]
    for (const [i, [name, taps, button, equivalent]] of rows.entries()) {
        const item = `ActivationTypes.${name}`
        checks.push(`assert ${item}.tap_count() == ${taps}`, `assert ${item}.button() == ${button}`,
            `assert ${item}.is_gesture() == ${i !== 0}`)
        if (i !== 0) checks.push(`assert gestures[${i - 1}] is .${name}`)
        for (const [other] of rows) {
            checks.push(`assert ${item}.is_equivalent(.${other}) == ${other === equivalent}`)
        }
        checks.push(`let eq${i}: Vec<ActivationTypes> = ActivationTypes.equivalent_values(.${name})`,
            `assert eq${i}.len() == ${equivalent ? 1 : 0}`)
        if (equivalent) checks.push(`assert eq${i}[0] is .${equivalent}`)
    }
    return checks.join("\n")
}

export const cases:Record<string,[string,string]> = {
ServerFeatureSet:["pub struct ServerFeatureSet with public auth_version and chat_version i32 defaults",
`let d = ServerFeatureSet {}
let auth: i32 = d.auth_version
let chat: i32 = d.chat_version
assert auth == 0 && chat == 0
let s = ServerFeatureSet { chat_version: 4 }
assert s.auth_version == 0 && s.chat_version == 4
let a = ServerFeatureSet { auth_version: -7 }
assert a.auth_version == -7 && a.chat_version == 0
let b = ServerFeatureSet { auth_version: 2147483647, chat_version: -2147483648 }
assert b.auth_version == 2147483647 && b.chat_version == -2147483648`],
BattleConstants:["top-level pub const in original UPPER_CASE, Int=i32 Float=f32",
`let integers: [i32; 7] = [LANDING_MALUS, BOARDING_MALUS, ATTACKING_ACROSS_RIVER_MALUS, MISSING_RESOURCES_MALUS, EMBARKED_DEFENCE_BONUS, FORTIFICATION_BONUS, DAMAGE_TO_CIVILIAN_UNIT]
let floats: [f32; 2] = [BASE_FLANKING_BONUS, DAMAGE_REDUCTION_WOUNDED_UNIT_RATIO_PERCENTAGE]
assert integers[0] == -50 && integers[1] == -50 && integers[2] == -20
assert integers[3] == -25 && integers[4] == 100 && integers[5] == 20 && integers[6] == 40
assert floats[0] == 10.0 && floats[1] == 300.0`],
MusicMood:["top-level pub const UPPER_CASE; pub fn peace_or_war(at_war: bool) -> str; THEME_OR_PEACE: [str; 2]",
`assert THEME == "Theme" && PEACE == "Peace" && WAR == "War"
assert DEFEAT == "Defeat" && MENU == "Menu" && AMBIENT == "Ambient"
assert GOLDEN == "Golden" && WONDER == "Wonder" && RESEARCHED == "Researched" && VICTORY == "Victory"
assert peace_or_war(true) == WAR && peace_or_war(false) == PEACE
let themes: [str; 2] = THEME_OR_PEACE
assert themes[0] == THEME && themes[1] == PEACE`],
TerrainType:["pub enum TerrainType; pub fn TerrainType.is_base_terrain(v: TerrainType) -> bool",
`assert TerrainType.Land.is_base_terrain() && TerrainType.Water.is_base_terrain()
assert !TerrainType.TerrainFeature.is_base_terrain() && !TerrainType.NaturalWonder.is_base_terrain()`],
BaseRuleset:["pub enum BaseRuleset; pub fn BaseRuleset.full_name(v: BaseRuleset) -> str",
`assert BaseRuleset.Civ_V_Vanilla.full_name() == "Civ V - Vanilla"
assert BaseRuleset.Civ_V_GnK.full_name() == "Civ V - Gods & Kings"`],
CityStatePersonality:["pub enum CityStatePersonality with safe_value_of(name: Option<str>) -> Option<CityStatePersonality> as static method",
[
    ...personalities.map((name, i) => optionCase(`CityStatePersonality.safe_value_of(.Some("${name}"))`, name, i)),
    ...["", "hostile", "HOSTILE", "Friendly ", " Neutral", "Irrational!", "Unknown"].map(
        name => `assert CityStatePersonality.safe_value_of(.Some("${name}")).is_none()`),
    "assert CityStatePersonality.safe_value_of(.None).is_none()"
].join("\n")],
NeighborDirection:["pub enum NeighborDirection with clock_position(v: NeighborDirection) -> i32 and static by_clock_position(n: i32) -> Option<NeighborDirection>",
[
    ...directions.flatMap((name, i) => [
        `assert NeighborDirection.${name}.clock_position() == ${2 * (i + 1)}`,
        optionCase(`NeighborDirection.by_clock_position(${2 * (i + 1)})`, name, i)
    ]),
    ...[-2147483648,-2,-1,0,1,3,5,7,9,11,13,14,24,2147483647].map(
        n => `assert NeighborDirection.by_clock_position(${n}).is_none()`)
].join("\n")],
FontMetricsCommon:["pub struct FontMetricsCommon with same public field names, Float=f32",
`let m = FontMetricsCommon { ascent: 9.5, descent: -3.0, height: 12.5, leading: 0.5 }
let fields: [f32; 4] = [m.ascent, m.descent, m.height, m.leading]
assert fields[0] == 9.5 && fields[1] == -3.0 && fields[2] == 12.5 && fields[3] == 0.5
let z = FontMetricsCommon { ascent: 7.125, descent: 2.75, height: 10.0, leading: 0.0 }
assert z.ascent == 7.125 && z.descent == 2.75 && z.height == 10.0 && z.leading == 0.0`],
UpdateKey:["top-level pub fn mix_int(seed:i64, value:i32) -> i64, mix_bool(seed:i64,value:bool) -> i64 and mix_hash(seed:i64,hash:Option<i32>) -> i64 for precomputed nullable hash, @overflow(wrap)",
updateKeyChecks()],
ActivationTypes:["pub enum ActivationTypes; methods is_equivalent(self, other), tap_count(self), button(self), is_gesture(self); static gestures() and equivalent_values(type) return Vec<ActivationTypes>",
activationChecks()]
}
