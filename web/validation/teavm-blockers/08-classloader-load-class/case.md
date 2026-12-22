# ClassLoader.loadClass

## Expected behavior

The system loader resolves java.lang.String. A nonexistent class must then
throw ClassNotFoundException. If the first lookup fails, the second check is
not reached. This case does not register additional reflection metadata.

## Why Unciv needs it

SLF4J resolves explicitly specified providers by name.

Observed in `web/build/extension.log` at `org.slf4j.LoggerFactory.loadExplicitlySpecified(LoggerFactory.java:241)`.

## Fork change

The [reflection transformer](https://github.com/YosefLm/teavm/commit/7394c89df0f3fbb99ac57c029e05b51adf94a44f) resolves known names supplied as literals to the system loader at build time without initializing the class. Custom loaders and names supplied at runtime retain their existing behavior. SLF4J providers selected dynamically may still need metadata.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case08.java](Case08.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 08**  `Method java.lang.ClassLoader.loadClass(Ljava/lang/String;)Ljava/lang/Class; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 8
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case08` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
