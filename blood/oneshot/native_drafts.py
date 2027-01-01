# Original: settings.gradle.kts
"""Build native drafts and record only successful compilations."""
from pathlib import Path
import csv, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
root = Path(__file__).resolve().parents[2]
out = root / 'web/build'
ledger = root / 'blood-draft-builds.csv'
with ledger.open(encoding='utf-8-sig') as stream:
    rows = {row['File']:row for row in csv.DictReader(stream)}
# Basenames are ambiguous for validation launchers and event classes.
with (root/'blood-progress.csv').open(encoding='utf-8-sig') as inventory:
    from collections import Counter
    counts = Counter(row['File'] for row in csv.DictReader(inventory))
for manifest in (root/'blood/drafts').glob('*/package.blood'):
    source = manifest.read_text(encoding='utf-8-sig').splitlines()[0].removeprefix('// Original: ')
    leaf = Path(source).name
    if counts[leaf] > 1 and leaf in rows and rows[leaf]['Status'] == 'New draft built':
        matches = [p for p in (root/'blood/drafts').glob('*/package.blood') if p.read_text(encoding='utf-8-sig').splitlines()[0].endswith('/'+leaf)]
        if len(matches) != 1:
            raise ValueError(f'Ambiguous legacy draft record: {leaf}')
        rows[source] = dict(rows.pop(leaf), File=source)
def build(folder):
    entry = folder/'package.blood'
    source = entry.read_text(encoding='utf-8-sig').splitlines()[0].removeprefix('// Original: ')
    name = source if counts[Path(source).name] > 1 else Path(source).name
    env = dict(os.environ, BLOOD_CC=str(out/'llvm-win/bin/clang.exe'))
    run = subprocess.run([out/'blood-win/bin/blood.exe','build','-o',out/(folder.name+'.exe')],cwd=folder,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    (out/(folder.name+'.log')).write_bytes(run.stdout)
    print(name,run.returncode,run.stdout.decode(errors='replace')[:220] if run.returncode else '',flush=True)
    return name,run.returncode
folders = [p for p in (root/'blood/drafts').iterdir() if p.is_dir() and p.name in sys.argv[1:]]
if len(folders)!=len(sys.argv)-1: raise ValueError('Unknown or duplicate draft')
failed=False
with ThreadPoolExecutor(4) as pool:
    for name,code in pool.map(build,folders):
        if code:
            failed=True
            rows.pop(name,None)
        else:
            rows[name]=dict(File=name,Status='New draft built',Runtime='Unverified')
with ledger.open('w',newline='',encoding='utf8') as stream:
    writer=csv.DictWriter(stream,fieldnames=['File','Status','Runtime'])
    writer.writeheader()
    writer.writerows(rows.values())
sys.exit(int(failed))

