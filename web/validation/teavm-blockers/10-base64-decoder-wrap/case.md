# Base64.Decoder.wrap

## Expected behavior

The wrapped stream returns the original bytes.

## Why Unciv needs it

Save import decodes a wrapped input stream.

Observed in `web/build/extension.log` at `com.unciv.logic.files.FileConversions.unzippedInputStream(FileConversions.kt:33)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case10.java](Case10.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 10**  `Method java.util.Base64$Decoder.wrap(Ljava/io/InputStream;)Ljava/io/InputStream; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 10
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case10` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
