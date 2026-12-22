import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;

public final class Case21 {
    public static void main(String[] args) throws Exception {
        Object blocker = new Object();
        Thread[] resumed = new Thread[1];
        Thread worker = new Thread(() -> {
            LockSupport.parkNanos(blocker, TimeUnit.SECONDS.toNanos(5));
            resumed[0] = Thread.currentThread();
        });
        worker.setDaemon(true);
        worker.start();
        long start = System.nanoTime();
        while (LockSupport.getBlocker(worker) != blocker) {
            if (System.nanoTime() - start >= TimeUnit.SECONDS.toNanos(1)) {
                throw new AssertionError("Worker never published its blocker");
            }
            Thread.sleep(1);
        }
        LockSupport.unpark(worker);
        worker.join(1000);
        if (worker.isAlive() || resumed[0] != worker || LockSupport.getBlocker(worker) != null) {
            throw new AssertionError("Unpark must resume the same worker and clear its blocker");
        }
        System.out.println("PASS:Case21");
    }
}
