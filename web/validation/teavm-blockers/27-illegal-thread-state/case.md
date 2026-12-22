# 27 — `IllegalThreadStateException`

## Expected behavior

Starting a terminated Java thread again throws `IllegalThreadStateException`.

## Relevance

The thread factory in `core/src/com/unciv/utils/Concurrency.kt` creates fresh workers. Java executors rely on the distinction between reusing a live worker and trying to restart an exited one.

## Caveats

The exception is checked after a bounded join, so the test does not depend on the worker still running.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case27.java](Case27.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 27**  `JavaError: Restarting a terminated thread must fail`
- **Chrome 159, stock 27**  `Error: Restarting a terminated thread must fail`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 27
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case27` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
