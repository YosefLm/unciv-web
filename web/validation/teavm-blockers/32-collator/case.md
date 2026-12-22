# German collation

**Expected behavior**

German sorting places ä before z and equal strings compare equal.

**Relevance**

Localized menus sort translated names.

**Caveats**

Requires German locale data. Other locales may sort ä differently.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case32.java](Case32.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 32**  `Class java.text.Collator was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 32
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case32` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
