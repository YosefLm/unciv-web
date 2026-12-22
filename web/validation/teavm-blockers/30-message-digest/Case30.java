import java.security.MessageDigest;
import java.util.Arrays;

public class Case30 {
    public static void main(String[] args) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-1").digest(new byte[] {97, 98, 99});
        byte[] expected = {-87, -103, 62, 54, 71, 6, -127, 106, -70, 62,
                37, 113, 120, 80, -62, 108, -100, -48, -40, -99};
        if (!Arrays.equals(expected, digest)) {
            throw new AssertionError("Unexpected SHA-1 digest for abc");
        }
        System.out.println("PASS:Case30");
    }
}
