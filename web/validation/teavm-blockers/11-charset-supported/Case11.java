public class Case11 {
    public static void main(String[] args) throws Exception {
        if (!java.nio.charset.Charset.isSupported("UTF-8") || java.nio.charset.Charset.isSupported("x-unciv-unknown")) throw new AssertionError("Incorrect charset support");
        System.out.println("PASS:Case11");
    }
}
