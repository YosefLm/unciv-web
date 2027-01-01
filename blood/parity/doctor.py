# Original: web/validation/quickstart/run.cjs
"""Run the full visual route and audit calls made before synthetic route probes."""
import argparse
import csv
import json
import os
from pathlib import Path
import re
import subprocess

import verify

ROOT = Path(__file__).resolve().parents[2]

# stage.mjs initializes the two cached angles as soon as the shim loads.
# These calls precede the route, even when no map is ever displayed.
BOOTSTRAP_CALLS = {("hex", "hex_world_angle"): 2}


def audit(out, required=()):
    usage = json.loads((out / "port/screen-usage.json").read_text())
    total = json.loads((out / "port/blood-usage.json").read_text())
    baseline = json.loads((ROOT / "tools/blood-abi/baseline.json").read_text())
    definitions = {}
    for file in sorted((ROOT / "blood").glob("*/*.blood")):
        source = file.read_text(encoding="utf8")
        originals = re.findall(r"^// Original: (\S+\.kt)$", source, re.M)
        for symbol in re.findall(r'@export\("([^"]+)"', source):
            definitions[symbol] = (file.relative_to(ROOT).as_posix(), " | ".join(originals))
    observed = set()
    rows = []
    for module, spec in baseline.items():
        for entry in spec["exports"]:
            name = entry["name"]
            if name.startswith(("__", "blood_")):
                continue
            count = usage.get(module, {}).get(name)
            final = total.get(module, {}).get(name)
            if type(count) is not int or type(final) is not int or not 0 <= count <= final < 2**53:
                raise ValueError(f"Missing or invalid counters for {module}.{name}")
            startup = min(count, BOOTSTRAP_CALLS.get((module, name), 0))
            screen_calls = count - startup
            if screen_calls:
                observed.add(name)
            rows.append((module, name, screen_calls, final - count,
                         "Observed" if screen_calls else "Unobserved", *definitions[name], startup))
    report = out / "runtime.csv"
    with report.open("w", newline="", encoding="utf-8-sig") as stream:
        writer = csv.writer(stream)
        writer.writerow(["Module", "Export", "Screen calls", "Calls after screens", "Status",
                         "Implementation", "Source references", "Shim startup calls"])
        writer.writerows(rows)
    print(f"{len(observed)}/{len(rows)} exports observed during screen route. {report}")
    missing = set(required) - observed
    if missing:
        raise SystemExit("No screen calls for " + ", ".join(sorted(missing)))
    return rows


REQUIRED = ["update_key_mix", "glyph_left", "hex_column", "hex_row", "identifiers_with_hash"]


def screen_report(out):
    # Called only after both decoded-pixel and encoded-byte comparisons pass.
    # verify.main checks the required route files. Reject additional PNGs here
    # because the decoded-pixel comparator never inspected those captures.
    captures = {}
    for label in ("original", "repeat", "port"):
        captures[label] = {p.name for p in (out / label).glob("*.png") if p.name != "latest.png"}
    names = captures["original"]
    if len(names) != 20 or any(files != names for files in captures.values()):
        raise ValueError("Expected the same 20 screen captures in original, repeat and port")
    rows = []
    for name in sorted(names):
        file = out / "original" / name
        data = file.read_bytes()
        if any((out / label / name).read_bytes() != data for label in ("repeat", "port")):
            raise ValueError(f"Different PNG bytes for {name}")
        rows.append([file.stem, "Yes", "Yes", "100%", verify.sha256(data).hexdigest()])
    with (out / "screens.csv").open("w", newline="", encoding="utf-8-sig") as stream:
        writer = csv.writer(stream)
        writer.writerow(["Screen", "Repeat PNG identical", "Port PNG identical", "RGBA match", "PNG SHA256"])
        writer.writerows(rows)
    return len(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--require", action="append", default=[], help="Require a screen call to this export")
    args = parser.parse_args()
    os.environ.update(BLOOD_WORLD="1", BLOOD_OPTIONS="1")
    subprocess.run(["node", "tools/blood-abi/check.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "blood/stage.mjs"], cwd=ROOT, check=True)
    out = verify.main()
    screen_count = screen_report(out)
    audit(out, REQUIRED + args.require)
    print(f"PASS: {screen_count} screens matched exactly in decoded pixels and PNG bytes, including repeat control.")


if __name__ == "__main__":
    main()

