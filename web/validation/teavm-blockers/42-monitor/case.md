# Interrupting a monitor wait

## Expected behavior

The waiter reacquires the monitor and sees the interrupt flag cleared on InterruptedException.

## Relevance

Wait-based queue and worker synchronization rely on monitor ownership when interrupted. The test uses a bounded wait and a second thread.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case42.java](Case42.java) | Pass | Pass | Pass | Pass | Pass |

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 42
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case42` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
