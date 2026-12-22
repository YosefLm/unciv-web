# 22 — `ReentrantReadWriteLock`

## Expected behavior

A writer can reenter, downgrade to a read lock and release its write holds. A remaining reader cannot upgrade directly to a writer.

## Relevance

The concurrency support described in `web/COMPATIBILITY.md` includes read-write locks. This checks that code depending on exclusive writes cannot accidentally upgrade a read hold.

## Caveats

This single-threaded probe isolates lock ownership and reentrancy. It does not test fairness.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case22.java](Case22.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 22**  `Class java.util.concurrent.locks.ReentrantReadWriteLock was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 22
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case22` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
