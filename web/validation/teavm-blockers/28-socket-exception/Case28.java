import java.io.IOException;
import java.net.SocketException;

public class Case28 {
    public static void main(String[] args) throws Exception {
        IOException failure = new SocketException("closed");
        if (!"closed".equals(failure.getMessage()) || new SocketException().getMessage() != null) {
            throw new AssertionError("SocketException message");
        }
        System.out.println("PASS:Case28");
    }
}
