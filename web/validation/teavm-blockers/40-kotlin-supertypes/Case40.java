import kotlin.jvm.internal.Reflection;

public class Case40 {
    static class Parent {}
    static final class Child extends Parent {}

    public static void main(String[] args) {
        var type = Reflection.getOrCreateKotlinClass(Child.class);
        var parents = type.getSupertypes();
        if (parents.isEmpty() || !Reflection.getOrCreateKotlinClass(Parent.class)
                .equals(((kotlin.reflect.KType) parents.get(0)).getClassifier())) throw new AssertionError("parent");
        System.out.println("PASS:Case40");
    }
}
