import java.nio.file.Path;

public class Case35 {
    public static void main(String[] args) throws Exception {
        Path path = Path.of("saves", "old", "..", "turn").normalize();
        if (!path.equals(Path.of("saves", "turn"))) {
            throw new AssertionError("Parent segment was not normalized");
        }
        System.out.println("PASS:Case35");
    }
}
