public class Case09 {
    public static void main(String[] args) throws Exception {
        java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
        try (java.io.OutputStream encoded = java.util.Base64.getEncoder().wrap(bytes)) {
            encoded.write(new byte[]{1, 2, 3, 4});
        }
        if (!bytes.toString("US-ASCII").equals("AQIDBA==")) throw new AssertionError("Incorrect encoding");
        System.out.println("PASS:Case09");
    }
}
