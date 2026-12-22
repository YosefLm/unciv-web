import java.net.ConnectException;
import java.net.SocketException;

public class Case29 {
    public static void main(String[] args) throws Exception {
        try {
            throw new ConnectException("refused");
        } catch (SocketException failure) {
            if (!"refused".equals(failure.getMessage())) {
                throw new AssertionError("Connection message lost");
            }
        }
        System.out.println("PASS:Case29");
    }
}
