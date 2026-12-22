# 23 — `Condition.await`

## Expected behavior

Signalling without owning the lock fails. A timed wait without a signal expires and returns with the write lock held.

## Relevance

The read-write lock support described in `web/COMPATIBILITY.md` includes the condition returned by its write lock. Code following a wait depends on restored ownership.

## Caveats

This uses the write lock to obtain a real condition and tests a timeout without another thread.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case23.java](Case23.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 23**  `Class java.util.concurrent.locks.ReentrantReadWriteLock was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 23
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case23` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
