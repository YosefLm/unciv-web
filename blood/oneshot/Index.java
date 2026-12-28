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

    // Original: core/src/com/unciv/logic/map/HexMath.kt
    // Closed subset: Int fields or explicit Int extension arguments, with JVM Int wrap.
    static String lowerInt(KtExpression expr, String receiver, String argument) {
        if (expr instanceof KtConstantExpression n && n.getText().matches("0|[1-9][0-9]{0,8}")) return n.getText();
        if (argument != null) {
            if (expr instanceof KtThisExpression self && "this".equals(self.getText())) return "value";
            if (expr instanceof KtNameReferenceExpression ref && argument.equals(ref.getReferencedName())) return "hash";
        }
        if (receiver != null && expr instanceof KtDotQualifiedExpression field &&
            field.getReceiverExpression() instanceof KtNameReferenceExpression ref &&
            ref.getReferencedName().equals(receiver) &&
            field.getSelectorExpression() instanceof KtNameReferenceExpression id &&
            Set.of("x","y").contains(id.getReferencedName())) return "p." + id.getReferencedName();
        if (expr instanceof KtBinaryExpression op &&
            Set.of(KtTokens.PLUS,KtTokens.MINUS,KtTokens.MUL).contains(op.getOperationToken()))
            return "(" + lowerInt(op.getLeft(), receiver, argument) + " " + op.getOperationReference().getText()
                + " " + lowerInt(op.getRight(), receiver, argument) + ")";
        // Literal positive divisors only. Avoid division by zero and MIN_VALUE / -1.
        if (expr instanceof KtBinaryExpression div && div.getOperationToken() == KtTokens.DIV &&
            div.getRight() instanceof KtConstantExpression literal && literal.getText().matches("[1-9][0-9]{0,8}"))
            return "(" + lowerInt(div.getLeft(), receiver, argument) + " / " + literal.getText() + ")";
        if (expr instanceof KtParenthesizedExpression paren) return lowerInt(paren.getExpression(), receiver, argument);
        throw new IllegalArgumentException("Unsupported Kotlin integer expression: " + expr);
    }

    // Original: core/src/com/unciv/utils/Randomness.kt
    static void generateHash(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/utils/Randomness.kt";
        var src = factory.createFile("Randomness.kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        var matches = src.getDeclarations().stream().filter(d -> "withHash".equals(d.getName())).toList();
        if (matches.size()!=1 || !(matches.get(0) instanceof KtNamedFunction fn) ||
            fn.getReceiverTypeReference()==null || !"Int".equals(fn.getReceiverTypeReference().getText()) ||
            fn.hasBlockBody() || fn.getValueParameters().size()!=1 || !fn.getTypeParameters().isEmpty() ||
            (fn.getTypeReference()!=null && !"Int".equals(fn.getTypeReference().getText())))
            throw new IllegalArgumentException("Expected Int.withHash(Int)");
        var p = fn.getValueParameters().get(0);
        if (p.isVarArg() || p.hasDefaultValue() || !"Int".equals(p.getTypeReference().getText()))
            throw new IllegalArgumentException("Unsupported hash argument");
        String body = lowerInt(fn.getBodyExpression(), null, p.getName());
        out.println("// Original: " + file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace identifiers\n\n@overflow(wrap)");
        out.println("pub fn with_hash(value: i32, hash: i32) -> i32 { " + body + " }");
        out.println("@export(\"identifiers_with_hash\")");
        out.println("pub fn combine(value: i32, hash: i32) -> i32 { with_hash(value, hash) }");
    }

    static void generateHex(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/logic/map/HexMath.kt";
        var src = factory.createFile("HexMath.kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        var coord = (KtClass)src.getDeclarations().stream().filter(d -> "HexCoord".equals(d.getName())).findFirst().orElseThrow();
        if (!coord.isData()) throw new IllegalArgumentException("Expected data class");
        for (String name : List.of("x","y")) {
            var field = coord.getPrimaryConstructorParameters().stream().filter(p -> name.equals(p.getName())).findFirst().orElseThrow();
            if (!field.hasValOrVar() || field.isMutable() || !"Int".equals(field.getTypeReference().getText()))
                throw new IllegalArgumentException("Expected immutable Int " + name);
        }
        var obj = (KtObjectDeclaration)src.getDeclarations().stream().filter(d -> "HexMath".equals(d.getName())).findFirst().orElseThrow();
        out.println("// Original: " + file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace hex");
        for (String name : List.of("latitude","longitude","row","column")) {
            String method = "get" + Character.toUpperCase(name.charAt(0)) + name.substring(1);
            var matches = obj.getDeclarations().stream().filter(d -> method.equals(d.getName())).toList();
            if (matches.size()!=1 || !(matches.get(0) instanceof KtNamedFunction fn) || fn.hasBlockBody() ||
                fn.getReceiverTypeReference()!=null || fn.getValueParameters().size()!=1)
                throw new IllegalArgumentException("Unexpected function " + method);
            if (fn.getTypeReference()!=null && !"Int".equals(fn.getTypeReference().getText()))
                throw new IllegalArgumentException("Expected Int result for " + method);
            var p = fn.getValueParameters().get(0);
            if (!"HexCoord".equals(p.getTypeReference().getText())) throw new IllegalArgumentException("Expected HexCoord");
            String body = lowerInt(fn.getBodyExpression(), p.getName(), null);
            out.println("\n@overflow(wrap)\npub fn " + name + "(p: HexCoord) -> i32 { " + body + " }");
            out.println("@export(\"hex_" + name + "\")");
            out.println("pub fn hex_" + name + "(x: i32, y: i32) -> i32 { " + name + "(coord(x, y)) }");
        }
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
            if (args.length > 1 && args[1].equals("--generate-hash")) {
                generateHash(factory, root, out);
            } else if (args.length > 1 && args[1].equals("--generate-hex")) {
                generateHex(factory, root, out);
            } else if (args.length > 1 && args[1].equals("--stdin")) {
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
