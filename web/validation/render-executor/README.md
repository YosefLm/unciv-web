# Browser callback ordering and suspension

The browser backend uses one TeaVM worker to run callbacks in order. When a
frame suspends, input and lifecycle callbacks must wait until it returns.
If the callback throws, another worker must pick up any work it already queued.

See [WebWindow.java](https://github.com/YosefLm/gdx-teavm/blob/c13aa5c34df6f9ab06a464c0c9f7df95c6915677/backends/backend-web/src/main/java/com/github/xpenatan/gdx/teavm/backends/web/dom/impl/WebWindow.java)
and the [browser tests](https://github.com/YosefLm/gdx-teavm/tree/c13aa5c34df6f9ab06a464c0c9f7df95c6915677/repro/web-window).
Unciv uses the browser event loop for background jobs. Font setup runs
inline before atlas loading.

## Checking saves and shutdown

1. Build with `gradle -Pweb :web:test :web:preparePages` and serve
   `web/build/pages/game` over localhost.
2. Start a single-player game. Open the developer console with the backtick
   key and run `game add-spectator`.
3. Open the console again, run `game remove-spectator` and confirm. The map
   should return without a spectator. Repeat removal to check that the game
   reports there is no spectator.
4. Advance a turn, switch tabs, return and reload. Check that Resume opens
   the same game and turn.

`WebEventLoopTest` covers queued and suspended jobs, disposal, cleanup
and starting a new session.

## Previous thread pool experiment

[RenderExecutor.java](RenderExecutor.java) depends only on the JDK.
It queues two tasks, suspends the first with Thread.sleep, then checks ordering
and worker identity. It fails if the second runs early, on the wrong thread,
or fails to complete within three seconds. The sleep models the suspension
point, not font loading itself.

The earlier backend implementation is in
[WebWindow.java](https://github.com/YosefLm/gdx-teavm/blob/d2df1013d297a848734e9928c6bfd508ab053657/backends/backend-web/src/main/java/com/github/xpenatan/gdx/teavm/backends/web/dom/impl/WebWindow.java#L21-L58).

## Reproduction

From the Unciv repository root, use JDK 21, Gradle 9.6.1 and Node.js.
The Java test runs independently. The Gradle init script reuses the game's
TeaVM setup but selects the probe as the entry point and writes to a separate
output directory. Use a clean output directory for each revision.

~~~powershell
javac --release 17 -d web/build/render-executor/classes web/validation/render-executor/RenderExecutor.java
java -cp web/build/render-executor/classes RenderExecutor

# Use the corresponding local source checkouts for these two revisions.
foreach ($variant in 'fork', 'stock') {
    $source = if ($variant -eq 'fork') { 'C:/gits/teavm-unciv' } else { 'C:/gits/teavm-vanilla' }
    gradle -Pweb "-PteavmPath=$source" '-PteavmVersion=0.18.0' -PwebCompilerInProcess=true `
        '-Dorg.gradle.jvmargs=-Xmx10240m -XX:MaxMetaspaceSize=1g' --max-workers=2 --no-daemon `
        '-Pkotlin.compiler.execution.strategy=in-process' -I web/validation/render-executor/probe.gradle `
        "-PprobeVariant=$variant" :web:generateJavaScript
    if ($LASTEXITCODE -eq 0) { node web/validation/render-executor/run.cjs $variant }
}
~~~

## Observed results

| Target | Result |
| --- | --- |
| OpenJDK 21.0.12 | Passed with render-executor=ok |
| Upstream TeaVM fc0abd2ce732dc7e1b1cd3753e97915c0ebe66ae | JavaScript generation failed before execution |
| YosefLm/teavm ec9d39bd423da12314eb26493d5b9c901b98b2d7 | Generated JavaScript passed under Node with render-executor=ok |

The first upstream diagnostic was

~~~
Class java.util.concurrent.ThreadPoolExecutor was not found
    at RenderExecutor.main(RenderExecutor.java:10)
~~~

This isolates the missing API. It does not prove that a thread pool is the
only way to implement the render loop.
