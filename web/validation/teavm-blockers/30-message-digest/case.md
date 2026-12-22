# MessageDigest SHA-1 interoperability

**Expected behavior**

ASCII `abc` yields `a9993e364706816aba3e25717850c26c9cd0d89d`.

**Relevance**

Code using existing SHA-1 identifiers needs byte-for-byte compatibility.

**Caveats**

This is a single known-answer test.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case30.java](Case30.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 30**  `Class java.security.MessageDigest was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 30
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case30` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
