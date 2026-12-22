import java.util.concurrent.locks.LockSupport;

public class Case43 {
    private static final Thread[] resumed = new Thread[2];

    private static Thread park(int slot) throws InterruptedException {
        Object blocker = new Object();
        Thread t = new Thread(() -> {
            LockSupport.park(blocker);
            resumed[slot] = Thread.currentThread();
        });
        t.setDaemon(true);
        t.start();
        long start = System.nanoTime();
        while (LockSupport.getBlocker(t) != blocker) {
            if (System.nanoTime() - start > 1_000_000_000L) throw new AssertionError("not parked");
            Thread.sleep(1);
        }
        return t;
    }

    public static void main(String[] args) throws InterruptedException {
        Thread first = park(0);
        Thread second = park(1);
        LockSupport.unpark(second);
        second.join(1000);
        if (resumed[1] != second || LockSupport.getBlocker(first) == null)
            throw new AssertionError("wrong second worker");
        LockSupport.unpark(first);
        first.join(1000);
        if (resumed[0] != first) throw new AssertionError("wrong first worker");
        System.out.println("PASS:Case43");
    }
}
