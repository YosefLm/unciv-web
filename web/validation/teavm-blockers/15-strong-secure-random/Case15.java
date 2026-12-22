public class Case15 {
    public static void main(String[] args) throws Exception {
        java.security.SecureRandom random = java.security.SecureRandom.getInstanceStrong();
        byte[] bytes = new byte[16];
        random.nextBytes(bytes);
        System.out.println("PASS:Case15");
    }
}
