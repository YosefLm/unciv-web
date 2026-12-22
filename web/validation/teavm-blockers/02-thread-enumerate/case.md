# Thread.enumerate

## Expected behavior

Enumeration includes the current thread.

## Why Unciv needs it

Thread diagnostics enumerate active threads during disposal.

Observed in `web/build/extension.log` at `UncivGame.logRunningThreads(UncivGame.kt:490)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case02.java](Case02.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 02**  `Method java.lang.Thread.enumerate([Ljava/lang/Thread;)I was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 2
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case02` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
