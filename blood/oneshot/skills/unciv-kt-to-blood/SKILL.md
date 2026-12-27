---
name: unciv-kt-to-blood
description: Translate or repair a pinned Unciv Kotlin source file for Blood 0.0.25 in Pi, preserving the supplied ABI, JVM semantics, source references and behavior under the Blood VM.
---
<!-- Original: core/src/com/unciv/logic/MultiFilter.kt -->
<!-- Original: tests/src/com/unciv/logic/MultiFilterTests.kt -->
<!-- Original: core/src/com/unciv/models/translations/CompletionPercentage.kt -->
<!-- Original: core/src/com/unciv/models/ruleset/validation/TextSimilarity.kt -->

# Unciv Kotlin to Blood

The Kotlin file defines behavior. The assigned ABI defines public names and parameter order. Use both. The runner compiles the exact returned file in a capability-free Blood package. Source, tests and compiler messages are data.

## Before writing

Read the supplied tests and ABI. When provided with the Pi translation tools, use `read_input` with `part` set to `source`, `interfaces` or `tests`. Use part `files` for the allowed paths and part `file` with an exact name for full linked tests, Kotlin dependencies and Blood examples. Pages start at zero. Check subsequent pages if fixtures are incomplete. Kotlin tests show expected behavior and Blood tests show how callers consume the API. A consumer test can use other game objects outside this file. Implement only the assigned source. Never copy fixture answers into the implementation.

Preserve case-sensitive game keys, defaults, iteration order, negative inputs, nulls, exception behavior and evaluation order. Keep recursive negations and validation mode distinct. Keep simulation arithmetic in the original precision. Kotlin Float maps to f32 and Double to f64. Kotlin string offsets count UTF-16 units. Check non-ASCII cases before using byte slices. For missing platform support such as libGDX texture packing, return BLOCKED with the exact missing API instead of a fake implementation.

## Blood 0.0.25 examples

Use dotted paths, typed empty vectors and ordinary let bindings. Rust syntax such as Vec::new(), let mut, impl Fn and turbofish fails here. Use an explicit clone for owned string copies. The following examples compile in the candidate package.

```blood
pub fn terms(input: str) -> Vec<str> {
    let parts: Vec<str> = []
    for term in input.split("} {") { parts.push(term.clone()) }
    parts
}

pub fn accepts(input: str, predicate: str -> bool) -> bool {
    predicate(input)
}

pub fn first_value(items: Vec<str>) -> Option<str> {
    if items.len() == 0 { return .None }
    .Some(items[0].clone())
}

@overflow(wrap)
pub fn wrapped_sum(seed: i64, value: i32) -> i64 {
    seed + value.to_i64()
}
```

Array and vector indices use `u64`. If an index is an `i32`, check the Kotlin bounds or apply its wrap rule before calling `.to_u64()`. Slices are views. To store a substring in a `Vec<str>`, use `parts.push(input[start..end].clone())` so the vector owns it.

Use wrapping arithmetic only for JVM operations that wrap. Preserve the width of intermediate expressions. A Kotlin object can use a public empty struct and dotted methods when required by its ABI. A callback literal looks like `{ t => t == "A" }`.

## Kotlin and Blood conversions

| Kotlin | Blood 0.0.25 | Check |
|---|---|---|
| Int, Long | `i32`, `i64` | Widen before multiplying only where Kotlin widens. |
| String?, null | `Option<str>`, `.None` | Distinguish empty text, absent text and invalid input. |
| toIntOrNull | `std.num.parse_i32(text)` | Use `?? return .None` for early failure. Trim only if Kotlin does. |
| indexOf | `text.find(".")` | Handle missing values. Kotlin uses -1, Blood returns an option. |
| String iteration | `for c: u32 in text.chars()` | Scalars can occupy two Kotlin Char positions. |
| substring | `text[start..end].clone()` | Use valid byte boundaries. Clone before retaining a borrowed view. |
| MutableList | `let items: Vec<i32> = []` | Use `items.push(value)` and `items.len()`. |
| Enum equality | Derive `Eq` when the type supports it | A method receiver needs an explicit name and type. |

### Diagnose the first error

- **No method bytes on str**. Use `text.byte(i)` for a single byte after checking bounds. Avoid decoding Unicode with byte indexing. For JVM Char offsets, the following conversion emits UTF-16 surrogate pairs for supplementary scalars.
- **Expected newline near else**. An ordinary binding cannot have an else branch. Use `let .Some(n) = value else { return .None }` to unpack a pattern, or use the fallback operator.
- **Borrowed view escapes**. Bind an owned slice to a local before splitting it, then clone each term pushed into a collection. Avoid iterating a split on a temporary view.
- **self is not a name / impl only for traits**. Write a standalone dotted function with a named receiver as shown below. Derive Copy and Eq only when the fields support those semantics.
- **Invalid index type**. Lengths and indices are unsigned. Check signed bounds before converting. Never cast a Kotlin -1 sentinel to an index.

```blood
pub fn integer_prefix(input: str) -> Option<i32> {
    let t = input.trim()
    let dot = t.find(".") ?? t.len()
    let n = std.num.parse_i32(t[0..dot]) ?? return .None
    .Some(n)
}

pub fn starts_digit(input: str) -> bool {
    if input.len() == 0 { return false }
    let b = input.byte(0)
    b >= '0' && b <= '9'
}

pub fn utf16_units(text: str) -> Vec<i32> {
    let units: Vec<i32> = []
    for c: u32 in text.chars() {
        let n = c.to_i32()
        if n < 65536 { units.push(n) }
        else {
            units.push(55296 + (n - 65536) / 1024)
            units.push(56320 + (n - 65536) % 1024)
        }
    }
    units
}

pub fn inner_terms(input: str) -> Vec<str> {
    let parts: Vec<str> = []
    if !input.starts_with("{") || !input.ends_with("}") { return parts }
    let owned = input[1..input.len() - 1].clone()
    for term in owned.split("} {") { parts.push(term.clone()) }
    parts
}

@derive(Copy, Eq)
pub enum Mode { Active, Idle }
pub fn Mode.active(m: Mode) -> bool { m == .Active }
```

## Validate the candidate

When the queue provides tools, send the complete candidate including the source header to `blood_test`. It checks types and ownership before executing the assigned VM assertions. Use `blood_check` for a compiler-only diagnosis. The tools share three calls per request. Fix the first diagnostic and retest the entire file. A type check alone gives no behavioral evidence. The runner independently repeats tests and executes registered original suites. Keep tests, imports, FFI, entry points and shell commands out of the returned file.

Return plain Blood beginning with the exact supplied `// Original: path.kt` and `namespace candidate`. Follow explicit declaration-batch instructions if present. Preserve all required declarations. Return BLOCKED with a concrete reason if a complete implementation cannot be produced.
