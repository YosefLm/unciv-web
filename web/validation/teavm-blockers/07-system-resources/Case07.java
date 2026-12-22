public class Case07 {
    public static void main(String[] args) throws Exception {
        java.util.Enumeration<java.net.URL> urls = ClassLoader.getSystemResources("META-INF/services/unciv.missing.Sample");
        if (urls.hasMoreElements()) throw new AssertionError("Unexpected service");
        System.out.println("PASS:Case07");
    }
}
