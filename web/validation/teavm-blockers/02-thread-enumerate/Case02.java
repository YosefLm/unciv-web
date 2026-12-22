public class Case02 {
    public static void main(String[] args) throws Exception {
        Thread[] threads = new Thread[Thread.activeCount() + 32];
        int count = Thread.enumerate(threads);
        boolean found = false;
        for (int i = 0; i < count; i++) if (threads[i] == Thread.currentThread()) found = true;
        if (count < 1 || !found) throw new AssertionError("Current thread missing");
        System.out.println("PASS:Case02");
    }
}
