# Base64.Encoder.wrap

## Expected behavior

Closing the wrapped stream flushes the Base64 output.

## Why Unciv needs it

Save export wraps an output stream in a Base64 encoder.

Observed in `web/build/extension.log` at `com.unciv.logic.files.FileConversions.zippedOutputStream(FileConversions.kt:29)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case09.java](Case09.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 09**  `Method java.util.Base64$Encoder.wrap(Ljava/io/OutputStream;)Ljava/io/OutputStream; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 9
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case09` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
