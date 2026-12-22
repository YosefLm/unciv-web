public final class Case26 {
    public static void main(String[] args) throws Exception {
        Thread[] observed = new Thread[1];
        Thread worker = new Thread(() -> observed[0] = Thread.currentThread());
        if (worker.isAlive()) {
            throw new AssertionError("A new thread has not started");
        }
        worker.setDaemon(true);
        worker.start();
        worker.join(2000);
        if (worker.isAlive() || observed[0] != worker) {
            throw new AssertionError("Expected the worker to run and terminate before join returned");
        }
        System.out.println("PASS:Case26");
    }
}
