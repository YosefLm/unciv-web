import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

public class Case38 {
    public static void main(String[] args) throws Exception {
        DecimalFormat format = new DecimalFormat("#,##0.###", DecimalFormatSymbols.getInstance(Locale.US));
        if (!"".equals(format.getNegativeSuffix()) || !"".equals(format.getPositiveSuffix())
                || !"-1,234.5".equals(format.format(-1234.5))) {
            throw new AssertionError("Unexpected decimal affix or output");
        }
        System.out.println("PASS:Case38");
    }
}
