public final class Case27 {
    public static void main(String[] args) throws Exception {
        Thread worker = new Thread(() -> { });
        worker.setDaemon(true);
        worker.start();
        worker.join(2000);
        if (worker.isAlive()) {
            throw new AssertionError("Worker did not terminate");
        }
        try {
            worker.start();
            throw new AssertionError("Restarting a terminated thread must fail");
        } catch (IllegalThreadStateException expected) {
            // A thread may only be started once.
        }
        System.out.println("PASS:Case27");
    }
}
