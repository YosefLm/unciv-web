import java.io.File;
import java.nio.file.Path;

public class Case33 {
    public static void main(String[] args) throws Exception {
        File file = new File("saves", "turn");
        Path path = file.toPath();
        if (path.isAbsolute() || !file.getPath().equals(path.toString())) {
            throw new AssertionError("Relative file path changed");
        }
        System.out.println("PASS:Case33");
    }
}
