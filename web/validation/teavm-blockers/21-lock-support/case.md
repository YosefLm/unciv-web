# 21 — `LockSupport.parkNanos and unpark`

## Expected behavior

A parked worker publishes its blocker, resumes on the same Java thread after an explicit unpark and clears the blocker.

## Relevance

`core/src/com/unciv/ui/images/ImageGetter.kt` uses JVM `runBlocking` to wait for font setup. The coroutine runtime parks the calling thread and wakes it on completion.

## Caveats

The five-second timeout is a safety bound longer than the observation and join deadlines.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case21.java](Case21.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 21**  `Class java.util.concurrent.locks.LockSupport was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 21
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case21` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
