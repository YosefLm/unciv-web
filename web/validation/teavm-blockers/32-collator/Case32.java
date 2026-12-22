import java.text.Collator;
import java.util.Locale;

public class Case32 {
    public static void main(String[] args) throws Exception {
        Collator order = Collator.getInstance(Locale.GERMAN);
        if (order.compare("\u00e4", "z") >= 0 || order.compare("a", "a") != 0) {
            throw new AssertionError("German collation");
        }
        System.out.println("PASS:Case32");
    }
}
