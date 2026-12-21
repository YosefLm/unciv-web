import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

public final class RenderExecutor {
    private static volatile Thread worker;
    private static volatile int phase;

    public static void main(String[] args) throws InterruptedException {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(1, 1, 0, TimeUnit.MILLISECONDS,
                new LinkedBlockingQueue<>(), task -> {
                    Thread t = new Thread(task, "render");
                    t.setDaemon(true);
                    return t;
                });
        try {
            pool.execute(() -> {
                worker = Thread.currentThread();
                phase = 1;
                try {
                    Thread.sleep(10);
                } catch (InterruptedException e) {
                    throw new AssertionError(e);
                }
                if (worker != Thread.currentThread() || phase != 1) throw new AssertionError("resume");
                phase = 2;
            });
            pool.execute(() -> {
                if (phase != 2 || worker != Thread.currentThread()) throw new AssertionError("order or identity");
                phase = 3;
            });
            long start = System.nanoTime();
            while (phase != 3 && System.nanoTime() - start < 3_000_000_000L) Thread.sleep(5);
            if (phase != 3 || worker == Thread.currentThread()) throw new AssertionError("phase " + phase);
        } finally {
            pool.shutdown();
        }
        System.out.println("render-executor=ok");
    }
}
