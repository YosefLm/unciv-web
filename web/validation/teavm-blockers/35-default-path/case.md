# DefaultPath normalization

**Expected behavior**

Normalization removes the old directory and its following parent segment.

**Relevance**

Relative save paths may include parent traversals.

**Caveats**

Lexical normalization performs no symlink lookup.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case35.java](Case35.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 35**  `JavaError: null in String.getChars during Path normalization`
- **Chrome 159, stock 35**  `Error: null`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 35
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case35` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
