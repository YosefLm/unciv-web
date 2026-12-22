# UUID(long,long)

## Expected behavior

The constructor preserves both supplied 64-bit values. Case12 checks the
canonical UUID string for 123 and 456. Case12b also reads the values back
through the two bit getters, which are separate APIs.

## Why Unciv needs it

Unciv generates reproducible UUIDs from two random longs.

Observed in `web/build/extension.log` at `com.unciv.utils.RandomnessKt.pseudoRandomUuid(Randomness.kt:24)`.

The fork compiler reports both `getMostSignificantBits()` and `getLeastSignificantBits()` missing in Case12b.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case12.java](Case12.java) | Pass | Missing API | Pass | Compile blocked | Pass |
| [Case12b.java](Case12b.java) | Pass | Missing API | Missing API | Compile blocked | Compile blocked |

- **Stock 12**  `Method java.util.UUID.<init>(JJ)V was not found`
- **Stock 12b**  `Method java.util.UUID.<init>(JJ)V was not found`
- **Fork 12b**  `Method java.util.UUID.getMostSignificantBits()J was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 12
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case12` marker (with a trailing `b` for the supplemental probe).
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
