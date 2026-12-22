# Unreachable predecessor in a dominator tree

## Expected behavior

Starting at node 2, the immediate dominator of node 4 is node 3. Nodes 0 and 1 are unreachable and have no immediate dominator.

## Relevance

An unreachable edge into a reachable block previously crashed compiler analysis. This is the fork's five-node regression graph, run unchanged against both compilers.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock compiler | Fork compiler | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case45Test.java](Case45Test.java) | — | Fail | Pass (1) | N/A | N/A |

- **Stock 45**  `java.lang.ArrayIndexOutOfBoundsException: Index -1 out of bounds for length 5`

Browser testing is inapplicable. This JUnit suite exercises the compiler and produces no browser program.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 45
```

The runner selects `org.teavm.common.Case45Test` in both compiler checkouts. Results come from the JUnit XML. No separate JVM reference applies.
