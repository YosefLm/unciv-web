# Closing a reader twice

## Expected behavior

Closing a BufferedReader twice succeeds. Reading after close raises IOException.

## Relevance

Translation loading previously closed a reader twice. This tests the upstream fix from TeaVM PR #1396.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case44.java](Case44.java) | Pass | Pass | Pass | Pass | Pass |

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 44
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case44` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
