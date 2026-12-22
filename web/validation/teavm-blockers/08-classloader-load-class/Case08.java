public class Case08 {
    public static void main(String[] args) throws Exception {
        ClassLoader loader = ClassLoader.getSystemClassLoader();
        if (loader.loadClass("java.lang.String") != String.class) throw new AssertionError("Wrong class");
        try { loader.loadClass("missing.example.NoSuchClass"); throw new AssertionError("Missing class resolved"); }
        catch (ClassNotFoundException expected) {}
        System.out.println("PASS:Case08");
    }
}
