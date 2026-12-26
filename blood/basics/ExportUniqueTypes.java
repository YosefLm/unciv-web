// Original: core/src/com/unciv/models/ruleset/unique/UniqueType.kt
// Original: core/src/com/unciv/models/ruleset/unique/UniqueTarget.kt
// Original: core/src/com/unciv/models/ruleset/unique/UniqueParameterType.kt
// Run with the pinned fork's core JAR, kotlin-stdlib and gdx on the classpath.
// java -cp <classpath> ExportUniqueTypes.java unique-types.tsv
// Export declaration data only. Blood computes the placeholder keys.
import com.unciv.models.ruleset.unique.UniqueType;
import com.unciv.models.ruleset.unique.UniqueParameterType;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Collectors;

class ExportUniqueTypes {
    public static void main(String[] args) throws Exception {
        try (var out = Files.newBufferedWriter(Path.of(args[0]))) {
            out.write("# Original: core/src/com/unciv/models/ruleset/unique/UniqueType.kt\n");
            out.write("# Original: core/src/com/unciv/models/ruleset/unique/UniqueTarget.kt\n");
            out.write("# Original: core/src/com/unciv/models/ruleset/unique/UniqueParameterType.kt\n");
            for (var param : UniqueParameterType.values()) {
                out.write("param\t" + param.getParameterName() + "\n");
            }
            for (var kind : UniqueType.values()) {
                var targets = kind.getTargetTypes().stream().map(Enum::name).sorted().collect(Collectors.joining(","));
                if (kind.getText().contains("\n") || kind.getText().contains("\t"))
                    throw new IllegalArgumentException(kind.name());
                var deprecated = kind.getDeprecationAnnotation();
                var record = (deprecated == null ? "type" : "deprecated") + "\t" + kind.name() + "\t" + kind.getText() + "\t" + targets;
                if (deprecated != null) record += "\t" + deprecated.replaceWith().expression();
                out.write(record + "\n");
            }
        }
    }
}
