import java.io.BufferedReader;
import java.io.IOException;
import java.io.StringReader;

public class Case44 {
    public static void main(String[] args) throws IOException {
        BufferedReader reader = new BufferedReader(new StringReader("line"));
        reader.close();
        reader.close();
        try {
            reader.read();
            throw new AssertionError("read after close");
        } catch (IOException expected) {
            System.out.println("PASS:Case44");
        }
    }
}
