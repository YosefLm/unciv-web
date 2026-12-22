# Throwable stack availability

## Expected behavior

An exception thrown in a helper exposes at least one stack frame.

## Relevance

The previous coroutine recovery path expected frames. Empty stacks can be intentional on TeaVM. This checks diagnostic behavior, not full coroutine recovery or source map decoding.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case41.java](Case41.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 41**  `JavaError: empty stack`
- **Chrome 159, stock 41**  `Error: empty stack`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 41
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case41` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
