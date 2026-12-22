import java.security.SecureRandom;

public class Case31 {
    public static void main(String[] args) throws Exception {
        SecureRandom random = new SecureRandom();
        byte[] bytes = new byte[65537];
        boolean changedTail = false;
        for (int i = 0; i < 8; i++) {
            random.nextBytes(bytes);
            if (bytes[65536] != 0) {
                changedTail = true;
            }
        }
        if (!changedTail) {
            throw new AssertionError("Last byte stayed zero across eight fills");
        }
        System.out.println("PASS:Case31");
    }
}
