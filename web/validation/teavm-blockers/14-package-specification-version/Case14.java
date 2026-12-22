public class Case14 {
    public static void main(String[] args) {
        Package pkg = String.class.getPackage();
        if (pkg == null || pkg.getSpecificationVersion() != null) throw new AssertionError("Unexpected version");
        System.out.println("PASS:Case14");
    }
}
