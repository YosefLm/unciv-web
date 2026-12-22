import java.util.concurrent.TimeUnit;

public final class Case25 {
    public static void main(String[] args) throws Exception {
        if (TimeUnit.SECONDS.toNanos(Long.MAX_VALUE) != Long.MAX_VALUE
                || TimeUnit.SECONDS.toNanos(Long.MIN_VALUE) != Long.MIN_VALUE) {
            throw new AssertionError("Overflow must saturate in both directions");
        }
        if (TimeUnit.NANOSECONDS.toSeconds(Long.MAX_VALUE) != 9223372036L
                || TimeUnit.MILLISECONDS.toSeconds(-1999) != -1) {
            throw new AssertionError("Conversion to coarser units must truncate toward zero");
        }
        System.out.println("PASS:Case25");
    }
}
