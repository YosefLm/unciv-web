# DefaultFileSystem through FileSystems

**Expected behavior**

The default filesystem is open and owns the paths it creates.

**Relevance**

File APIs rely on a shared default filesystem.

**Caveats**

Uses the public API and makes no persistence assumptions.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case34.java](Case34.java) | Pass | Pass | Pass | Pass | Pass |

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 34
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case34` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
