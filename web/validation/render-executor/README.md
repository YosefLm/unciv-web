# Can TeaVM serialize browser callbacks on one suspendable Java worker?

We use a single-worker ThreadPoolExecutor in the Unciv web backend. A frame
can suspend while waiting for font initialization. If a second callback arrives
during that wait, we need it to run after the first callback finishes, on the
same Java worker. Running the frame directly from requestAnimationFrame
previously left the game on a black screen.

Is there a supported way to get this behavior on the JavaScript target with
stock TeaVM? We can consider a backend change if a full thread pool is unnecessary.

## Minimal Java regression test

[RenderExecutor.java](RenderExecutor.java) depends only on the JDK.
It queues two tasks, suspends the first with Thread.sleep, then checks ordering
and worker identity. It fails if the second runs early, on the wrong thread,
or fails to complete within three seconds. The sleep models the suspension
point, not font loading itself.

The corresponding production calls are in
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
