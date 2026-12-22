# Charset.isSupported

## Expected behavior

UTF-8 is supported and an unknown charset is rejected.

## Why Unciv needs it

Ktor checks supported response character sets.

Observed in `web/build/extension.log` at `io.ktor.utils.io.charsets.CharsetJVMKt.isSupported(CharsetJVM.kt:27)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case11.java](Case11.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 11**  `Method java.nio.charset.Charset.isSupported(Ljava/lang/String;)Z was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 11
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case11` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
