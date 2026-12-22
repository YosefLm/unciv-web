public class Case04 {
    public static void main(String[] args) throws Exception {
        Thread worker = new Worker();
        ClassLoader loader = new ClassLoader() {};
        worker.setContextClassLoader(loader);
        if (worker.getContextClassLoader() != loader) throw new AssertionError("Worker loader not set");
        System.out.println("PASS:Case04");
    }
    static class Worker extends Thread {}
}
