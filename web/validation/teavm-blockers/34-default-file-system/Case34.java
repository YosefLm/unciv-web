import java.nio.file.FileSystem;
import java.nio.file.FileSystems;

public class Case34 {
    public static void main(String[] args) throws Exception {
        FileSystem fs = FileSystems.getDefault();
        if (!fs.isOpen() || fs.getPath("saves").getFileSystem() != fs) {
            throw new AssertionError("Default filesystem ownership");
        }
        System.out.println("PASS:Case34");
    }
}
