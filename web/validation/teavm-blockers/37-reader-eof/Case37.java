import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public class Case37 {
    public static void main(String[] args) throws Exception {
        ByteArrayInputStream stream = new ByteArrayInputStream(new byte[] {65, -61, -87}) {
            @Override
            public int available() {
                return 1;
            }
        };
        try (InputStreamReader reader = new InputStreamReader(stream, StandardCharsets.UTF_8)) {
            char[] text = new char[8];
            if (reader.read(text) != 2 || text[0] != 'A' || text[1] != '\u00e9'
                    || reader.read(text) != -1) {
                throw new AssertionError("UTF-8 decoding at EOF");
            }
        }
        System.out.println("PASS:Case37");
    }
}
