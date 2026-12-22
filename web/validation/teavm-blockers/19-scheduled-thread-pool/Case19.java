import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

public final class Case19 {
    public static void main(String[] args) throws Exception {
        ScheduledThreadPoolExecutor pool = new ScheduledThreadPoolExecutor(1);
        try {
            ScheduledFuture<Integer> result = pool.schedule(() -> 7, 1, TimeUnit.MILLISECONDS);
            if (result.get(2, TimeUnit.SECONDS) != 7 || !result.isDone()) {
                throw new AssertionError("Scheduled callable did not complete with its value");
            }
        } finally {
            pool.shutdownNow();
        }
        System.out.println("PASS:Case19");
    }
}
