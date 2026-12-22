import java.util.concurrent.atomic.AtomicReferenceArray;

public final class Case24 {
    public static void main(String[] args) throws Exception {
        AtomicReferenceArray<Object> slots = new AtomicReferenceArray<>(2);
        Object value = new Object();
        if (!slots.compareAndSet(0, null, value) || slots.compareAndSet(0, null, new Object())) {
            throw new AssertionError("Only the first claim of an empty slot can succeed");
        }
        if (slots.getAndSet(0, null) != value || slots.get(0) != null || slots.get(1) != null) {
            throw new AssertionError("Removing an entry must leave the other slot untouched");
        }
        System.out.println("PASS:Case24");
    }
}
