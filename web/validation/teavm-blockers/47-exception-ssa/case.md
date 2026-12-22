# SSA reconstruction for exception handlers

## Expected behavior

PhiUpdater produces the expected incoming values and instruction order in the pinned IR fixtures.

## Relevance

The older fork deduplicated incoming versions. The newer compiler uses a different SSA invariant. These are upstream regression tests, not a replay of the deleted fork test.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock compiler | Fork compiler | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [suite.txt](suite.txt) | — | Pass (10) | Pass (10) | N/A | N/A |

Browser testing is inapplicable. This JUnit suite exercises the compiler and produces no browser program.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 47
```

The runner selects `org.teavm.model.util.test.PhiUpdaterTest` in both compiler checkouts. Results come from the JUnit XML. No separate JVM reference applies.

The executable fixtures live in the pinned TeaVM checkout. [Open the JUnit source](https://github.com/konsoletyper/teavm/blob/fc0abd2ce732dc7e1b1cd3753e97915c0ebe66ae/core/src/test/java/org/teavm/model/util/test/PhiUpdaterTest.java).
