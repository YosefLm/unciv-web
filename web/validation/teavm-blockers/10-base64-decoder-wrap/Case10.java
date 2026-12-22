public class Case10 {
    public static void main(String[] args) throws Exception {
        java.io.InputStream raw = new java.io.ByteArrayInputStream("AQIDBA==".getBytes("US-ASCII"));
        try (java.io.InputStream decoded = java.util.Base64.getDecoder().wrap(raw)) {
            if (!java.util.Arrays.equals(decoded.readAllBytes(), new byte[]{1, 2, 3, 4})) throw new AssertionError("Incorrect decoding");
        }
        System.out.println("PASS:Case10");
    }
}
