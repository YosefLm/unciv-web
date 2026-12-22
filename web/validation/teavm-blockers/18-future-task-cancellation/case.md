# 18 — `FutureTask.cancel`

## Expected behavior

Cancelling before execution prevents the callable from running, marks the task done and makes retrieval throw `CancellationException`.

## Relevance

This isolates the future contract used by the fork’s executor implementation behind `core/src/com/unciv/utils/Concurrency.kt`.

## Caveats

This covers cancellation before execution only.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case18.java](Case18.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 18**  `Class java.util.concurrent.FutureTask was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 18
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case18` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
