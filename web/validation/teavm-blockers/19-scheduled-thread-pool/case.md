# 19 — `ScheduledThreadPoolExecutor`

## Expected behavior

A one-shot scheduled callable completes and publishes its result through a scheduled future.

## Relevance

The JVM coroutine adapter used by `core/src/com/unciv/utils/Concurrency.kt` checks for scheduled executors when configuring cancellation and delays.

## Caveats

Unciv creates cached pools. This tests a type referenced by the adapter without requiring precise timer resolution.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case19.java](Case19.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 19**  `Class java.util.concurrent.ScheduledThreadPoolExecutor was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 19
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case19` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
