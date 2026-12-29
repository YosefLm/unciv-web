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

    // Original: core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt
    // Select one member by declared operand type. The other overloads have
    // distinct scaling and rounding rules and cannot share this lowering.
    static KtNamedFunction movementOverload(KtClass owner, String method, String operand) {
        String type = owner.getName();
        var matches = owner.getDeclarations().stream()
            .filter(KtNamedFunction.class::isInstance).map(KtNamedFunction.class::cast)
            .filter(fn -> method.equals(fn.getName()) && fn.getValueParameters().size()==1)
            .filter(fn -> {
                var ref = fn.getValueParameters().get(0).getTypeReference();
                return ref != null && operand.equals(ref.getText());
            }).toList();
        if (matches.size()!=1) throw new IllegalArgumentException("Expected unique " + method + "(" + operand + ")");
        var fn = matches.get(0);
        var param = fn.getValueParameters().get(0);
        String result = method.equals("compareTo") ? "Int" : type;
        String modifiers = method.equals("coerceAtMost") ? "@Pure" : "@Pure\\s+operator";
        if (fn.getReceiverTypeReference()!=null || !fn.getTypeParameters().isEmpty() || fn.hasBlockBody()
                || fn.getModifierList()==null || !fn.getModifierList().getText().matches(modifiers)
                || (fn.getTypeReference()!=null && !result.equals(fn.getTypeReference().getText()))
                || !safeName(param.getName()) || Set.of("bits",type,"MOVE_SPEED_BASE").contains(param.getName())
                || param.getModifierList()!=null || param.hasDefaultValue())
            throw new IllegalArgumentException("Unsupported movement declaration: " + method);
        return fn;
    }

    static String movementMethod(KtClass owner, String method, String operand, String operator) {
        String type = owner.getName();
        var fn = movementOverload(owner, method, operand);
        var param = fn.getValueParameters().get(0);
        if (!(fn.getBodyExpression() instanceof KtCallExpression call)
                || !simpleCall(call,type) || call.getValueArguments().size()!=1)
            throw new IllegalArgumentException("Unsupported movement constructor: " + method);
        var arg = call.getValueArguments().get(0);
        if (arg.isNamed() || arg.getSpreadElement()!=null
                || !(arg.getArgumentExpression() instanceof KtBinaryExpression op)
                || !operator.equals(op.getOperationReference().getText())
                || !(op.getLeft() instanceof KtNameReferenceExpression lhs) || !"bits".equals(lhs.getReferencedName()))
            throw new IllegalArgumentException("Unsupported movement expression: " + method);
        boolean scalar = operand.equals("Int");
        KtExpression rhs = op.getRight();
        if (!scalar) {
            if (!(rhs instanceof KtDotQualifiedExpression access)
                    || !(access.getSelectorExpression() instanceof KtNameReferenceExpression selector)
                    || !"bits".equals(selector.getReferencedName()))
                throw new IllegalArgumentException("Expected fixed-point operand: " + method);
            rhs = access.getReceiverExpression();
        }
        if (!(rhs instanceof KtNameReferenceExpression name) || !param.getName().equals(name.getReferencedName()))
            throw new IllegalArgumentException("Unexpected movement operand: " + method);
        return "@overflow(wrap)\npub fn " + type + "." + method + (scalar ? "_int" : "") + "(m: " + type
            + ", " + (scalar ? "value: i32" : "other: " + type) + ") -> " + type + " {\n    " + type
            + ".from_bits(m.bits " + op.getOperationReference().getText() + (scalar ? " value" : " other.bits") + ")\n}";
    }

    static KtExpression movementArgument(KtExpression expression, String name) {
        if (expression instanceof KtCallExpression call && simpleCall(call,name) && call.getValueArguments().size()==1) {
            var arg = call.getValueArguments().get(0);
            if (!arg.isNamed() && arg.getSpreadElement()==null && arg.getArgumentExpression()!=null)
                return arg.getArgumentExpression();
        }
        throw new IllegalArgumentException("Expected a single positional argument to " + name);
    }

    static String movementComparison(KtClass owner, String method, String operand) {
        String type = owner.getName();
        var fn = movementOverload(owner,method,operand);
        String param = fn.getValueParameters().get(0).getName();
        boolean clamp = method.equals("coerceAtMost");
        var expr = clamp ? movementArgument(fn.getBodyExpression(),type) : fn.getBodyExpression();
        if (!(expr instanceof KtDotQualifiedExpression dot) || !"bits".equals(dot.getReceiverExpression().getText()))
            throw new IllegalArgumentException("Expected raw movement bits receiver for " + method);
        var rhs = movementArgument(dot.getSelectorExpression(),method);
        String prefix = "pub fn " + type + ".";
        if (operand.equals("Int")) {
            while (rhs instanceof KtParenthesizedExpression paren) rhs = paren.getExpression();
            if (!(rhs instanceof KtBinaryExpression mul) || mul.getOperationToken()!=KtTokens.MUL
                    || !(mul.getLeft() instanceof KtNameReferenceExpression lhs) || !param.equals(lhs.getReferencedName())
                    || !(mul.getRight() instanceof KtNameReferenceExpression scale)
                    || !"MOVE_SPEED_BASE".equals(scale.getReferencedName()))
                throw new IllegalArgumentException("Expected scaled Int movement comparison");
            return prefix + "compare_int(m: " + type + ", value: i32) -> i32 {\n    m.compare(" + type + ".from_int(value))\n}";
        }
        if (!(rhs instanceof KtDotQualifiedExpression access) || !(access.getReceiverExpression() instanceof KtNameReferenceExpression obj)
                || !param.equals(obj.getReferencedName()) || !(access.getSelectorExpression() instanceof KtNameReferenceExpression field)
                || !"bits".equals(field.getReferencedName()))
            throw new IllegalArgumentException("Expected movement argument field for " + method);
        if (clamp) return prefix + "coerce_at_most(m: " + type + ", high: " + type + ") -> " + type
            + " {\n    if m.bits > high.bits { high } else { m }\n}";
        return prefix + "compare(m: " + type + ", other: " + type
            + ") -> i32 {\n    if m.bits < other.bits { -1 } else if m.bits > other.bits { 1 } else { 0 }\n}";
    }

    static void generateMovement(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt";
        String type = "FixedPointMovement";
        var src = factory.createFile(type + ".kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (!src.getPackageFqName().asString().equals("com.unciv.logic.map.pathingmap")
                || src.getImportDirectives().size()!=1
                || !src.getImportDirectives().get(0).getText().equals("import yairm210.purity.annotations.Pure")
                || org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null
                || src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtClass owner)
                || !type.equals(owner.getName()) || !owner.isValue() || owner.getModifierList()==null
                || !owner.getModifierList().getText().matches("@JvmInline\\s+value")
                || !owner.getSuperTypeListEntries().isEmpty() || !owner.getTypeParameters().isEmpty()
                || owner.getPrimaryConstructor()==null || owner.getPrimaryConstructor().getModifierList()==null
                || !owner.getPrimaryConstructor().getModifierList().getText().equals("private")
                || owner.getPrimaryConstructorParameters().size()!=1
                || !owner.getPrimaryConstructorParameters().get(0).getText().matches("val\\s+bits\\s*:\\s*Int")
                || owner.getDeclarations().stream().anyMatch(d -> d instanceof KtAnonymousInitializer
                    || d instanceof KtSecondaryConstructor || d instanceof KtClassOrObject && d.getName()!=null
                    && !d.getName().equals("Companion") || type.equals(d.getName()) || "bits".equals(d.getName())))
            throw new IllegalArgumentException("Expected @JvmInline FixedPointMovement with private Int constructor");
        var companions = owner.getCompanionObjects();
        if (companions.size()!=1 || !companions.get(0).getSuperTypeListEntries().isEmpty()
                || owner.getDeclarations().stream().anyMatch(d -> "MOVE_SPEED_BASE".equals(d.getName())
                    || (d instanceof KtNamedFunction f && f.getReceiverTypeReference()!=null)))
            throw new IllegalArgumentException("Expected unshadowed movement base and standard Int operations");
        var bases = companions.get(0).getDeclarations().stream().filter(d -> "MOVE_SPEED_BASE".equals(d.getName())).toList();
        if (bases.size()!=1 || !(bases.get(0) instanceof KtProperty base) || !base.hasModifier(KtTokens.CONST_KEYWORD)
                || !"Int".equals(literalKind(base)) || !"30".equals(base.getInitializer().getText()))
            throw new IllegalArgumentException("Expected a constant movement base of 30");
        var methods = List.of(movementMethod(owner,"plus",type,"+"), movementMethod(owner,"minus",type,"-"),
            movementMethod(owner,"times","Int","*"), movementComparison(owner,"compareTo",type),
            movementComparison(owner,"compareTo","Int"), movementComparison(owner,"coerceAtMost",type));
        out.println("// Original: " + file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace movement\n");
        out.println(String.join("\n\n",methods));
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
        // TeaVM keeps these Kotlin Float operations in JS Number precision.
        var projection = checkedVectorBody(obj,"hex2WorldCoords","hexCoord: HexCoord");
        var clock = checkedVectorBody(obj,"getVectorByClockHour","hour: Int");
        var trig = checkedVectorBody(obj,"getVectorForAngle","angle: Float");
        if (!clock.equals(List.of("return getVectorForAngle((2 * Math.PI * (hour / 12f)).toFloat())"))
                || !trig.equals(List.of("return Vector2(sin(angle.toDouble()).toFloat(), cos(angle.toDouble()).toFloat())"))
                || projection.size()!=5 || !projection.get(4).equals("return xVector.add(yVector)"))
            throw new IllegalArgumentException("Unsupported world coordinate projection");
        var hours = new ArrayList<Integer>();
        for (String axis : List.of("x","y")) {
            int i = hours.size()*2;
            String prefix = "val "+axis+"Vector = getVectorByClockHour(";
            String value = projection.get(i);
            if (!value.startsWith(prefix) || !value.endsWith(")")
                    || !projection.get(i+1).equals(axis+"Vector.scl(sqrt(3.0).toFloat() * hexCoord."+axis+")"))
                throw new IllegalArgumentException("Unexpected world axis "+axis);
            int hour = Integer.parseInt(value.substring(prefix.length(),value.length()-1));
            if (hour<1 || hour>12) throw new IllegalArgumentException("Invalid clock hour");
            hours.add(hour);
        }
        out.println("\n@export(\"hex_world_angle\")");
        out.println("pub fn hex_world_angle(axis: i32) -> f64 {");
        out.println("    let hour = if axis == 0 { "+hours.get(0)+".0f64 } else { "+hours.get(1)+".0f64 }");
        out.println("    std.f64.TAU * (hour / 12.0)\n}");
    }

    static List<String> checkedVectorBody(KtObjectDeclaration obj, String name, String parameter) {
        var declarations = obj.getDeclarations().stream().filter(d -> name.equals(d.getName())).toList();
        if (declarations.size()!=1 || !(declarations.get(0) instanceof KtNamedFunction f)
                || f.getReceiverTypeReference()!=null || f.getBodyBlockExpression()==null
                || f.getTypeReference()==null || !"Vector2".equals(f.getTypeReference().getText())
                || !f.getValueParameters().stream().map(p -> p.getText()).toList().equals(List.of(parameter)))
            throw new IllegalArgumentException("Unexpected vector method "+name);
        return f.getBodyBlockExpression().getStatements().stream().map(e -> e.getText()).toList();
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
        // Both languages accept escaped double quotes in plain strings.
        if (expr instanceof KtStringTemplateExpression && text.matches("\"[ -~]*\"")
                && text.substring(1,text.length()-1).replace("\\\"","").chars()
                    .noneMatch(c -> c=='$' || c=='\\' || c=='"')) inferred="String";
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
    static boolean simpleCall(KtCallExpression call, String name) {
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
                || !simpleCall(call, matrix ? "arrayOf" : "intArrayOf")) return "";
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
                    || !simpleCall(row, "intArrayOf")) return "";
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
                // This specific separator is only used as text in the pinned source.
                if (path.equals("core/src/com/unciv/Constants.kt") && "stringSplitCharacter".equals(name)
                        && p.getInitializer() instanceof KtConstantExpression literal
                        && literal.getText().equals("'\u241F'") && !p.isVar() && p.getTypeReference()==null) {
                    kind="String";
                    payload="\"\u241F\"";
                }
            } else if (d instanceof KtProperty p) {
                boolean matrix = p.getInitializer() instanceof KtCallExpression call && simpleCall(call, "arrayOf");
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

    // Original: core/src/com/unciv/logic/map/mapgenerator/Perlin.kt
    // Require Double on the left. Int-only subtrees would need Kotlin wrapping
    // before promotion. Keep every binary operation in the original order.
    static String lowerDouble(KtExpression e, Set<String> params, boolean allowInt) {
        if (e instanceof KtParenthesizedExpression parens)
            return lowerDouble(parens.getExpression(), params, allowInt);
        if (e instanceof KtNameReferenceExpression ref && params.contains(ref.getReferencedName()))
            return ref.getReferencedName();
        if (allowInt && e instanceof KtConstantExpression && e.getText().matches("[0-9]{1,9}"))
            return e.getText() + ".0";
        if (e instanceof KtBinaryExpression op && Set.of(KtTokens.PLUS, KtTokens.MINUS, KtTokens.MUL).contains(op.getOperationToken()))
            return "(" + lowerDouble(op.getLeft(), params, false) + " " + op.getOperationReference().getText()
                + " " + lowerDouble(op.getRight(), params, true) + ")";
        throw new IllegalArgumentException("Unsupported Double expression " + e);
    }

    static void generateInterpolation(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/logic/map/mapgenerator/Perlin.kt";
        var src = factory.createFile("Perlin.kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtObjectDeclaration owner)
            || !"Perlin".equals(owner.getName())) throw new IllegalArgumentException("Unexpected Perlin owner");
        out.println("// Original: " + file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace perlin");
        for (String name : List.of("fade","lerp")) {
            var params = name.equals("fade") ? List.of("t") : List.of("t","a","b");
            var matches = owner.getDeclarations().stream().filter(d -> name.equals(d.getName())).toList();
            if (matches.size()!=1 || !(matches.get(0) instanceof KtNamedFunction f) || f.hasBlockBody()
                || f.getReceiverTypeReference()!=null || f.getTypeReference()!=null || !f.getTypeParameters().isEmpty()
                || !f.getValueParameters().stream().map(p -> p.getText()).toList().equals(params.stream().map(n -> n+": Double").toList()))
                throw new IllegalArgumentException("Unexpected Perlin signature " + name);
            out.println("pub fn " + name + "(" + String.join(": f64, ",params) + ": f64) -> f64 { "
                + lowerDouble(f.getBodyExpression(),Set.copyOf(params),false) + " }");
        }
    }

    // Original: core/src/com/unciv/Constants.kt
    // Fixed arrays preserve encounter order for the read-only membership groups.
    static String constantName(String name) {
        return name.replaceAll("([a-z0-9])([A-Z])", "$1_$2").toUpperCase(Locale.ROOT);
    }

    static String stringGroup(KtProperty p, String factory, Map<String,String> literals) {
        if (p.isVar() || p.getModifierList()!=null || p.getTypeReference()!=null || p.hasDelegate()
                || !p.getAccessors().isEmpty() || p.getReceiverTypeReference()!=null
                || !(p.getInitializer() instanceof KtCallExpression call) || !simpleCall(call,factory)
                || call.getValueArguments().size()!=2)
            throw new IllegalArgumentException("Unexpected string group declaration: " + p.getName());
        var entries = new StringJoiner(", ");
        var values = new HashSet<String>();
        for (var arg : call.getValueArguments()) {
            if (arg.isNamed() || arg.getSpreadElement()!=null
                    || !(arg.getArgumentExpression() instanceof KtNameReferenceExpression ref)
                    || !literals.containsKey(ref.getReferencedName()))
                throw new IllegalArgumentException("Expected a sibling String constant in " + p.getName());
            // A set with equal strings would collapse to one element.
            if (factory.equals("setOf") && !values.add(literals.get(ref.getReferencedName())))
                throw new IllegalArgumentException("Duplicate string in fixed set " + p.getName());
            entries.add(constantName(ref.getReferencedName()));
        }
        return "pub const " + constantName(p.getName()) + ": [str; 2] = [" + entries + "]";
    }

    static void generateGroups(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/Constants.kt";
        var src = factory.createFile("Constants.kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (!src.getPackageFqName().asString().equals("com.unciv") || !src.getImportDirectives().isEmpty()
                || org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null
                || src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtObjectDeclaration owner)
                || !"Constants".equals(owner.getName()) || !owner.getSuperTypeListEntries().isEmpty())
            throw new IllegalArgumentException("Expected Constants object without imports or inherited members");
        var groups = Map.of("all","setOf", "vegetation","arrayOf");
        var names = new HashSet<String>();
        var literals = new HashMap<String,String>();
        var declarations = new ArrayList<String>();
        for (var d : owner.getDeclarations()) {
            if (!(d instanceof KtProperty p) || !safeName(p.getName()) || groups.containsValue(p.getName())
                    || !names.add(constantName(p.getName())))
                throw new IllegalArgumentException("Unexpected or ambiguous Constants declaration: " + d.getName());
            if (groups.containsKey(p.getName()))
                declarations.add(stringGroup(p,groups.get(p.getName()),literals));
            else if (p.hasModifier(KtTokens.CONST_KEYWORD) && "String".equals(literalKind(p)))
                literals.put(p.getName(),p.getInitializer().getText());
        }
        if (declarations.size()!=groups.size()) throw new IllegalArgumentException("Missing Constants group");
        declarations.forEach(out::println);
    }

    // Original: core/src/com/unciv/models/UncivSound.kt
    static void generateSounds(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file="core/src/com/unciv/models/UncivSound.kt";
        var src=factory.createFile("UncivSound.kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (!src.getPackageFqName().asString().equals("com.unciv.models") || !src.getImportDirectives().isEmpty()
                || src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtClass owner)
                || !owner.isData() || !"UncivSound".equals(owner.getName()) || !owner.getSuperTypeListEntries().isEmpty()
                || owner.getPrimaryConstructorParameters().size()!=1
                || !owner.getPrimaryConstructorParameters().get(0).hasValOrVar()
                || owner.getPrimaryConstructorParameters().get(0).isMutable()
                || owner.getPrimaryConstructorParameters().get(0).getModifierList()!=null
                || owner.getPrimaryConstructorParameters().get(0).hasDefaultValue()
                || !"fileName".equals(owner.getPrimaryConstructorParameters().get(0).getName())
                || !"String".equals(owner.getPrimaryConstructorParameters().get(0).getTypeReference().getText())
                || owner.getDeclarations().size()!=2 || !(owner.getDeclarations().get(0) instanceof KtSecondaryConstructor ctor)
                || !ctor.hasModifier(KtTokens.PRIVATE_KEYWORD) || !ctor.getValueParameters().isEmpty()
                || ctor.hasBody() || !"this(\"\")".equals(ctor.getDelegationCall().getText())
                || !(owner.getDeclarations().get(1) instanceof KtObjectDeclaration companion) || !companion.isCompanion()
                || !companion.getSuperTypeListEntries().isEmpty()
                || org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null)
            throw new IllegalArgumentException("Unexpected UncivSound wrapper");
        var sounds=new LinkedHashMap<String,String>();
        var registry=new LinkedHashSet<String>();
        for (var d:companion.getDeclarations()) {
            if (!(d instanceof KtProperty p) || !safeName(p.getName()) || p.isVar() || p.getModifierList()!=null
                    || p.getReceiverTypeReference()!=null || p.getTypeReference()!=null || !p.getAccessors().isEmpty()
                    || !registry.isEmpty() || !(p.getInitializer() instanceof KtCallExpression call))
                throw new IllegalArgumentException("Unexpected sound property");
            boolean list=p.getName().equals("builtInSounds");
            if (!simpleCall(call,list?"listOf":"UncivSound") || (!list && call.getValueArguments().size()!=1))
                throw new IllegalArgumentException("Unexpected sound factory");
            for (var arg:call.getValueArguments()) {
                var e=arg.getArgumentExpression();
                if (arg.isNamed() || arg.getSpreadElement()!=null) throw new IllegalArgumentException("Indirect argument");
                if (list) {
                    if (!(e instanceof KtNameReferenceExpression ref) || !sounds.containsKey(ref.getReferencedName())
                            || !registry.add(ref.getReferencedName())) throw new IllegalArgumentException("Invalid registry entry");
                } else if (!(e instanceof KtStringTemplateExpression) || !e.getText().matches("\"[a-z0-9]*\"")
                        || p.getName().equals("Silent")!=e.getText().equals("\"\"")
                        || sounds.putIfAbsent(p.getName(),e.getText())!=null)
                    throw new IllegalArgumentException("Invalid sound literal");
            }
        }
        if (!sounds.containsKey("Silent") || !registry.equals(sounds.keySet())
                || sounds.keySet().stream().map(Index::constantName).distinct().count()!=sounds.size())
            throw new IllegalArgumentException("Incomplete or ambiguous registry");
        for (var e:sounds.entrySet())
            out.println("pub const SOUND_"+constantName(e.getKey())+": UncivSound = UncivSound { file_name: "+e.getValue()+" }");
        out.println("\npub const BUILT_IN_SOUNDS: [UncivSound; "+sounds.size()+"] = [");
        for (String key:registry) out.println("    SOUND_"+constantName(key)+",");
        out.println("]");
    }

    // Original: core/src/com/unciv/logic/map/pathingmap/RouteNode.kt
    // Only accept nonnegative Int/Long layout expressions whose mathematical
    // result fits the Kotlin type. Never approximate a wrapped shift or cast.
    record LayoutValue(long value, boolean wide) {
        LayoutValue {
            if (value < 0 || (!wide && value > Integer.MAX_VALUE))
                throw new IllegalArgumentException("Out-of-range layout value " + value);
        }
    }

    static LayoutValue layoutValue(KtExpression e, Map<String,LayoutValue> siblings) {
        if (e instanceof KtParenthesizedExpression group) return layoutValue(group.getExpression(),siblings);
        if (e instanceof KtNameReferenceExpression name && siblings.containsKey(name.getReferencedName()))
            return siblings.get(name.getReferencedName());
        if (e instanceof KtConstantExpression && e.getText().matches("(0|[1-9][0-9]*|0x[0-9a-fA-F]+)L?")) {
            String literal = e.getText();
            return new LayoutValue(Long.decode(literal.replace("L","")),literal.endsWith("L"));
        }
        if (e instanceof KtDotQualifiedExpression q && q.getSelectorExpression() instanceof KtCallExpression call
                && call.getText().equals("toInt()"))
            return new LayoutValue(layoutValue(q.getReceiverExpression(),siblings).value(),false);
        if (e instanceof KtBinaryExpression op) {
            var a = layoutValue(op.getLeft(),siblings);
            var b = layoutValue(op.getRight(),siblings);
            if (op.getOperationToken()==KtTokens.PLUS)
                return new LayoutValue(Math.addExact(a.value(),b.value()),a.wide() || b.wide());
            if (op.getOperationToken()==KtTokens.MINUS)
                return new LayoutValue(Math.subtractExact(a.value(),b.value()),a.wide() || b.wide());
            if (op.getOperationReference().getText().equals("shl") && !b.wide()
                    && b.value() < (a.wide() ? 63 : 31))
                return new LayoutValue(Math.multiplyExact(a.value(),1L << b.value()),a.wide());
        }
        throw new IllegalArgumentException("Unsupported layout constant or unresolved sibling: " + e);
    }

    // Original: core/src/com/unciv/logic/map/pathingmap/PrioritizedNode.kt
    static void generatePriority(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/logic/map/pathingmap/PrioritizedNode.kt";
        var src = factory.createFile("PrioritizedNode.kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (!src.getPackageFqName().asString().equals("com.unciv.logic.map.pathingmap")
                || src.getImportDirectives().stream().anyMatch(d -> d.isAllUnder() || d.getAliasName()!=null)
                || org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null
                || src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtClass owner)
                || !owner.isValue() || !"PrioritizedNode".equals(owner.getName()) || !owner.getSuperTypeListEntries().isEmpty()
                || owner.getPrimaryConstructorParameters().size()!=1
                || !owner.getPrimaryConstructorParameters().get(0).getText().equals("val bits: Long")
                || owner.getSecondaryConstructors().size()!=1 || owner.getCompanionObjects().size()!=1)
            throw new IllegalArgumentException("Expected PrioritizedNode value class");
        var ctor = owner.getSecondaryConstructors().get(0);
        var props = owner.getDeclarations().stream().filter(d -> "underestimatedTotal".equals(d.getName())).toList();
        var helpers = owner.getCompanionObjects().get(0).getDeclarations();
        if (!ctor.getValueParameters().stream().map(p -> p.getText()).toList().equals(
                    List.of("node: RouteNode","underestimatedTotal: FixedPointMovement"))
                || !ctor.getDelegationCall().getText().replaceAll("\\s+"," ").equals(
                    "this( (node.bits and RouteNode.UNDERESTIMATED_TOTAL_HI_MASK.inv()) or toUnderestimatedTotalbits(underestimatedTotal) )")
                || helpers.size()!=1 || !(helpers.get(0) instanceof KtNamedFunction helper)
                || !helper.getText().replaceAll("\\s+"," ").equals("@Pure private fun toUnderestimatedTotalbits(priority: FixedPointMovement): Long = priority.bits.toLong() shl RouteNode.UNDERESTIMATED_TOTAL_OFFSET")
                || props.size()!=1 || !props.get(0).getText().replaceAll("\\s+"," ").equals(
                    "val underestimatedTotal: FixedPointMovement get() { val b = ((bits shr RouteNode.UNDERESTIMATED_TOTAL_OFFSET) and RouteNode.UNDERESTIMATED_TOTAL_LO_MASK) return FixedPointMovement.fpmFromFixedPointBits(b.toInt()) }"))
            throw new IllegalArgumentException("Unsupported priority bit packing");
        out.println("// Original: " + file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace hex\n");
        out.println("@overflow(wrap)\npub fn pack_priority_bits(bits: u64, total: u64) -> u64 {");
        out.println("    let keep: u64 = 0xffffffffffffffff - ROUTE_UNDERESTIMATED_TOTAL_HI_MASK");
        out.println("    (bits & keep) | (total << ROUTE_UNDERESTIMATED_TOTAL_OFFSET)\n}");
        out.println("\npub fn read_priority_bits(bits: u64) -> i32 {");
        out.println("    ((bits >> ROUTE_UNDERESTIMATED_TOTAL_OFFSET) & ROUTE_UNDERESTIMATED_TOTAL_LO_MASK).to_i32()\n}");
    }

    // Original: core/src/com/unciv/logic/map/TileMap.kt
    static KtClass tileMapSource(KtPsiFactory factory, Path root) throws IOException {
        String file = "core/src/com/unciv/logic/map/TileMap.kt";
        var src = factory.createFile("TileMap.kt",Files.readString(root.resolve(file)).replace("\r\n","\n"));
        var classes = src.getDeclarations().stream().filter(d -> "TileMap".equals(d.getName())).toList();
        if (!src.getPackageFqName().asString().equals("com.unciv.logic.map")
                || org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null
                || classes.size()!=1 || !(classes.get(0) instanceof KtClass owner))
            throw new IllegalArgumentException("Unexpected TileMap source");
        return owner;
    }

    static void generateLookup(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        var owner=tileMapSource(factory,root);
        for (String name:List.of("getOrNull","getIfTileExistsOrNull")) {
            var declarations=owner.getDeclarations().stream().filter(d -> name.equals(d.getName())).toList();
            if (declarations.size()!=1 || !(declarations.get(0) instanceof KtNamedFunction f)
                    || f.getReceiverTypeReference()!=null || f.getTypeReference()==null
                    || !"Tile?".equals(f.getTypeReference().getText())
                    || !f.getValueParameters().stream().map(p -> p.getText()).toList().equals(List.of("x: Int","y: Int")))
                throw new IllegalArgumentException("Unexpected lookup "+name);
            if (name.equals("getOrNull")) {
                if (f.getBodyExpression()==null || !f.getBodyExpression().getText().equals(
                        "tileMatrix.getOrNull(x - leftX)?.getOrNull(y - bottomY)"))
                    throw new IllegalArgumentException("Unsupported matrix indexing");
                continue;
            }
            var body=f.getBodyBlockExpression();
            if (body==null || !body.getStatements().stream().map(e -> e.getText().replaceAll("\\s+"," ")).toList().equals(List.of(
                    "val tile = getOrNull(x, y)", "if (tile != null) return tile", "if (!mapParameters.worldWrap) return null",
                    "var radius = mapParameters.mapSize.radius",
                    "if (mapParameters.shape == MapShape.rectangular) radius = mapParameters.mapSize.width / 2",
                    "val rightSideTile = getOrNull(x + radius, y - radius)",
                    "if (rightSideTile != null) return rightSideTile",
                    "val leftSideTile = getOrNull(x - radius, y + radius)",
                    "if (leftSideTile != null) return leftSideTile", "return null")))
                throw new IllegalArgumentException("Unsupported wrap lookup order");
        }
        out.println("// Original: core/src/com/unciv/logic/map/TileMap.kt");
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace hex\n");
        out.println("@overflow(wrap)\n@export(\"hex_matrix_offset\")");
        out.println("pub fn matrix_offset(value: i32, origin: i32) -> i32 { value - origin }\n");
        out.println("@overflow(wrap)\npub fn wrap_candidate(x: i32, y: i32, radius: i32, right: bool) -> HexCoord {");
        out.println("    if right { return coord(x + radius, y - radius) }");
        out.println("    coord(x - radius, y + radius)\n}\n");
        for (String axis:List.of("x","y")) {
            out.println("@export(\"hex_wrap_"+axis+"\")");
            out.println("pub fn wrap_"+axis+"(x: i32, y: i32, radius: i32, right: i32) -> i32 {");
            out.println("    wrap_candidate(x, y, radius, right != 0)."+axis+"\n}");
        }
    }

    static void generateNeighbor(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/logic/map/TileMap.kt";
        var owner=tileMapSource(factory,root);
        var functions = owner.getDeclarations().stream().filter(d -> "getNeighborTileClockPosition".equals(d.getName())).toList();
        if (functions.size()!=1 || !(functions.get(0) instanceof KtNamedFunction f)
                || f.getReceiverTypeReference()!=null || f.getBodyBlockExpression()==null
                || f.getTypeReference()==null || !"Int".equals(f.getTypeReference().getText())
                || !f.getValueParameters().stream().map(p -> p.getText()).toList().equals(List.of("tile: Tile","otherTile: Tile")))
            throw new IllegalArgumentException("Unexpected neighbor method");
        var lines=f.getBodyBlockExpression().getStatements();
        var inputs=List.of("val radius = if (mapParameters.shape == MapShape.rectangular) mapParameters.mapSize.width / 2 else mapParameters.mapSize.radius",
            "val x1 = tile.position.x","val y1 = tile.position.y","val x2 = otherTile.position.x","val y2 = otherTile.position.y");
        if (lines.size()!=12 || !lines.subList(0,5).stream().map(e -> e.getText().replaceAll("\\s+"," ")).toList().equals(inputs)
                || !(lines.get(11) instanceof KtReturnExpression ret)
                || !(ret.getReturnedExpression() instanceof KtWhenExpression w) || w.getSubjectExpression()!=null
                || w.getEntries().size()!=7)
            throw new IllegalArgumentException("Unexpected neighbor inputs");
        out.println("// Original: " + file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace hex\n");
        out.println("@overflow(wrap)");
        out.println("pub fn neighbor_clock(x1: i32, y1: i32, x2: i32, y2: i32, radius: i32) -> i32 {");
        var names=new LinkedHashMap<String,String>();
        for(int i=5;i<11;i++) {
            String axis=i%2==1?"x":"y";
            String suffix=i<7?"Difference":i<9?"WrapDifferenceBottom":"WrapDifferenceTop";
            String name=axis+suffix;
            String target=axis+(i<7?"_diff":i<9?"_bottom":"_top");
            String diff=axis+"1 - "+(i<7?axis+"2":"("+axis+"2 "+(i<9?"-":"+")+" radius)");
            String value=i<7?diff:"if (radius < 3) 0 else "+diff;
            if (!lines.get(i).getText().equals("val "+name+" = "+value))
                throw new IllegalArgumentException("Unsupported neighbor difference "+name);
            names.put(name,target);
            out.println("    let "+target+" = "+(i<7?diff:"if radius < 3 { 0 } else { "+diff+" }"));
        }
        var seen=new HashSet<Integer>();
        for(int i=0;i<7;i++) {
            var entry=w.getEntries().get(i);
            int hour=Integer.parseInt(entry.getExpression().getText());
            if (i==6 && entry.isElse() && hour==-1) { out.println("    -1\n}");
                out.println("\n@export(\"hex_neighbor_clock\")");
                out.println("pub fn export_neighbor_clock(x1: i32, y1: i32, x2: i32, y2: i32, radius: i32) -> i32 {");
                out.println("    neighbor_clock(x1, y1, x2, y2, radius)\n}");
                return; }
            if (i==6 || entry.isElse() || entry.getConditions().length!=1 || hour<2 || hour>12 || hour%2!=0 || !seen.add(hour))
                throw new IllegalArgumentException("Invalid neighbor clock branch");
            String condition=entry.getConditions()[0].getText();
            for(var pair:names.entrySet()) condition=condition.replace(pair.getKey(),pair.getValue());
            String cmp="[xy]_(diff|bottom|top) == -?1";
            if (!condition.matches(cmp+" (&&|[|][|]) "+cmp))
                throw new IllegalArgumentException("Invalid neighbor condition");
            out.println("    if "+condition+" { return "+hour+" }");
        }
    }

    // Original: core/src/com/unciv/models/ruleset/unique/UniqueFlag.kt
    // Closed, argument-free enums whose companion only declares EnumSet.of constants.
    static void generateEnumSets(KtPsiFactory factory, Path root, PrintWriter out, String file, String type) throws IOException {
        var src=factory.createFile(type+".kt",Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null
                || !file.equals("core/src/"+src.getPackageFqName().asString().replace('.','/')+"/"+type+".kt")
                || !src.getImportDirectives().stream().map(d -> d.getText()).toList().equals(List.of("import java.util.EnumSet"))
                || src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtClass owner)
                || !owner.isEnum() || !type.equals(owner.getName()) || owner.getPrimaryConstructor()!=null
                || !owner.getSuperTypeListEntries().isEmpty() || owner.getCompanionObjects().size()!=1)
            throw new IllegalArgumentException("Expected a closed enum with companion sets");
        var companion=owner.getCompanionObjects().get(0);
        var tags=new ArrayList<String>();
        for(var member:owner.getDeclarations()) {
            if (member==companion) continue;
            if (!(member instanceof KtEnumEntry e) || !safeName(e.getName()) || tags.contains(e.getName())
                    || !e.getSuperTypeListEntries().isEmpty() || e.getBody()!=null || !e.getAnnotationEntries().isEmpty())
                throw new IllegalArgumentException("Unsupported enum member");
            tags.add(e.getName());
        }
        if (tags.isEmpty() || tags.size()>30 || !companion.getSuperTypeListEntries().isEmpty())
            throw new IllegalArgumentException("Unsupported enum set size or base");
        out.println("// Original: "+file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace rules\n\n@derive(Copy, Eq)\npub enum "+type+" { "+String.join(", ",tags)+" }");
        for (String method:List.of("ordinal","name")) {
            out.println("\npub fn "+type+"."+method+"(v: "+type+") -> "+(method.equals("ordinal")?"i32":"str")+" {\n    match v {");
            for(String tag:tags) out.println("        ."+tag+" => "+(method.equals("ordinal")?tags.indexOf(tag):"\""+tag+"\""));
            out.println("    }\n}");
        }
        out.println("\n@derive(Copy, Eq)\npub struct "+type+"Set { pub bits: i32 }");
        out.println("pub fn "+type+"Set.contains(s: "+type+"Set, flag: "+type+") -> bool {");
        out.println("    (s.bits & (1 << flag.ordinal())) != 0\n}");
        var keys=new HashSet<String>();
        for (var member:companion.getDeclarations()) {
            if (!(member instanceof KtProperty p) || p.isVar() || p.getTypeReference()==null
                    || !("EnumSet<"+type+">").equals(p.getTypeReference().getText())
                    || !safeName(p.getName()) || !p.getAccessors().isEmpty() || p.getReceiverTypeReference()!=null
                    || !(p.getInitializer() instanceof KtDotQualifiedExpression init)
                    || !"EnumSet".equals(init.getReceiverExpression().getText())
                    || !(init.getSelectorExpression() instanceof KtCallExpression call)
                    || !"of".equals(call.getCalleeExpression().getText()) || call.getValueArguments().isEmpty())
                throw new IllegalArgumentException("Expected EnumSet.of");
            int mask=0;
            for (var arg:call.getValueArguments()) {
                int idx=tags.indexOf(arg.getText());
                if (idx<0 || (mask & (1<<idx))!=0) throw new IllegalArgumentException("Invalid set member");
                mask |= 1<<idx;
            }
            String key=p.getName().replaceAll("([a-z])([A-Z])","$1_$2").toUpperCase(Locale.ROOT);
            if (!keys.add(key)) throw new IllegalArgumentException("Duplicate set name");
            out.println("pub const "+key+": "+type+"Set = "+type+"Set { bits: "+mask+" }");
        }
        if(keys.isEmpty()) throw new IllegalArgumentException("Missing sets");
    }

    static void generateRoute(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file = "core/src/com/unciv/logic/map/pathingmap/RouteNode.kt";
        var src = factory.createFile("RouteNode.kt", Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (!src.getPackageFqName().asString().equals("com.unciv.logic.map.pathingmap")
                || src.getImportDirectives().stream().anyMatch(d -> d.isAllUnder() || d.getAliasName()!=null)
                || org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null
                || src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtClass owner)
                || !owner.isValue() || !"RouteNode".equals(owner.getName()) || !owner.getSuperTypeListEntries().isEmpty()
                || owner.getPrimaryConstructorParameters().size()!=1
                || !owner.getPrimaryConstructorParameters().get(0).getText().matches("val\\s+bits\\s*:\\s*Long\\s*=\\s*0L")
                || owner.getCompanionObjects().size()!=1)
            throw new IllegalArgumentException("Expected RouteNode value class");
        var companion = owner.getCompanionObjects().get(0);
        if (!companion.getSuperTypeListEntries().isEmpty()) throw new IllegalArgumentException("Inherited layout");
        var constants = new LinkedHashMap<String,LayoutValue>();
        for (var d : companion.getDeclarations()) {
            if (!(d instanceof KtProperty p) || !p.hasModifier(KtTokens.CONST_KEYWORD)) continue;
            if (!safeName(p.getName()) || p.isVar() || p.getTypeReference()!=null || p.hasDelegate()
                    || !p.getAccessors().isEmpty() || p.getReceiverTypeReference()!=null
                    || constants.putIfAbsent(p.getName(),layoutValue(p.getInitializer(),constants))!=null)
                throw new IllegalArgumentException("Unexpected route constant " + p.getName());
        }
        // Ensure all fields still fit the packed 63-bit ABI. Parent and damaging
        // share the priority field with PrioritizedNode, not extra storage.
        var expected = new LinkedHashMap<String,Long>();
        long cursor=0;
        for (String field : List.of("TILE_IDX","RELATIONSHIP_LEVEL","MOVE_SINCE_STOPPABLE",
                "MOVE_THIS_TURN","TURNS","UNDERESTIMATED_TOTAL","DAMAGE_TILES","PARENT_TILE")) {
            if (field.equals("PARENT_TILE")) cursor=expected.get("UNDERESTIMATED_TOTAL_OFFSET");
            var width = constants.get(field+"_BIT_COUNT");
            if (width==null || width.wide() || width.value()<1 || width.value()>31 || cursor+width.value()>63)
                throw new IllegalArgumentException("Invalid route field width " + field);
            expected.put(field+"_OFFSET",cursor);
            expected.put(field+"_BIT_COUNT",width.value());
            expected.put(field+"_LO_MASK",(1L << width.value())-1);
            cursor+=width.value();
        }
        expected.put("DAMAGING_OFFSET",cursor);
        expected.put("MAX_RELATIONSHIP_LEVEL",expected.get("RELATIONSHIP_LEVEL_LO_MASK"));
        expected.put("MAX_TURNS",expected.get("TURNS_LO_MASK"));
        expected.put("MAX_VALID_TURNS",expected.get("MAX_TURNS")-1);
        expected.put("MAX_DAMAGING_TILES",expected.get("DAMAGE_TILES_LO_MASK"));
        expected.put("NO_PARENT_TILE_BITS",7L);
        expected.put("NO_PARENT_TILE_VALUE",14L);
        expected.put("UNDERESTIMATED_TOTAL_HI_MASK",expected.get("UNDERESTIMATED_TOTAL_LO_MASK")
            << expected.get("UNDERESTIMATED_TOTAL_OFFSET"));
        if (!expected.keySet().equals(constants.keySet()) || cursor>=expected.get("DAMAGE_TILES_OFFSET")
                || expected.get("PARENT_TILE_LO_MASK")!=7L
                || expected.get("DAMAGE_TILES_OFFSET")+expected.get("DAMAGE_TILES_BIT_COUNT")!=63)
            throw new IllegalArgumentException("Unexpected route layout");
        for (var key : expected.keySet()) {
            boolean wide = key.endsWith("_MASK") || key.equals("NO_PARENT_TILE_BITS");
            if (!constants.get(key).equals(new LayoutValue(expected.get(key),wide)))
                throw new IllegalArgumentException("Inconsistent route constant " + key);
        }
        out.println("// Original: " + file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace hex\n");
        constants.forEach((name,value) -> out.println("pub const ROUTE_"+name+": u64 = "+value.value()));
    }

    // Original: core/src/com/unciv/logic/map/mapgenerator/MapGenerationRandomness.kt
    // Only the literal multiplier varies. Check the signed conversion, logical
    // shift and Double operation order before passing the bits to Blood.
    static long noiseMultiplier(KtExpression e) {
        if (!(e instanceof KtBinaryExpression mul) || mul.getOperationToken()!=KtTokens.MUL
                || !"maxOffset".equals(mul.getRight().getText())
                || !(mul.getLeft() instanceof KtParenthesizedExpression outer)
                || !(outer.getExpression() instanceof KtBinaryExpression div) || div.getOperationToken()!=KtTokens.DIV
                || !"4294967296.0".equals(div.getRight().getText())
                || !(div.getLeft() instanceof KtDotQualifiedExpression asDouble)
                || !"toDouble()".equals(asDouble.getSelectorExpression().getText())
                || !(asDouble.getReceiverExpression() instanceof KtParenthesizedExpression middle)
                || !(middle.getExpression() instanceof KtBinaryExpression shift)
                || !"ushr".equals(shift.getOperationReference().getText()) || !"32".equals(shift.getRight().getText())
                || !(shift.getLeft() instanceof KtParenthesizedExpression inner)
                || !(inner.getExpression() instanceof KtBinaryExpression product) || product.getOperationToken()!=KtTokens.MUL
                || !"seedLong".equals(product.getLeft().getText())
                || !(product.getRight() instanceof KtDotQualifiedExpression asLong)
                || !"toLong()".equals(asLong.getSelectorExpression().getText())
                || !(asLong.getReceiverExpression() instanceof KtConstantExpression hex)
                || !hex.getText().matches("0x[0-9A-Fa-f]{16}uL"))
            throw new IllegalArgumentException("Unsupported Kotlin map seed offset");
        return Long.parseUnsignedLong(hex.getText().substring(2,18),16);
    }

    static void generateOffsets(KtPsiFactory factory, Path root, PrintWriter out) throws IOException {
        String file="core/src/com/unciv/logic/map/mapgenerator/MapGenerationRandomness.kt";
        var src=factory.createFile("MapGenerationRandomness.kt",Files.readString(root.resolve(file)).replace("\r\n","\n"));
        if (!"com.unciv.logic.map.mapgenerator".equals(src.getPackageFqName().asString())
                || src.getImportDirectives().stream().anyMatch(d -> d.isAllUnder() || d.getAliasName()!=null)
                || org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil.findChildOfType(src,
                    org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement.class)!=null
                || src.getDeclarations().size()!=1 || !(src.getDeclarations().get(0) instanceof KtClass owner)
                || !"MapGenerationRandomness".equals(owner.getName()) || !owner.getSuperTypeListEntries().isEmpty())
            throw new IllegalArgumentException("Unexpected map noise owner");
        var methods=owner.getDeclarations().stream().filter(d -> "getNoise".equals(d.getName())).toList();
        if (methods.size()!=1 || !(methods.get(0) instanceof KtNamedFunction f) || !f.hasModifier(KtTokens.INLINE_KEYWORD)
                || f.getReceiverTypeReference()!=null || !f.getTypeParameters().isEmpty() || f.getBodyBlockExpression()==null
                || f.getTypeReference()==null || !"Double".equals(f.getTypeReference().getText())
                || !f.getValueParameters().stream().map(p -> p.getText()).toList().equals(List.of("tile: Tile",
                    "seed: Double","nOctaves: Int","persistence: Double","lacunarity: Double","scale: Double",
                    "noiseFunction: (Double, Double, Double, Int, Double, Double, Double) -> Double")))
            throw new IllegalArgumentException("Unexpected getNoise signature");
        var expected=List.of(
            "val worldCoords = HexMath.hex2WorldCoords(tile.position)",
            "val params = tile.tileMap.mapParameters",
            "if (!params.worldWrap) return noiseFunction(worldCoords.x.toDouble(), worldCoords.y.toDouble(), seed, nOctaves, persistence, lacunarity, scale)",
            "val radius = if (params.shape == MapShape.rectangular) { val width = params.mapSize.width val adjustedWidth = if (width % 2 != 0) width - 1 else width adjustedWidth / 2.0 } else params.mapSize.radius.toDouble()",
            "val wrapPeriod = 3.0 * radius", "val angle = (worldCoords.x / wrapPeriod) * 2 * PI",
            "val cylinderRadius = wrapPeriod / (2 * PI)", "val maxOffset = 256.0 * scale", "val seedLong = seed.toLong()",
            "offsetX","offsetY","offsetZ","val nx = cylinderRadius * cos(angle) + offsetX",
            "val ny = cylinderRadius * sin(angle) + offsetY","val nz = worldCoords.y.toDouble() + offsetZ",
            "return noiseFunction(nx, ny, nz, nOctaves, persistence, lacunarity, scale)");
        var statements=f.getBodyBlockExpression().getStatements();
        if (statements.size()!=expected.size()) throw new IllegalArgumentException("Unexpected getNoise body");
        var values=new LinkedHashMap<String,Long>();
        for (int i=0;i<expected.size();i++) {
            var stmt=statements.get(i);
            String key=expected.get(i);
            if (key.startsWith("offset")) {
                if (!(stmt instanceof KtProperty p) || !key.equals(p.getName()) || p.isVar() || p.getTypeReference()!=null
                        || p.getModifierList()!=null || p.hasDelegate() || p.getReceiverTypeReference()!=null)
                    throw new IllegalArgumentException("Expected immutable "+key);
                values.put(key.substring(6),noiseMultiplier(p.getInitializer()));
            } else if (!key.equals(stmt.getText().replaceAll("\\s+"," ")))
                throw new IllegalArgumentException("Unexpected getNoise statement "+i+": "+stmt.getText());
        }
        out.println("// Original: "+file);
        out.println("// Generated by blood/oneshot/direct.py from Kotlin PSI.");
        out.println("namespace perlin\n");
        values.forEach((axis,v) -> out.println("pub const OFFSET_"+axis+": i64 = "+v));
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
            if (args.length > 1 && args[1].equals("--generate-flags")) {
                generateEnumSets(factory,root,out,"core/src/com/unciv/models/ruleset/unique/UniqueFlag.kt","UniqueFlag");
            } else if (args.length > 1 && args[1].equals("--generate-lookup")) {
                generateLookup(factory,root,out);
            } else if (args.length > 1 && args[1].equals("--generate-neighbor")) {
                generateNeighbor(factory,root,out);
            } else if (args.length > 1 && args[1].equals("--generate-priority")) {
                generatePriority(factory,root,out);
            } else if (args.length > 1 && args[1].equals("--generate-offsets")) {
                generateOffsets(factory,root,out);
            } else if (args.length > 1 && args[1].equals("--generate-route")) {
                generateRoute(factory,root,out);
            } else if (args.length > 1 && args[1].equals("--generate-sounds")) {
                generateSounds(factory,root,out);
            } else if (args.length > 1 && args[1].equals("--generate-groups")) {
                generateGroups(factory, root, out);
            } else if (args.length > 1 && args[1].equals("--generate-interpolation")) {
                generateInterpolation(factory, root, out);
            } else if (args.length > 1 && args[1].equals("--generate-movement")) {
                generateMovement(factory, root, out);
            } else if (args.length > 1 && args[1].equals("--generate-hash")) {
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
