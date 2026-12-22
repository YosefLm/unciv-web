# ClassLoader.getSystemResources

## Expected behavior

The system resource enumeration is empty for a nonexistent service.

## Why Unciv needs it

SLF4J searches system resources for bindings.

Observed in `web/build/extension.log` at `org.slf4j.LoggerFactory.findPossibleStaticLoggerBinderPathSet(LoggerFactory.java:282)`.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case07.java](Case07.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 07**  `Method java.lang.ClassLoader.getSystemResources(Ljava/lang/String;)Ljava/util/Enumeration; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 7
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case07` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
