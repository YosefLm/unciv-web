import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public final class Case16 {
    public static void main(String[] args) throws Exception {
        Thread[] worker = new Thread[1];
        ExecutorService pool = Executors.newCachedThreadPool(task -> new Thread(task, "custom-worker"));
        try {
            pool.execute(() -> worker[0] = Thread.currentThread());
        } finally {
            pool.shutdown();
        }
        if (!pool.awaitTermination(2, TimeUnit.SECONDS) || worker[0] == null
                || worker[0] == Thread.currentThread() || !"custom-worker".equals(worker[0].getName())) {
            throw new AssertionError("Expected work to finish on a thread from the supplied factory");
        }
        System.out.println("PASS:Case16");
    }
}
