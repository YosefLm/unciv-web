public class Case12 {
    public static void main(String[] args) throws Exception {
        java.util.UUID id = new java.util.UUID(123L, 456L);
        if (!"00000000-0000-007b-0000-0000000001c8".equals(id.toString())) throw new AssertionError("UUID bits changed");
        System.out.println("PASS:Case12");
    }
}
