import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

public final class Case20 {
    public static void main(String[] args) throws Exception {
        LinkedBlockingQueue<Integer> queue = new LinkedBlockingQueue<>(2);
        if (!queue.offer(1) || !queue.offer(2) || queue.offer(3)) {
            throw new AssertionError("Queue capacity was not enforced");
        }
        if (queue.poll() != 1 || queue.poll() != 2 || queue.poll(1, TimeUnit.MILLISECONDS) != null) {
            throw new AssertionError("Expected FIFO removal followed by an empty timed poll");
        }
        System.out.println("PASS:Case20");
    }
}
