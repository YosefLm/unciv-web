public class Case05 {
    public static void main(String[] args) throws Exception {
        java.util.Locale locale = java.util.Locale.forLanguageTag("pt-BR");
        if (!locale.getLanguage().equals("pt") || !locale.getCountry().equals("BR")) throw new AssertionError("Incorrect locale");
        System.out.println("PASS:Case05");
    }
}
