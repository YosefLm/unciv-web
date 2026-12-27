// Original: settings.gradle.kts
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import org.jetbrains.kotlin.cli.jvm.compiler.*;
import org.jetbrains.kotlin.config.CompilerConfiguration;
import org.jetbrains.kotlin.com.intellij.openapi.util.Disposer;
import org.jetbrains.kotlin.lexer.KtTokens;
import org.jetbrains.kotlin.psi.*;

/** Structural facts only. Overload resolution and implicit receiver types need a compiler session. */
class Index {
    // Keep the path as column zero for the model runner. Do not let operators
    // or backtick names containing delimiters produce extra entries.
    static String field(Set<String> values) {
        var escaped = new StringJoiner("|");
        for (String value : values) {
            escaped.add(value.replace("%", "%25").replace("|", "%7C")
                .replace("\t", "%09").replace("\r", "%0D").replace("\n", "%0A"));
        }
        return escaped.toString();
    }

    static String dotted(KtExpression expression) {
        if (expression instanceof KtNameReferenceExpression name) return name.getReferencedName();
        if (expression instanceof KtCallExpression call) return dotted(call.getCalleeExpression());
        if (expression instanceof KtQualifiedExpression q) {
            String receiver = dotted(q.getReceiverExpression());
            String selector = dotted(q.getSelectorExpression());
            if (receiver != null && selector != null) return receiver + "." + selector;
        }
        return null;
    }

    static String typeName(KtUserType type) {
        var parts = new ArrayDeque<String>();
        for (; type != null; type = type.getQualifier()) {
            if (type.getReferencedName() == null) return "";
            parts.addFirst(type.getReferencedName());
        }
        return String.join(".", parts);
    }

    static void index(KtPsiFactory factory, Path root, Path path, PrintWriter out) throws IOException {
        String body = Files.readString(path);
        if (body.startsWith("\uFEFF")) body = body.substring(1);
        var src = factory.createFile(path.getFileName().toString(), body.replace("\r\n", "\n"));
        var declarations = new TreeSet<String>();
        var extensions = new TreeSet<String>();
        var imports = new TreeSet<String>();
        var names = new TreeSet<String>();
        var qualified = new TreeSet<String>();
        var selectors = new TreeSet<String>();
        var types = new TreeSet<String>();
        var localTypes = new TreeSet<String>();
        for (var entry : src.getImportDirectives()) {
            var item = entry.getImportPath();
            if (item == null) continue;
            String alias = entry.getAliasName();
            imports.add(item.getPathStr() + (alias == null ? "" : " as " + alias));
        }
        for (var d : src.getDeclarations()) {
            if (!(d instanceof KtNamedDeclaration n) || n.getName() == null
                    || d.hasModifier(KtTokens.PRIVATE_KEYWORD)) continue;
            declarations.add(n.getName());
            if (d instanceof KtCallableDeclaration c && c.getReceiverTypeReference() != null)
                extensions.add(n.getName());
        }
        src.accept(new KtTreeVisitorVoid() {
            @Override public void visitImportDirective(KtImportDirective d) {}
            @Override public void visitPackageDirective(KtPackageDirective d) {}

            @Override public void visitNamedDeclaration(KtNamedDeclaration d) {
                if ((d instanceof KtClassOrObject || d instanceof KtTypeAlias || d instanceof KtTypeParameter)
                        && d.getName() != null) localTypes.add(d.getName());
                super.visitNamedDeclaration(d);
            }

            @Override public void visitUserType(KtUserType type) {
                if (!(type.getParent() instanceof KtUserType)) {
                    String name = typeName(type);
                    if (!name.isEmpty()) {
                        String head = name.split("\\.", 2)[0];
                        names.add(head);
                        types.add(name);
                        if (!head.equals(name)) qualified.add(name);
                    }
                }
                super.visitUserType(type);
            }

            @Override public void visitSimpleNameExpression(KtSimpleNameExpression e) {
                if (!(e instanceof KtNameReferenceExpression) || e.getParent() instanceof KtUserType) return;
                KtExpression ref = e;
                if (e.getParent() instanceof KtCallExpression call && call.getCalleeExpression() == e)
                    ref = call;
                if (ref.getParent() instanceof KtQualifiedExpression q && q.getSelectorExpression() == ref) {
                    selectors.add(e.getReferencedName());
                    String full = dotted(q);
                    if (full != null) qualified.add(full);
                } else if (ref.getParent() instanceof KtCallableReferenceExpression c
                        && c.getCallableReference() == e && c.getReceiverExpression() != null) {
                    selectors.add(e.getReferencedName());
                } else {
                    names.add(e.getReferencedName());
                }
                super.visitSimpleNameExpression(e);
            }
        });
        out.println(String.join("\t", root.relativize(path).toString().replace('\\', '/'),
            src.getPackageFqName().asString(), field(declarations), field(imports), field(names),
            field(qualified), field(selectors), field(extensions), field(types), field(localTypes)));
    }

    public static void main(String[] args) throws Exception {
        var disposable = Disposer.newDisposable();
        try (var out = new PrintWriter(System.out, false, StandardCharsets.UTF_8)) {
            var config = new CompilerConfiguration();
            org.jetbrains.kotlin.cli.FrontendConfigurationKeysKt.setExtensionsStorage(config,
                new org.jetbrains.kotlin.compiler.plugin.CompilerPluginRegistrar.ExtensionStorage());
            var env = KotlinCoreEnvironment.createForProduction(disposable,
                config, EnvironmentConfigFiles.JVM_CONFIG_FILES);
            var factory = new KtPsiFactory(env.getProject(), false);
            Path root = Path.of(args[0]);
            // A manifest keeps stale files in the build cache out of a pinned scan.
            if (args.length > 1 && args[1].equals("--stdin")) {
                var reader = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
                for (String name; (name = reader.readLine()) != null;)
                    index(factory, root, root.resolve(name), out);
            } else {
                try (var files = Files.walk(root)) {
                    for (var path : files.filter(p -> p.toString().endsWith(".kt")).sorted().toList())
                        index(factory, root, path, out);
                }
            }
            if (out.checkError()) throw new IOException("Failed to write Kotlin index");
        } finally { Disposer.dispose(disposable); }
    }
}
