# 20 — `LinkedBlockingQueue`

## Expected behavior

A bounded queue rejects an extra offer, preserves FIFO order and returns null when an empty timed poll expires.

## Relevance

The gdx-teavm backend’s `WebWindow.java` uses a linked blocking queue to serialize rendering and input while a frame can suspend.

## Caveats

The backend uses the unbounded constructor. The small capacity makes overflow behavior observable without a large allocation.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case20.java](Case20.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 20**  `Class java.util.concurrent.LinkedBlockingQueue was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 20
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case20` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
