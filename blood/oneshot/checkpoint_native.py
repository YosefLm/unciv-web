# Original: tests/build.gradle.kts
"""Windows native checkpoint. Read the package inventory without executing shell scripts."""
from pathlib import Path
import os, subprocess, re, concurrent.futures
root=Path(__file__).resolve().parents[2]
import sys
out=root/'web/build'/('checkpoint'+str(int(sys.argv[1]) if len(sys.argv)>1 else 121))
out.mkdir(exist_ok=True,parents=True)
env=dict(os.environ,BLOOD_CC=str(root/'web/build/llvm-win/bin/clang.exe'),BLOOD_NO_VERDICT_CACHE='1')
packages=re.search('for pkg in (.*?); do',(root/'blood/test.sh').read_text()).group(1).split()
def test(pkg):
    path=root/'blood'/pkg
    count=sum(len(re.findall('^test "',f.read_text(encoding='utf8'),re.M)) for f in path.glob('*.blood'))
    namespace='mods' if pkg=='mod_constants' else pkg
    r=subprocess.run([root/'web/build/blood-win/bin/blood.exe','test','-k',namespace+'.'],cwd=path,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    (out/(pkg+'.log')).write_bytes(r.stdout)
    ok=r.returncode==0 and count and f'picked={count} executed={count} passed={count} failed=0 skipped=0 refused=0' in r.stdout.decode(errors='replace')
    print(pkg,count,'PASS' if ok else 'FAIL',flush=True)
    return ok
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    results=list(pool.map(test,packages))
raise SystemExit(int(not all(results)))

