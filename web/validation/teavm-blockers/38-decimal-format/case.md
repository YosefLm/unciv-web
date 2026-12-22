# DecimalFormat omitted suffixes

**Expected behavior**

Both omitted suffixes are empty strings and the formatted value is `-1,234.5`.

**Relevance**

WEB-011 affected crash-screen formatting.

**Caveats**

US symbols isolate the pattern from host locale defaults.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case38.java](Case38.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 38**  `JavaError: Unexpected decimal affix or output`
- **Chrome 159, stock 38**  `Error: Unexpected decimal affix or output`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 38
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case38` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
