# Thread.setContextClassLoader

## Expected behavior

The context loader is updated and can be restored.

## Why Unciv needs it

Coroutine executor sets the thread context loader.

Observed in `web/build/extension.log` at `kotlinx.coroutines.DefaultExecutor.createThreadSync(DefaultExecutor.kt:140)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case03.java](Case03.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 03**  `Method java.lang.Thread.setContextClassLoader(Ljava/lang/ClassLoader;)V was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 3
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case03` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
