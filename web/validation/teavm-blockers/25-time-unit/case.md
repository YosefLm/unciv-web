# 25 — `TimeUnit.convert`

## Expected behavior

Overflow saturates at the appropriate signed long limit. Division into coarser units truncates toward zero.

## Relevance

The executor and coroutine support described in `web/COMPATIBILITY.md` converts waits between units. A large timeout wrapping negative could skip a wait.

## Caveats

This isolates numeric conversion from browser timers and scheduling.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case25.java](Case25.java) | Pass | Pass | Pass | Pass | Pass |

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 25
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case25` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
