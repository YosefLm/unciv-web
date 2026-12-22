# Loop-invariant motion across exceptional edges

## Expected behavior

Both exceptionPhiInput and exceptionPhiInputAssign produce the reference IR, remain stable on the second pass and survive phi reconstruction.

## Relevance

The original fork carried a loop optimizer workaround. The selected upstream tests check exception-edge handling. They do not reproduce every historical Unciv graph.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock compiler | Fork compiler | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [suite.txt](suite.txt) | — | Pass (2) | Pass (2) | N/A | N/A |

Browser testing is inapplicable. This JUnit suite exercises the compiler and produces no browser program.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 46
```

The runner selects `org.teavm.model.optimization.test.LoopInvariantMotionTest` in both compiler checkouts. Results come from the JUnit XML. No separate JVM reference applies.

The executable fixtures live in the pinned TeaVM checkout. [Open the JUnit source](https://github.com/konsoletyper/teavm/blob/fc0abd2ce732dc7e1b1cd3753e97915c0ebe66ae/core/src/test/java/org/teavm/model/optimization/test/LoopInvariantMotionTest.java).
