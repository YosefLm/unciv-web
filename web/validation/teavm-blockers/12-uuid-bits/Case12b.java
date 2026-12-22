public class Case12b {
    public static void main(String[] args) throws Exception {
        java.util.UUID id = new java.util.UUID(123L, 456L);
        if (id.getMostSignificantBits() != 123L || id.getLeastSignificantBits() != 456L) throw new AssertionError("UUID bits changed");
        System.out.println("PASS:Case12b");
    }
}
