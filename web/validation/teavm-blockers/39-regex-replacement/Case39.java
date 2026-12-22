import java.util.regex.Pattern;

public class Case39 {
    public static void main(String[] args) throws Exception {
        Pattern boundary = Pattern.compile("([A-Z])([A-Z])([a-z])|([a-z])([A-Z])");
        String label = boundary.matcher("UIcontextMenu").replaceAll("$1$4 $2$3$5");
        if (!"U Icontext Menu".equals(label)) {
            throw new AssertionError(label);
        }
        System.out.println("PASS:Case39");
    }
}
