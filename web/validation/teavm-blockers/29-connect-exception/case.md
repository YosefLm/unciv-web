# ConnectException catch hierarchy

**Expected behavior**

A SocketException handler catches the connection failure and reads its message.

**Relevance**

Multiplayer code distinguishes connection failures from other I/O errors.

**Caveats**

Only exception dispatch is exercised.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case29.java](Case29.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 29**  `Class java.net.ConnectException was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 29
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case29` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
