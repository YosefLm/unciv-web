package com.unciv.app.web

import kotlinx.coroutines.CoroutineDispatcher
import org.teavm.jso.browser.Window
import kotlin.coroutines.CoroutineContext

/** Browser timers enqueue callbacks in submission order, independently of rendering.
 * Each dispatch yields to the browser, including continuations posted by a running task.
 */
internal object WebEventLoop : CoroutineDispatcher() {
    override fun dispatch(context: CoroutineContext, block: Runnable) {
        Window.setTimeout({ block.run() }, 0)
    }
}
