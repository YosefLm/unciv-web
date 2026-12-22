# Unmatched capture groups in replacements

**Expected behavior**

The two matches select different alternatives. Each unmatched group contributes an empty string.

**Relevance**

WEB-012 affected language-picker labels on the first and subsequent replacements.

**Caveats**

Covers numeric group references with replaceAll.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case39.java](Case39.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 39**  `JavaError in Matcher.processReplacement`
- **Chrome 159, stock 39**  `Error`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 39
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case39` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
