import java.util.concurrent.CancellationException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;

public final class Case18 {
    public static void main(String[] args) throws Exception {
        boolean[] ran = { false };
        FutureTask<Integer> task = new FutureTask<>(() -> {
            ran[0] = true;
            return 1;
        });
        if (!task.cancel(false)) {
            throw new AssertionError("Cancellation before run must succeed");
        }
        task.run();
        if (ran[0] || !task.isCancelled() || !task.isDone()) {
            throw new AssertionError("A cancelled task must stay cancelled");
        }
        try {
            task.get(1, TimeUnit.SECONDS);
            throw new AssertionError("Expected CancellationException");
        } catch (CancellationException expected) {
            // A cancelled future has no result.
        }
        System.out.println("PASS:Case18");
    }
}
