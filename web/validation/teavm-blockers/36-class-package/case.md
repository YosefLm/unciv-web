# Class.getPackage metadata

**Expected behavior**

ArrayList belongs to java.util. Primitives and arrays have no package.

**Relevance**

Reflective class inspection relies on package names.

**Caveats**

Does not test package annotations or version metadata.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case36.java](Case36.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 36**  `JavaError: Unexpected package metadata`
- **Chrome 159, stock 36**  `Error: Unexpected package metadata`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 36
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case36` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
