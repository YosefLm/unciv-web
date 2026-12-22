public class Case13b {
    public static void main(String[] args) throws Exception {
        java.nio.file.Path file = java.nio.file.Files.createTempFile("unciv-dos", ".tmp");
        try {
            java.nio.file.attribute.DosFileAttributeView view = java.nio.file.Files.getFileAttributeView(file, java.nio.file.attribute.DosFileAttributeView.class);
            if (view == null) throw new AssertionError("DOS view unavailable");
            view.setReadOnly(true);
            java.nio.file.attribute.DosFileAttributes attrs = java.nio.file.Files.readAttributes(file, java.nio.file.attribute.DosFileAttributes.class);
            if (!attrs.isReadOnly()) throw new AssertionError("Read-only attribute missing");
        } finally {
            java.nio.file.Files.getFileAttributeView(file, java.nio.file.attribute.DosFileAttributeView.class).setReadOnly(false);
            java.nio.file.Files.deleteIfExists(file);
        }
        System.out.println("PASS:Case13b");
    }
}
