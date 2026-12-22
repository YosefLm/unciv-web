# File.toPath conversion

**Expected behavior**

A relative file keeps its native path spelling and remains relative.

**Relevance**

Save code bridges File and NIO paths.

**Caveats**

No files are created.

## Validation snapshot

Tested against the [pinned toolchains](../README.md#reproduction) in this report.

| Probe | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [Case33.java](Case33.java) | Pass | Missing API | Pass | Compile blocked | Pass |

- **Stock 33**  `Method java.io.File.toPath()Ljava/nio/file/Path; was not found`

Headless Chrome 159 runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.

## How to reproduce

From the Unciv root with the [setup described here](../README.md#reproduction), run

```powershell
python web/validation/teavm-blockers/run.py --cases 33
```

The JVM and each generated JavaScript program must finish successfully and print their own `PASS:Case33` marker.
After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.
