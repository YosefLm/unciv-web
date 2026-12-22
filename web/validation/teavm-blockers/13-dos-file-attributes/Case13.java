import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.DosFileAttributes;

public class Case13 {
    public static void main(String[] args) throws Exception {
        DosFileAttributes attributes = Files.readAttributes(Path.of("."), DosFileAttributes.class);
        System.out.println("readOnly=" + attributes.isReadOnly());
        System.out.println("PASS:Case13");
    }
}
