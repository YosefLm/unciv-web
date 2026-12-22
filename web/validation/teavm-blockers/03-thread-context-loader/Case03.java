public class Case03 {
    public static void main(String[] args) throws Exception {
        Thread thread = Thread.currentThread();
        ClassLoader previous = thread.getContextClassLoader();
        ClassLoader loader = new ClassLoader(previous) {};
        try {
            thread.setContextClassLoader(loader);
            if (thread.getContextClassLoader() != loader) throw new AssertionError("Loader not set");
        } finally { thread.setContextClassLoader(previous); }
        System.out.println("PASS:Case03");
    }
}
