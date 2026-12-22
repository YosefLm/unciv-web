# 24 — `AtomicReferenceArray.compareAndSet`

## Expected behavior

Only the first compare-and-set can claim an empty slot. Clearing that slot returns the original reference and leaves its neighbor untouched.

## Relevance

The coroutine scheduler used with `core/src/com/unciv/utils/Concurrency.kt` uses atomic arrays for worker and task storage.

## Caveats

This tests observable slot operations without exercising simultaneous hardware threads.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case24.java](Case24.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 24**  `Class java.util.concurrent.atomic.AtomicReferenceArray was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 24
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case24` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
