# Thread subclass.setContextClassLoader

## Expected behavior

The inherited setter updates the worker's context loader.

## Why Unciv needs it

Coroutine scheduler workers inherit the context loader setter.

Observed in `web/build/extension.log` at `kotlinx.coroutines.scheduling.CoroutineScheduler$Worker.<init>(CoroutineScheduler.kt:604)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case04.java](Case04.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 04**  `Method java.lang.Thread.setContextClassLoader(Ljava/lang/ClassLoader;)V was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 4
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case04` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
