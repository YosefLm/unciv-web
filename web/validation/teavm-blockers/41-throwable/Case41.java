public class Case41 {
    private static void fail() { throw new IllegalStateException("test"); }
    public static void main(String[] args) {
        try {
            fail();
        } catch (IllegalStateException e) {
            if (e.getStackTrace().length == 0) throw new AssertionError("empty stack");
            System.out.println("PASS:Case41");
        }
    }
}
