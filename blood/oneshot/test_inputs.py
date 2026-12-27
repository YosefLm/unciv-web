# Original: tests/build.gradle.kts
"""Collect the pinned Kotlin suites and their Blood ports. A reference is not a pass."""
import csv
import json
from pathlib import Path
from collections import defaultdict
from plan import ROOT, OUT, SRC, write_atomic

def main():
    plan = json.loads((OUT / 'plan.json').read_text(encoding='utf8'))
    refs = defaultdict(set)
    suites = defaultdict(list)
    with (ROOT / 'web/build/blood/test-index.csv').open(encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            suites[r['Original']].append(r)
    for row in plan:
        if row['path'] in suites:
            for d in row['deps']:
                refs[d].add(row['path'])
    manifest = {}
    for row in plan:
        source = row['path']
        name = Path(source).stem
        files = refs[source] | {s for s in suites if Path(s).stem in {name+'Test',name+'Tests',name}}
        entries = []
        for s in sorted(files, key=lambda x:(not Path(x).stem.startswith(name),x)):
            entries.append(s)
            for r in suites[s]:
                for t in r['Blood test'].split(' | '):
                    path = t.split('#')[0]
                    if path and path not in entries:
                        entries.append(path)
        manifest[source] = entries
    write_atomic(OUT / 'test-inputs.json',json.dumps(manifest,indent=2))
    print('Test input links for',sum(bool(v) for v in manifest.values()),'files')
if __name__ == '__main__':
    main()
