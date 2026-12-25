# Original: settings.gradle.kts
"""Verify every migration source reference against the pinned fork revision."""
from pathlib import Path
import argparse
import csv
import re
import subprocess

BASE = "0e86d0865585e269b1a9498ce88ea579792104a1"
ROOT = Path(__file__).resolve().parents[1]


def files(*args):
    result = subprocess.check_output(["git", *args], cwd=ROOT)
    return set(result.decode("utf-8").splitlines())


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--index", action="store_true", help="Write an index of Kotlin sources and their Blood references")
args = parser.parse_args()
originals = files("ls-tree", "-r", "--name-only", BASE)
added = files("ls-files", "--cached", "--others", "--exclude-standard", "--", "blood", "progress.md")
links = {path: [] for path in originals if path.endswith(".kt")}
errors = []
for name in sorted(added):
    text = (ROOT / name).read_text(encoding="utf-8")
    refs = re.findall(r"^(?://|#|<!--) Original: ([^\s]+)", text, re.MULTILINE)
    if not refs:
        errors.append(f"{name} has no Original reference")
    for ref in refs:
        if ref in links and name.endswith(".blood") and not name.endswith("/package.blood"):
            links[ref].append(name)
        if ref not in originals:
            errors.append(f"{name} refers to missing file {ref}")
if errors:
    raise SystemExit("\n".join(errors))
print(f"Verified original references in {len(added)} files at {BASE}")

if args.index:
    index = ROOT / "web/build/blood/source-index.csv"
    index.parent.mkdir(exist_ok=True, parents=True)
    with index.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["Original", "Fork URL", "Blood files referencing this source"])
        for original, targets in sorted(links.items()):
            url = f"https://github.com/YosefLm/unciv-web/blob/{BASE}/{original}"
            writer.writerow([original, url, " | ".join(targets)])
    print(f"{sum(bool(v) for v in links.values())} of {len(links)} Kotlin files referenced. References do not imply completion.")
    print(index)
