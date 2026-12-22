# Unciv TeaVM compatibility cases

[Results by outcome](#results) | [Run the suite](#reproduction)

Each numbered directory contains a case description, expected behavior, rerun command and measured status. Cases 01–44 are standalone Java programs. Cases 45–47 run compiler JUnit tests. Cases 12 and 13 each include a second probe to separate a missing type or constructor from related API gaps. The table includes both supplemental probes and groups the 47 primary cases by outcome.

**Read the results by stage.** Missing API means the program could not be compiled to JavaScript. Fail means a compiled program or JUnit check failed. A pass covers only that example. Some probes share a dependency, such as the worker subclass and the Thread setter. The row count is not a count of independent bugs.

The reports show the first missing API per probe. Additional diagnostics are in the compile logs. The JavaScript tests run under Node and headless Chrome on localhost. Each page must print its exact pass marker and finish without an error within ten seconds. Cases 45-47 run only in JUnit. They do not cover WebGL rendering, game state or end-to-end browser storage. A class lookup can also depend on the compiler's reflection configuration. No TeaVM or game code is patched by the harness.

## Browser integration run

The [Unciv checkout](https://github.com/YosefLm/unciv-web/tree/7a390c007c57127959312acbf6bc5f7c7be5436b) built with [TeaVM 0d178940e](https://github.com/YosefLm/teavm/commit/0d178940eebf5f08a83bddba0f28091cabf183c3) via the local source override. Chrome 159 passed the HTTP and standalone font contracts. The game accepted a valid custom font, fell back for malformed bytes, reached the world screen via Quickstart, and displayed Windowed mode before and after refresh. This run leaves the production archive pin unchanged.

## Reproduction

Use Python 3.10+, JDK 21, Gradle 9.6.1 and Node 26 with Web Crypto. The original run used Windows, JDK 21.0.12 and Node 26.7.0. The DOS attribute test needs a filesystem with DOS attributes. Run at the Unciv root. Use separate source checkouts with these exact revisions.

| Target | Sibling checkout | Source |
|---|---|---|
| Stock | `../teavm-vanilla` | [fc0abd2ce732dc7e1b1cd3753e97915c0ebe66ae](https://github.com/konsoletyper/teavm/commit/fc0abd2ce732dc7e1b1cd3753e97915c0ebe66ae) |
| Fork | `../teavm-unciv` | [0d178940eebf5f08a83bddba0f28091cabf183c3](https://github.com/YosefLm/teavm/commit/0d178940eebf5f08a83bddba0f28091cabf183c3) |

```powershell
# With the two source checkouts above and gradle on PATH
gradle -Pweb :web:classes
python web/validation/teavm-blockers/run.py
# One case or a small subset
python web/validation/teavm-blockers/run.py --cases 1 12 45
python web/validation/teavm-blockers/run.py --targets fork --cases 21 43
```

The initial Gradle command populates the Kotlin 2.4.20 cache used by case 40. Use `--gradle` with the full executable path if needed. Override checkout locations with `--stock` and `--fork`. Run builds serially. Allow 8 GB of Gradle heap.

The harness compiles Java with `javac --release 17` and runs each main independently. The Gradle init script reuses the web target classpath and optimization setting, enables suspension and creates one generation task per entry point. Results require both a successful exit and the case's marker. Compiler tests use the source checkout's JUnit tasks and XML reports.

A nonzero exit is expected while any selected case fails. Inspect `build/<target>/` for per-case logs, generated JS, Gradle diagnostics and compiler XML. The runner leaves the game bundle alone. After the full run, execute `node web/validation/teavm-blockers/browser.cjs` to test every compiled program. Set `CHROME` to your Chrome executable if it is outside the default Windows location. The runner uses an isolated profile under build and records outcomes in `build/browser.json` with individual browser logs. Run `python web/validation/teavm-blockers/snapshot.py` only after a complete matrix run to update the Markdown and [machine-readable snapshot](results.json).

## Results

JVM passed **44/44**. Stock TeaVM passed **7/47**. Refreshed fork passed **47/47**. Chrome 159 (stock) passed **5/44**, with 9 runtime failures and 30 blocked at compilation. Chrome 159 (fork) passed **44/44**, with 0 runtime failures and 0 blocked at compilation.

Sorted by outcome, then case ID. The two supplemental rows are excluded from totals.

### Fork compilation blocked

| Case | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [12b - UUID getters (supplemental)](12-uuid-bits/case.md) | Pass | Missing API | Missing API | Compile blocked | Compile blocked |
| [13b - DOS attribute view (supplemental)](13-dos-file-attributes/case.md) | Pass | Missing API | Missing API | Compile blocked | Compile blocked |

### Stock runtime failures

| Case | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [26 - Thread.start, isAlive and join](26-thread-lifecycle/case.md) | Pass | Fail | Pass | Fail | Pass |
| [27 - IllegalThreadStateException](27-illegal-thread-state/case.md) | Pass | Fail | Pass | Fail | Pass |
| [31 - SecureRandom across the Web Crypto quota](31-secure-random/case.md) | Pass | Fail | Pass | Fail | Pass |
| [35 - DefaultPath normalization](35-default-path/case.md) | Pass | Fail | Pass | Fail | Pass |
| [36 - Class.getPackage metadata](36-class-package/case.md) | Pass | Fail | Pass | Fail | Pass |
| [38 - DecimalFormat omitted suffixes](38-decimal-format/case.md) | Pass | Fail | Pass | Fail | Pass |
| [39 - Unmatched capture groups in replacements](39-regex-replacement/case.md) | Pass | Fail | Pass | Fail | Pass |
| [40 - Kotlin class supertypes](40-kotlin-supertypes/case.md) | Pass | Fail | Pass | Fail | Pass |
| [41 - Throwable stack availability](41-throwable/case.md) | Pass | Fail | Pass | Fail | Pass |

### Stock compilation blocked

| Case | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [01 - Serial render executor](01-render-executor/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [02 - Thread.enumerate](02-thread-enumerate/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [03 - Thread.setContextClassLoader](03-thread-context-loader/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [04 - Worker.setContextClassLoader](04-worker-context-loader/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [05 - Locale.forLanguageTag](05-locale-language-tag/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [06 - ClassLoader.getResources](06-classloader-resources/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [07 - ClassLoader.getSystemResources](07-system-resources/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [08 - ClassLoader.loadClass](08-classloader-load-class/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [09 - Base64.Encoder.wrap](09-base64-encoder-wrap/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [10 - Base64.Decoder.wrap](10-base64-decoder-wrap/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [11 - Charset.isSupported](11-charset-supported/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [12 - UUID(long,long)](12-uuid-bits/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [13 - DosFileAttributes](13-dos-file-attributes/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [14 - Package.getSpecificationVersion](14-package-specification-version/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [15 - SecureRandom.getInstanceStrong](15-strong-secure-random/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [16 - Executors.newCachedThreadPool(ThreadFactory)](16-cached-thread-pool/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [17 - ExecutorService.submit, Future.get, shutdown](17-executor-service/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [18 - FutureTask.cancel](18-future-task-cancellation/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [19 - ScheduledThreadPoolExecutor](19-scheduled-thread-pool/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [20 - LinkedBlockingQueue](20-linked-blocking-queue/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [21 - LockSupport.parkNanos and unpark](21-lock-support/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [22 - ReentrantReadWriteLock](22-read-write-lock/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [23 - Condition.await](23-condition/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [24 - AtomicReferenceArray.compareAndSet](24-atomic-reference-array/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [28 - SocketException messages](28-socket-exception/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [29 - ConnectException catch hierarchy](29-connect-exception/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [30 - MessageDigest SHA-1 interoperability](30-message-digest/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [32 - German collation](32-collator/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [33 - File.toPath conversion](33-file-to-path/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |
| [43 - Reverse worker wake-up](43-reverse-wake/case.md) | Pass | Missing API | Pass | Compile blocked | Pass |

### Both pass

| Case | JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [25 - TimeUnit.convert](25-time-unit/case.md) | Pass | Pass | Pass | Pass | Pass |
| [34 - DefaultFileSystem through FileSystems](34-default-file-system/case.md) | Pass | Pass | Pass | Pass | Pass |
| [37 - InputStreamReader at EOF](37-reader-eof/case.md) | Pass | Pass | Pass | Pass | Pass |
| [42 - Interrupting a monitor wait](42-monitor/case.md) | Pass | Pass | Pass | Pass | Pass |
| [44 - Closing a reader twice](44-reader-close/case.md) | Pass | Pass | Pass | Pass | Pass |

### Compiler suites

| Case | JVM | Stock compiler | Fork compiler | Stock Chrome | Fork Chrome |
|---|---|---|---|---|---|
| [45 - Unreachable predecessor in a dominator tree](45-dominators/case.md) | — | Fail | Pass (1) | N/A | N/A |
| [46 - Loop-invariant motion across exceptional edges](46-loop-motion/case.md) | — | Pass (2) | Pass (2) | N/A | N/A |
| [47 - SSA reconstruction for exception handlers](47-exception-ssa/case.md) | — | Pass (10) | Pass (10) | N/A | N/A |
