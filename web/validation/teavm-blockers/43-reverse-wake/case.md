# Reverse worker wake-up

## Expected behavior

Two workers park separately. Waking the second leaves the first parked. Each resumes with its original identity.

## Relevance

Coroutine scheduling relies on waking the right worker. A missing LockSupport blocks this test before the scheduling behavior can be evaluated.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case43.java](Case43.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 43**  `Class java.util.concurrent.locks.LockSupport was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 43
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case43` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
