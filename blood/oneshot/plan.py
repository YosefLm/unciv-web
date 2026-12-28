# Original: settings.gradle.kts
"""Plan the pinned Kotlin source graph. PSI edges are conservative, not compiler bindings."""
from collections import defaultdict
import csv
from dataclasses import dataclass
import io
import json
import os
from pathlib import Path
import subprocess as sp
from urllib.parse import unquote
import zipfile

ROOT = Path(__file__).resolve().parents[2]
BASE = "0e86d0865585e269b1a9498ce88ea579792104a1"
OUT = ROOT / "web/build/oneshot" / BASE[:8]
SRC = OUT / "source"
STATUS = ROOT / "web/build/blood/source-index.csv"

JARS = {
    "kotlin-compiler-embeddable": "2.4.20",
    "kotlin-stdlib": "2.4.20",
    "kotlin-script-runtime": "2.4.20",
    "kotlin-reflect": "2.4.20",
    "kotlinx-coroutines-core-jvm": "1.9.0",
    "trove4j": "1.0.20200330",
    "annotations": "26.0.2",
}

# Implicit Kotlin/JVM names require no application job. Unknown explicit
# imports are still reported, even for a class with the same short name.
BUILTINS = frozenset("""
Any Nothing Unit Number Boolean Byte Char Double Float Int Long Short String StringBuilder
UByte UInt ULong UShort ByteArray CharArray IntArray ShortArray LongArray BooleanArray
DoubleArray FloatArray UByteArray UIntArray ULongArray UShortArray Array Enum Annotation
Pair Triple Lazy LazyThreadSafetyMode Result Throwable Error Exception RuntimeException
IllegalArgumentException IllegalStateException UnsupportedOperationException ArithmeticException
IndexOutOfBoundsException ArrayIndexOutOfBoundsException ClassCastException NullPointerException
NoSuchElementException NumberFormatException OutOfMemoryError ConcurrentModificationException
AssertionError NotImplementedError StackOverflowError SecurityException
Iterable MutableIterable Iterator MutableIterator Collection MutableCollection List MutableList
Set MutableSet Map MutableMap Map.Entry ArrayList HashMap HashSet LinkedHashMap LinkedHashSet
ArrayDeque ListIterator Comparator Comparable Sequence SequenceScope CharSequence Regex RegexOption
MatchResult Appendable IntRange LongRange CharRange IntProgression ClosedRange ClosedFloatingPointRange
Function AutoCloseable Cloneable Deprecated ReplaceWith DeprecationLevel Suppress OptIn
RequiresOptIn JvmField JvmStatic JvmInline JvmName JvmOverloads JvmSynthetic JvmSuppressWildcards
Synchronized Volatile Transient Throws PublishedApi UnsafeVariance DslMarker Target Retention
AnnotationTarget AnnotationRetention MustBeDocumented Repeatable ExperimentalStdlibApi
""".split())


JVM = frozenset("""
System Runtime Thread ThreadLocal Runnable Class Process ProcessBuilder ClassLoader Math StrictMath
OutOfMemoryError UnsatisfiedLinkError InterruptedException NoSuchMethodException FunctionalInterface
""".split())


@dataclass(frozen=True)
class Source:
    package: str
    declarations: frozenset = frozenset()
    imports: frozenset = frozenset()
    names: frozenset = frozenset()
    qualified: frozenset = frozenset()
    selectors: frozenset = frozenset()
    extensions: frozenset = frozenset()
    types: frozenset = frozenset()
    local_types: frozenset = frozenset()


def parse_index(text):
    result = {}
    for row in text.splitlines():
        path, package, *fields = row.split("\t")
        if path in result or len(fields) != 8:
            raise ValueError(f"Malformed or duplicate PSI row for {path}")
        result[path] = Source(package, *(frozenset(unquote(v) for v in f.split("|") if v)
                                         for f in fields))
    return result


def run_index(root, paths, mode='--stdin'):
    cache = Path(os.environ.get("GRADLE_USER_HOME", Path.home() / ".gradle")) / "caches/modules-2/files-2.1"
    jars = []
    for artifact, version in JARS.items():
        found = sorted(cache.glob(f"*/{artifact}/{version}/*/{artifact}-{version}.jar"))
        if not found:
            raise FileNotFoundError(f"Missing {artifact} {version} under {cache}")
        jars.append(str(found[0]))
    cmd = ["java", "-Dfile.encoding=UTF-8", "-cp", os.pathsep.join(jars),
           str(Path(__file__).resolve().with_name("Index.java")), str(root.resolve()), mode]
    return sp.check_output(cmd, input="".join(f"{p}\n" for p in sorted(paths)).encode()).decode()


def write_atomic(path, data):
    tmp = path.with_name(path.name + f".{os.getpid()}.tmp")
    try:
        tmp.write_bytes(data.encode())
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def scan():
    OUT.mkdir(parents=True, exist_ok=True)
    git = ["git", "-C", str(ROOT)]
    paths = {p for p in sp.check_output(git + ["ls-tree", "-rz", "--name-only", BASE])
             .decode().split("\0") if p.endswith(".kt")}
    data = sp.check_output(git + ["archive", "--format=zip", BASE, "--", "*.kt"])
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        sizes = {f.filename: f.file_size for f in archive.infolist() if not f.is_dir()}
        if set(sizes) != paths or len(paths) != 850:
            raise ValueError(f"Pinned source inventory mismatch ({len(paths)} paths, {len(sizes)} archived)")
        archive.extractall(SRC)
    text = run_index(SRC, paths)
    sources = parse_index(text)
    if set(sources) != paths:
        raise ValueError(f"PSI inventory differs from git: {sorted(paths ^ set(sources))}")
    write_atomic(OUT / "psi.tsv", text)
    return sources, sizes


def fq(package, name):
    return f"{package}.{name}" if package else name


def resolve(sources):
    """Return direct per-file edges and unresolved or external references.

    Aliased imports bind only their local names. A member import belongs to
    the longest matching declared owner. Selectors can bind an extension,
    but ordinary members must not pull in unrelated top-level functions.
    """
    declared = defaultdict(set)
    extensions = defaultdict(set)
    packages = {s.package for s in sources.values() if s.package}
    # Intermediate components of a fully qualified path are not symbols.
    prefixes = set()
    for namespace in packages:
        while namespace:
            prefixes.add(namespace)
            namespace = namespace.rpartition(".")[0]
    roots = {pkg.partition(".")[0] for pkg in packages}
    roots.update({"java", "javax", "kotlin", "kotlinx", "android", "androidx", "org", "com", "io", "net"})
    for path, src in sources.items():
        for name in src.declarations:
            declared[fq(src.package, name)].add(path)
        for name in src.extensions:
            extensions[fq(src.package, name)].add(path)

    def owner(name):
        while name:
            if name in declared:
                return declared[name]
            name = name.rpartition(".")[0]
        return set()

    deps = {p: set() for p in sources}
    risks = {p: set() for p in sources}
    for path, src in sources.items():
        direct, external = deps[path], risks[path]
        stars, bound = set(), set()
        for imp in src.imports:
            name, _, alias = imp.partition(" as ")
            if name.endswith(".*"):
                namespace = name[:-2]
                if namespace in packages:
                    stars.add(namespace)
                    continue
                # Objects, nested types, companion members, enum constants.
                targets = owner(namespace)
            else:
                bound.add(alias or name.rsplit(".", 1)[-1])
                targets = owner(name)
            if targets:
                direct.update(targets)
            elif not any(name.startswith(fq(src.package, local) + ".") for local in src.local_types):
                external.add(name)

        for name in src.qualified:
            head = name.partition(".")[0]
            if head in bound or head in src.local_types or name in prefixes:
                continue
            targets = owner(name)
            if targets:
                direct.update(targets)
            elif ((head in roots and name.count(".") >= 2)
                  or (name in src.types and head[:1].islower())):
                external.add(name)

        for refs, index in ((src.names, declared), (src.selectors, extensions)):
            for name in refs - bound - src.local_types:
                found = index.get(fq(src.package, name))
                if found:
                    direct.update(found)
                    continue
                matches = set()
                for namespace in stars:
                    matches.update(index.get(fq(namespace, name), ()))
                direct.update(matches)
                if not matches and index is declared:
                    if name in JVM:
                        external.add("java.lang." + name)
                    elif name in src.types and name not in BUILTINS:
                        external.add("?" + name)
        direct.discard(path)
    return deps, risks


def components(graph):
    """Iterative Kosaraju traversal, then schedule whole components in waves."""
    reverse = {p: [] for p in graph}
    for p, deps in graph.items():
        for dep in deps:
            reverse[dep].append(p)
    visited, order = set(), []
    for start in sorted(graph):
        if start in visited:
            continue
        stack = [(start, False)]
        while stack:
            p, exiting = stack.pop()
            if exiting:
                order.append(p)
            elif p not in visited:
                visited.add(p)
                stack.append((p, True))
                stack.extend((q, False) for q in sorted(graph[p]) if q not in visited)
    assigned, members = {}, []
    for start in reversed(order):
        if start in assigned:
            continue
        group = len(members)
        found, stack = [], [start]
        while stack:
            p = stack.pop()
            if p in assigned:
                continue
            assigned[p] = group
            found.append(p)
            stack.extend(reverse[p])
        members.append(sorted(found))

    waiting = [set() for _ in members]
    dependents = [set() for _ in members]
    for p, deps in graph.items():
        a = assigned[p]
        for dep in deps:
            b = assigned[dep]
            if a != b:
                waiting[a].add(b)
                dependents[b].add(a)
    ready = {i for i, deps in enumerate(waiting) if not deps}
    while ready:
        following = set()
        for i in sorted(ready, key=members.__getitem__):
            yield members[i]
            for j in dependents[i]:
                waiting[j].remove(i)
                if not waiting[j]:
                    following.add(j)
        ready = following


def make_plan(sources, sizes, statuses):
    if set(sources) != set(sizes) or set(sources) != set(statuses):
        raise ValueError("Source, size and status inventories must match")
    deps, risks = resolve(sources)
    rows = [
        dict(path=path, deps=sorted(deps[path]), external=sorted(risks[path]),
             group=group, status=statuses[path], bytes=sizes[path])
        for group, batch in enumerate(components(deps)) for path in batch
    ]
    if len(rows) != len(sources):
        raise ValueError("Incomplete component traversal")
    return rows


def main():
    sources, sizes = scan()
    with STATUS.open(encoding="utf-8-sig", newline="") as stream:
        statuses = {row["Original"]: row["Status"] for row in csv.DictReader(stream)}
    rows = make_plan(sources, sizes, statuses)
    write_atomic(OUT / "plan.json", json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + "\n")
    leaves = [r for r in rows if r["status"] == "unstarted" and not r["deps"]]
    clean = [r for r in leaves if not r["external"] and r["bytes"]]
    print(f"{len(rows)} sources, {len(set(r['group'] for r in rows))} groups, "
          f"{len(leaves)} unstarted leaves, {len(clean)} nonempty with no flagged external references")


if __name__ == "__main__":
    main()
