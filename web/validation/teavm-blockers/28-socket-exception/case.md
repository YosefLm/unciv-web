# SocketException messages

**Expected behavior**

The default message is null and an explicit message survives assignment to IOException.

**Relevance**

Network error handlers report socket messages.

**Caveats**

No socket is opened.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case28.java](Case28.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 28**  `Class java.net.SocketException was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 28
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case28` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
