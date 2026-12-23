package com.unciv.utils

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertTrue
import org.junit.Test

class DispatcherTest {
    @Test
    fun jvmPoolsKeepTheirThreadModesAndRestartAfterShutdown() {
        try {
            val daemon = runBlocking(Dispatcher.DAEMON) { Thread.currentThread() }
            val worker = runBlocking(Dispatcher.NON_DAEMON) { Thread.currentThread() }
            assertTrue(daemon.isDaemon)
            assertFalse(worker.isDaemon)
            assertTrue(daemon.name.startsWith("threadpool-daemon-"))
            assertTrue(worker.name.startsWith("threadpool-nondaemon-"))

            Dispatcher.stopThreadPools()
            val restarted = runBlocking(Dispatcher.NON_DAEMON) { Thread.currentThread() }
            assertNotSame(worker, restarted)
            assertFalse(restarted.isDaemon)
        } finally {
            Dispatcher.stopThreadPools()
        }
    }
}
