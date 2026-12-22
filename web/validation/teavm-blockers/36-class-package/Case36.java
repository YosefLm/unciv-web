import java.util.ArrayList;

public class Case36 {
    public static void main(String[] args) throws Exception {
        Package pkg = ArrayList.class.getPackage();
        if (pkg == null || !"java.util".equals(pkg.getName())
                || int.class.getPackage() != null || String[].class.getPackage() != null) {
            throw new AssertionError("Unexpected package metadata");
        }
        System.out.println("PASS:Case36");
    }
}
