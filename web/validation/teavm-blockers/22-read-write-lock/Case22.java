import java.util.concurrent.locks.ReentrantReadWriteLock;

public final class Case22 {
    public static void main(String[] args) throws Exception {
        ReentrantReadWriteLock lock = new ReentrantReadWriteLock();
        if (!lock.writeLock().tryLock() || !lock.writeLock().tryLock() || lock.getWriteHoldCount() != 2) {
            throw new AssertionError("Write lock must support reentrancy");
        }
        if (!lock.readLock().tryLock()) {
            throw new AssertionError("Writer must be able to acquire a read lock");
        }
        lock.writeLock().unlock();
        lock.writeLock().unlock();
        if (lock.getReadHoldCount() != 1 || lock.writeLock().tryLock()) {
            throw new AssertionError("A read lock cannot be upgraded to a write lock");
        }
        lock.readLock().unlock();
        System.out.println("PASS:Case22");
    }
}
