# Package.getSpecificationVersion

## Expected behavior

The java.lang package exists and reports null for its unspecified manifest version on Java 21.

## Why Unciv needs it

The runtime checks package metadata to detect packaged execution.

Observed in `web/build/extension.log` at `com.unciv.utils.StringExtensionsKt.isRunFromJar(StringExtensions.kt:29)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case14.java](Case14.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 14**  `Method java.lang.Package.getSpecificationVersion()Ljava/lang/String; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 14
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case14` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
