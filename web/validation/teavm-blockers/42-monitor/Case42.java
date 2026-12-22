public class Case42 {
    private static final Object monitor = new Object();
    private static volatile boolean ready;
    private static volatile boolean resumed;

    public static void main(String[] args) throws InterruptedException {
        Thread waiter = new Thread(() -> {
            synchronized (monitor) {
                ready = true;
                try {
                    monitor.wait(2000);
                } catch (InterruptedException e) {
                    resumed = Thread.holdsLock(monitor) && !Thread.currentThread().isInterrupted();
                }
            }
        });
        waiter.start();
        long start = System.nanoTime();
        while (!ready && System.nanoTime() - start < 1_000_000_000L) Thread.sleep(1);
        synchronized (monitor) {
            if (!ready) throw new AssertionError("waiter did not start");
            waiter.interrupt();
        }
        waiter.join(3000);
        if (!resumed || waiter.isAlive()) throw new AssertionError("interrupted wait");
        System.out.println("PASS:Case42");
    }
}
