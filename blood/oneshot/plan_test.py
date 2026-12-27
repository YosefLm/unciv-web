# Original: settings.gradle.kts
"""Use python -B blood/oneshot/plan_test.py to include a real Kotlin PSI fixture."""
from pathlib import Path
import tempfile
import unittest

if __package__:
    from . import plan
else:
    import plan


class PlannerTests(unittest.TestCase):
    def test_cycle_keeps_internal_edges_and_precedes_all_consumers(self):
        sources = {
            "app.kt": plan.Source("c", imports={"lib.A", "lib.B"}),
            "a.kt": plan.Source("lib", declarations={"A"}, names={"B"}),
            "b.kt": plan.Source("lib", declarations={"B"}, names={"A", "C"}),
            "c.kt": plan.Source("lib", declarations={"C"}),
            "empty.kt": plan.Source(""),
        }
        sizes = {p: len(p) for p in sources}
        sizes["empty.kt"] = 0
        statuses = {p: "unstarted" for p in sources}
        statuses["b.kt"] = "partial or under review"
        rows = plan.make_plan(sources, sizes, statuses)
        self.assertEqual(rows, plan.make_plan(dict(reversed(list(sources.items()))), sizes, statuses))
        self.assertEqual(len(rows), len(sources))
        by_path = {r["path"]: r for r in rows}
        self.assertEqual(by_path["empty.kt"]["bytes"], 0)
        self.assertEqual(by_path["b.kt"]["status"], statuses["b.kt"])
        self.assertEqual(by_path["a.kt"]["deps"], ["b.kt"])
        self.assertEqual(by_path["b.kt"]["deps"], ["a.kt", "c.kt"])
        self.assertEqual(by_path["a.kt"]["group"], by_path["b.kt"]["group"])
        self.assertLess(by_path["c.kt"]["group"], by_path["a.kt"]["group"])
        self.assertLess(by_path["a.kt"]["group"], by_path["app.kt"]["group"])
        self.assertEqual([r["group"] for r in rows], sorted(r["group"] for r in rows))
        for r in rows:
            self.assertEqual(set(r), {"path", "deps", "external", "status", "group", "bytes"})

    def test_incomplete_inventories_rejected(self):
        with self.assertRaises(ValueError):
            plan.make_plan({"one.kt": plan.Source("")}, {}, {})
        with self.assertRaises(ValueError):
            plan.parse_index("file.kt\tbroken")
        with self.assertRaises(ValueError):
            plan.parse_index(("one.kt" + "\t" * 9 + "\n") * 2)

    def test_deep_graph(self):
        graph = {str(i): {str(i+1)} for i in range(1500)}
        graph["1500"] = set()
        self.assertEqual(list(plan.components(graph)), [[str(i)] for i in reversed(range(1501))])

    def test_real_psi_dependencies_and_import_order(self):
        files = {
            "lib.kt": "package lib\nclass Widget { companion object { fun make() = Widget() } }",
            "nested.kt": "package lib\nclass Outer { class Inner }",
            "tools.kt": "package tools\nfun String.trimmed() = trim()",
            "extension.kt": "package tools\nval String.translated: String get() = this",
            "unused.kt": "package tools\nfun unrelated() = true",
            "member.kt": "package tools\nfun uppercase() = false",
            "enum.kt": "package choices\nenum class Choice { First, Second }",
            "same.kt": "package user\nclass Helper",
            "shadow.kt": "package user\nclass Renamed",
            "same_ext.kt": "package user\nfun String.nearby() = uppercase()",
            "private.kt": "package user\nprivate fun String.hidden() = this",
            "consumer.kt": """\ufeffpackage user
import lib.Widget as Renamed
import lib.Widget.Companion.make
import tools.*
import choices.Choice.*
import third.party.Native as Platform
import third.another.*
class Consumer(val widget: Renamed, val native: Platform, val helper: Helper) {
    fun test(input: String?) = input?.trimmed()?.translated?.nearby()?.uppercase()
    val choice = First
    val widget2 = make()
    val hidden = "hidden and unrelated()"
}
""",
            "fq.kt": """package caller
fun go(v: lib.Outer.Inner, x: vendor.unknown.Missing, y: Absent) = lib.Widget.make()
""",
        }
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, text in files.items():
                (root / name).write_text(text, encoding="utf-8")
            (root / "stale.kt").write_text("package lib\nclass Other", encoding="utf-8")
            sources = plan.parse_index(plan.run_index(root, files))
        self.assertEqual(set(sources), set(files))
        self.assertEqual(sources["consumer.kt"].package, "user")
        self.assertIn("lib.Widget as Renamed", sources["consumer.kt"].imports)
        self.assertEqual(sources["private.kt"].declarations, set())
        deps, external = plan.resolve(sources)
        self.assertEqual(deps["consumer.kt"], {"lib.kt", "same.kt", "tools.kt", "extension.kt",
                                               "same_ext.kt", "enum.kt"})
        self.assertEqual(external["consumer.kt"], {"third.party.Native", "third.another.*"})
        self.assertEqual(deps["fq.kt"], {"nested.kt", "lib.kt"})
        self.assertEqual(external["fq.kt"], {"vendor.unknown.Missing", "?Absent"})
        rows = plan.make_plan(sources, {p: len(s.encode()) for p, s in files.items()},
                              {p: "unstarted" for p in files})
        indexes = {r["path"]: i for i, r in enumerate(rows)}
        for path, direct in deps.items():
            self.assertTrue(all(indexes[dep] < indexes[path] for dep in direct))


if __name__ == "__main__":
    unittest.main()
