import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantReadWriteLock;

public final class Case23 {
    public static void main(String[] args) throws Exception {
        ReentrantReadWriteLock lock = new ReentrantReadWriteLock();
        Condition condition = lock.writeLock().newCondition();
        try {
            condition.signal();
            throw new AssertionError("Signal requires write ownership");
        } catch (IllegalMonitorStateException expected) {
            // No write lock is held yet.
        }
        lock.writeLock().lock();
        try {
            if (condition.await(1, TimeUnit.MILLISECONDS) || !lock.isWriteLockedByCurrentThread()) {
                throw new AssertionError("Timed wait must reacquire the write lock");
            }
        } finally {
            lock.writeLock().unlock();
        }
        System.out.println("PASS:Case23");
    }
}
