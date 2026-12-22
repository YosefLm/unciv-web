# InputStreamReader at EOF

**Expected behavior**

The first read returns Aé and the next reports EOF without a decoder error.

**Relevance**

WEB-021 affected downloaded saves when EOF occurred during a buffered read.

**Caveats**

The short input advertises a nonblocking read even when that read will return EOF. No HTTP or gzip layer is required.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case37.java](Case37.java) | Pass | Pass | Pass | Pass | Pass |

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 37
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case37` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
