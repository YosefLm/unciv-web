import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

public final class Case17 {
    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newCachedThreadPool();
        Future<Integer> result;
        try {
            result = pool.submit(() -> 42);
        } finally {
            pool.shutdown();
        }
        if (!pool.isShutdown() || result.get(2, TimeUnit.SECONDS) != 42
                || !pool.awaitTermination(2, TimeUnit.SECONDS) || !pool.isTerminated()) {
            throw new AssertionError("Submitted work must survive orderly shutdown");
        }
        System.out.println("PASS:Case17");
    }
}
