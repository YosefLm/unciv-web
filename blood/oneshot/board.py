# Original: settings.gradle.kts
"""Refresh with check_sources.py --index and plan.py first. One row per pinned Kotlin file."""
import argparse
import csv
import json
from collections import Counter
from pathlib import Path
from plan import OUT, ROOT, STATUS, components

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--runtime", type=Path, help="runtime.csv from a successful doctor run")
args = parser.parse_args()
observations = {}
if args.runtime:
    with args.runtime.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            # A file with multiple original links cannot prove which Kotlin caller ran.
            original = row["Source references"]
            if original and " | " not in original and int(row["Screen calls"]) > 0:
                observations.setdefault(original, []).append(row["Export"])

with STATUS.open(encoding="utf-8-sig", newline="") as stream:
    index = {r["Original"]: r for r in csv.DictReader(stream)}
plan = {r["path"]: r for r in json.loads((OUT / "plan.json").read_text(encoding="utf8"))}
if plan.keys() != index.keys():
    raise ValueError("Source index and plan disagree")
done = {p for p, row in index.items() if row["Status"] == "standalone translation"}
graph = {p: set(r["deps"]) - done for p, r in plan.items() if p not in done}
users = Counter(d for deps in graph.values() for d in deps)
groups = list(components(graph))
group = {p: i for i, members in enumerate(groups) for p in members}
waves = {}
for i, members in enumerate(groups):
    prior = {group[q] for p in members for q in graph[p]} - {i}
    waves[i] = 1 + max((waves[j] for j in prior), default=0)

def priority(p):
    r = plan[p]
    # Schedule prerequisites before consumers. Prefer shared, small, low-risk work.
    return (waves[group[p]], len(groups[group[p]]) > 1, not users[p],
            p.startswith("tests/"), bool(r["external"]), len(graph[p]),
            r["bytes"] // 1024, -users[p], r["bytes"], p)

order = sorted(graph, key=priority) + sorted(done)
rank = {p: i for i, p in enumerate(order, 1)}
counts = Counter()
with (ROOT / "blood-draft-builds.csv").open(encoding="utf-8-sig", newline="") as stream:
    compiled = {row["File"] for row in csv.DictReader(stream) if row["Status"] == "New draft built"}
# An independent package check covers functions unreachable from main.
checks = {}
report = ROOT / "web/build/draft-checks/results.csv"
if report.exists():
    with report.open(encoding="utf-8-sig", newline="") as stream:
        for result in csv.DictReader(stream):
            folder = ROOT / "blood/drafts" / result["Package"]
            log = report.parent / (result["Package"] + ".log")
            if log.is_file() and folder.is_dir() and all(
                f.stat().st_mtime_ns <= log.stat().st_mtime_ns for f in folder.glob("*.blood")
            ):
                checks[result["Source"]] = result["CompilerCheck"]
drafts = set()
for manifest in (ROOT / "blood/drafts").glob("*/package.blood"):
    source = manifest.read_text(encoding="utf-8-sig").splitlines()[0].removeprefix("// Original: ")
    if source in compiled or Path(source).name in compiled:
        drafts.add(source)
if len(drafts) != len(compiled) or not drafts <= index.keys() or drafts & done:
    raise ValueError("Compiled draft ledger does not match the Kotlin inventory")
with (ROOT / "blood-progress.csv").open("w", encoding="utf-8-sig", newline="") as stream:
    writer = csv.writer(stream)
    writer.writerow(["Rank", "Queue", "File", "Used by open files", "Open deps", "Bytes",
                     "Status", "Screen exports (single source)", "Candidate", "External refs", "Wave", "Cycle size",
                     "Open prerequisite ranks", "Cycle peer ranks", "Source", "Fork URL", "Blood files", "Draft compiler check"])
    for p in order:
        r, info = plan[p], index[p]
        deps = graph.get(p, set())
        peers = {q for q in deps if group[q] == group[p]}
        size = len(groups[group[p]]) if p in graph else 0
        state = ("Standalone" if p in done else "Compiled draft" if p in drafts else "Empty" if not r["bytes"] else
                 "Waiting" if deps - peers else "Cycle" if peers else
                 "Review external" if r["external"] else "Ready")
        counts[state] += 1
        refs = info["Blood files referencing this source"]
        def ranks(paths):
            return " ".join(f"#{n}" for n in sorted(rank[q] for q in paths))
        writer.writerow([rank[p], state, Path(p).name, users[p], len(deps), r["bytes"],
                         info["Status"], " | ".join(observations.get(p, [])), "Yes" if "candidate_suite/" in refs else "",
                         len(r["external"]), waves.get(group.get(p), ""), size if size > 1 else "",
                         ranks(deps - peers), ranks(peers), p, info["Fork URL"], refs, checks.get(p, "pending") if p in drafts else ""])
print(len(order), "files", dict(counts))


