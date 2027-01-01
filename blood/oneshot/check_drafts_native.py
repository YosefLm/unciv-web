# Original: settings.gradle.kts
"""Check each standalone draft with the Windows compiler. Never execute the drafts."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
import csv, subprocess, os
root = Path(__file__).resolve().parents[2]
build = root / 'web/build'
out = build / 'draft-checks'
out.mkdir(exist_ok=True)
with (root/'blood-progress.csv').open(encoding='utf-8-sig') as stream:
    expected = {row['Source'] for row in csv.DictReader(stream) if row['Queue']=='Compiled draft'}
packages = {}
for manifest in (root/'blood/drafts').glob('*/package.blood'):
    source = manifest.read_text(encoding='utf-8-sig').splitlines()[0].removeprefix('// Original: ')
    if source not in expected: continue
    if source in packages: raise ValueError(source)
    packages[source] = manifest.parent
if set(packages) != expected: raise ValueError(expected-set(packages))
def check(source):
    folder = packages[source]
    log = out/(folder.name+'.log')
    with log.open('wb') as stream:
        try:
            result = subprocess.run([build/'blood-win/bin/blood.exe','check'], cwd=folder,
                env=dict(os.environ, BLOOD_CC=str(build/'llvm-win/bin/clang.exe')),
                stdout=stream, stderr=subprocess.STDOUT, timeout=120)
            status = 'pass' if result.returncode == 0 else 'fail'
        except subprocess.TimeoutExpired:
            status = 'timeout'
    return source, folder.name, status

if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--retry',action='store_true',help='Recheck missing and failed results')
    args = parser.parse_args()
    report = out/'results.csv'
    passed = {}
    if args.retry and report.exists():
        with report.open(encoding='utf8') as stream:
            for row in csv.DictReader(stream):
                source = row['Source']
                if source in packages and row['CompilerCheck']=='pass' and row['Package']==packages[source].name:
                    log = out/(packages[source].name+'.log')
                    if log.exists() and all(f.stat().st_mtime_ns <= log.stat().st_mtime_ns for f in packages[source].glob('*.blood')):
                        passed[source] = (source, row['Package'], 'pass')
    failures = 0
    temp = out/'checking.csv'
    with temp.open('w',encoding='utf8',newline='') as stream, ThreadPoolExecutor(3) as pool:
        writer = csv.writer(stream)
        writer.writerow(['Source','Package','CompilerCheck'])
        writer.writerows(passed.values())
        for job in as_completed([pool.submit(check,s) for s in sorted(packages.keys()-passed.keys())]):
            row = job.result()
            writer.writerow(row)
            stream.flush()
            if row[-1] != 'pass':
                failures += 1
                print(row,flush=True)
    temp.replace(report)
    print(len(packages), 'checked,', failures, 'failed')
    raise SystemExit(int(failures != 0))

