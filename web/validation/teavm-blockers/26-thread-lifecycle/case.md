# 26 — `Thread.start, isAlive and join`

## Expected behavior

A new worker starts inactive, observes its own identity when run and is inactive again after completion.

## Relevance

`core/src/com/unciv/utils/Concurrency.kt` creates named threads to run jobs and disposes its pools during shutdown. Pool accounting depends on worker lifecycle.

## Caveats

This avoids assuming the worker stays alive long enough to observe it immediately after start.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case26.java](Case26.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 26**  `JavaError: A new thread has not started`
- **Chrome 159, stock 26**  `Error: A new thread has not started`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 26
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case26` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
