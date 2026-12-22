# Kotlin class supertypes

## Expected behavior

The first supertype of a simple child has the parent class as its classifier.

## Relevance

Unciv uses Kotlin reflection to inspect type hierarchies. This tests a concrete non-generic class through Kotlin 2.4.20, without inferring support for erased generic parameters.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case40.java](Case40.java) | Pass | Fail | Pass | Fail | Pass |

- **Stock 40**  `JavaError: Kotlin reflection implementation is not found at runtime. Make sure you have kotlin-reflect.jar in the classpath`
- **Chrome 159, stock 40**  `Error: Kotlin reflection implementation is not found at runtime. Make sure you have kotlin-reflect.jar in the classpath`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 40
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case40` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
