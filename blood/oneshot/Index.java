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

    // Original: core/src/com/unciv/Constants.kt
    // Keep the literal spelling. The emitter owns target type and suffix conversion.
    static String literalKind(KtProperty p) {
        var expr = p.getInitializer();
        if (expr == null || p.isVar() || p.hasDelegate() || !p.getAccessors().isEmpty()
                || p.getReceiverTypeReference() != null) return "ConstantExpression";
        String text = expr.getText();
        String type = p.getTypeReference() == null ? "" : p.getTypeReference().getText();
        String inferred = "";
        if (expr instanceof KtStringTemplateExpression && text.matches("\"[ -~]*\"")
                && text.substring(1,text.length()-1).chars().noneMatch(c -> c=='$' || c=='\\' || c=='"'))
            inferred = "String";
        if (negativeLiteral(expr)) {
            if (signedDecimalInt(expr)) inferred = "Int";
            else if (text.matches("-(0|[1-9][0-9]*)(\\.[0-9]+)?[fF]")) {
                float value = Float.parseFloat(text);
                if (Float.isFinite(value) && value != 0f) inferred = "Float";
            }
        } else if (expr instanceof KtConstantExpression) {
            if (text.matches("true|false")) inferred = "Boolean";
            else if (text.matches("(0|[1-9][0-9]{0,18})L?")) {
                try {
                    long n = Long.parseLong(text.replace("L",""));
                    inferred = n > Integer.MAX_VALUE || text.endsWith("L") || type.equals("Long") ? "Long" : "Int";
                } catch (NumberFormatException ex) { return "ConstantExpression"; }
            } else if (text.matches("[0-9]+(\\.[0-9]+)?[fF]") && Float.isFinite(Float.parseFloat(text))) inferred = "Float";
            else if (text.matches("[0-9]+\\.[0-9]+") && Double.isFinite(Double.parseDouble(text))) inferred = "Double";
        }
        return !inferred.isEmpty() && (type.isEmpty() || type.equals(inferred)) ? inferred : "ConstantExpression";
    }

    static boolean safeName(String name) {
        return name != null && name.matches("[A-Za-z][A-Za-z0-9_]*");
    }

    static boolean negativeLiteral(KtExpression e) {
        return e instanceof KtPrefixExpression prefix && prefix.getOperationToken() == KtTokens.MINUS
            && prefix.getBaseExpression() instanceof KtConstantExpression;
    }

    static boolean signedDecimalInt(KtExpression e) {
        if (!(e instanceof KtConstantExpression) && !negativeLiteral(e)) return false;
        String text = e.getText();
        // Leave MIN_VALUE to a lowering that handles the larger unsigned magnitude.
        return text.matches("-?(0|[1-9][0-9]{0,9})") && Math.abs(Long.parseLong(text)) <= Integer.MAX_VALUE;
    }

    // Original: core/src/com/unciv/logic/map/mapgenerator/Perlin.kt
    static boolean arrayFactory(KtCallExpression call, String name) {
        return call.getCalleeExpression() instanceof KtNameReferenceExpression ref
            && name.equals(ref.getReferencedName()) && call.getTypeArgumentList() == null
            && call.getLambdaArguments().isEmpty() && !call.getValueArguments().isEmpty();
    }

    // A private val can still leak or mutate its contents. Only accept direct
    // scalar reads. Perlin also has a function with the same name as the matrix.
    static boolean readOnlyMatrix(KtProperty p) {
        var file = p.getContainingKtFile();
        for (var ref : org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildrenOfType(
                file, KtNameReferenceExpression.class)) {
            if (!ref.getReferencedName().equals(p.getName())) continue;
            if (ref.getParent() instanceof KtCallExpression call && call.getCalleeExpression() == ref
                    && p.getParent() instanceof KtClassBody body && body.getDeclarations().stream()
                        .anyMatch(d -> d instanceof KtNamedFunction && p.getName().equals(d.getName()))) continue;
            if (!(ref.getParent() instanceof KtArrayAccessExpression row) || row.getArrayExpression() != ref
                    || row.getIndexExpressions().size() != 1
                    || !(row.getParent() instanceof KtArrayAccessExpression cell) || cell.getArrayExpression() != row
                    || cell.getIndexExpressions().size() != 1) return false;
            KtExpression access = cell;
            while (access.getParent() instanceof KtParenthesizedExpression outer) access = outer;
            if (access.getParent() instanceof KtBinaryExpression op && op.getLeft() == access
                    && KtTokens.ALL_ASSIGNMENTS.contains(op.getOperationToken())) return false;
            if (access.getParent() instanceof KtUnaryExpression op
                    && (op.getOperationToken() == KtTokens.PLUSPLUS || op.getOperationToken() == KtTokens.MINUSMINUS))
                return false;
        }
        return true;
    }

    // Extract initializers only. The production binding must independently
    // confirm read-only use and absence of package-level factory shadowing.
    static String intArrayValues(KtProperty p, boolean matrix) {
        if (p.isVar() || p.hasDelegate() || !p.getAccessors().isEmpty() || p.getReceiverTypeReference() != null
                || !p.getAnnotationEntries().isEmpty() || (p.getModifierList() != null
                && !p.getModifierList().getText().equals("private"))
                || (p.getTypeReference() != null && !p.getTypeReference().getText().equals(matrix ? "Array<IntArray>" : "IntArray"))
                || !(p.getInitializer() instanceof KtCallExpression call)
                || !arrayFactory(call, matrix ? "arrayOf" : "intArrayOf")) return "";
        // Reject locally shadowed names, arbitrary receivers and inherited factories.
        var names = matrix ? Set.of("Array", "arrayOf", "IntArray", "intArrayOf") : Set.of("IntArray", "intArrayOf");
        var file = p.getContainingKtFile();
        for (var imp : file.getImportDirectives()) {
            var name = imp.getImportedName();
            if (imp.isAllUnder() || name == null || names.contains(name.asString())) return "";
        }
        for (var member : file.getDeclarations())
            if (member.getName() != null && names.contains(member.getName())) return "";
        if (p.getParent() instanceof KtClassBody body) {
            if (!(body.getParent() instanceof KtObjectDeclaration owner) || !(owner.getParent() instanceof KtFile)
                    || !owner.getSuperTypeListEntries().isEmpty()) return "";
            for (var member : owner.getDeclarations())
                if (member.getName() != null && names.contains(member.getName())) return "";
        } else if (!(p.getParent() instanceof KtFile)) return "";
        if (!matrix) return intRow(call);
        if (!p.hasModifier(KtTokens.PRIVATE_KEYWORD) || !readOnlyMatrix(p)) return "";
        var rows = new StringJoiner(";");
        int width = 0;
        for (var arg : call.getValueArguments()) {
            if (arg.isNamed() || arg.getSpreadElement() != null
                    || !(arg.getArgumentExpression() instanceof KtCallExpression row)
                    || !arrayFactory(row, "intArrayOf")) return "";
            int size = row.getValueArguments().size();
            if (width != 0 && width != size) return "";
            width = size;
            String values = intRow(row);
            if (values.isEmpty()) return "";
            rows.add(values);
        }
        return rows.toString();
    }

    static String intRow(KtCallExpression call) {
        var values = new StringJoiner(",");
        for (var arg : call.getValueArguments()) {
            var value = arg.getArgumentExpression();
            if (arg.isNamed() || arg.getSpreadElement() != null || !signedDecimalInt(value)) return "";
            values.add(value.getText());
        }
        return values.toString();
    }

    // Only expose closed enum tags. Constructor arguments, inheritance, methods,
    // companion objects and overridden entries require independent lowering.
    static String enumTags(KtClass k) {
        if (k.getPrimaryConstructor() != null || !k.getSuperTypeListEntries().isEmpty()
                || !k.getTypeParameters().isEmpty()) return "";
        var tags = new LinkedHashSet<String>();
        for (var member : k.getDeclarations()) {
            if (!(member instanceof KtEnumEntry e) || !safeName(e.getName())
                    || !e.getSuperTypeListEntries().isEmpty() || e.getBody() != null
                    || !e.getAnnotationEntries().isEmpty() || !tags.add(e.getName())) return "";
        }
        return String.join(",",tags);
    }

    static void converter(String path, List<KtDeclaration> declarations, PrintWriter out) {
        for (var d : declarations) {
            String name = d.getName();
            String kind = d.getClass().getSimpleName().replaceFirst("^Kt", "");
            String payload = "";
            if (d instanceof KtProperty p && p.hasModifier(KtTokens.CONST_KEYWORD)) {
                kind = literalKind(p);
                if (!kind.equals("ConstantExpression")) payload = p.getInitializer().getText();
            } else if (d instanceof KtProperty p) {
                boolean matrix = p.getInitializer() instanceof KtCallExpression call && arrayFactory(call, "arrayOf");
                payload = intArrayValues(p, matrix);
                if (!payload.isEmpty()) kind = matrix ? "IntMatrix" : "IntArray";
            } else if (d instanceof KtEnumEntry) {
                kind = "EnumEntry";
            } else if (d instanceof KtClass k && k.isEnum()) {
                payload = enumTags(k);
                kind = payload.isEmpty() ? "EnumBehavior" : "Enum";
            } else if (d instanceof KtClass k) {
                kind = k.isInterface() ? "Interface" : k.isData() ? "DataClass" : "Class";
            } else if (d instanceof KtNamedFunction f) {
                kind = !f.hasBody() ? "FunctionAbstract" : f.hasBlockBody() ? "FunctionBlock" : "FunctionExpression";
            }
            if (!safeName(name)) {
                if (name != null) kind = "UnsafeIdentifier";
                name = "";
                payload = "";
            }
            int line = 1 + d.getContainingFile().getViewProvider().getDocument().getLineNumber(d.getTextOffset());
            out.println(String.join("\t", path, Integer.toString(line), kind, name, payload));
            if (d instanceof KtClassOrObject k && !kind.equals("Enum"))
                converter(path, k.getDeclarations(), out);
        }
    }

    static void converter(KtPsiFactory factory, Path root, String name, PrintWriter out) throws IOException {
        Path path = root.resolve(name).normalize();
        if (!path.startsWith(root) || !name.endsWith(".kt") || name.contains("\t"))
            throw new IllegalArgumentException("Invalid Kotlin path");
        String body = Files.readString(path).replace("\r\n","\n");
        var src = factory.createFile(path.getFileName().toString(), body.startsWith("\uFEFF") ? body.substring(1) : body);
        if (org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class) != null)
            throw new IllegalArgumentException("Kotlin parse error in " + name);
        converter(root.relativize(path).toString().replace('\\','/'), src.getDeclarations(), out);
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
            } else if (args.length > 1 && args[1].equals("--converter")) {
                var reader = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
                for (String name; (name = reader.readLine()) != null;)
                    converter(factory, root, name, out);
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
