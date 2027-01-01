# Original: settings.gradle.kts
"""Build candidate code through its sample callers without executing them."""
import csv, os, re, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
out = root / "web/build/draft-builds"
out.mkdir(parents=True, exist_ok=True)
compiler = root / "web/build/blood-win/bin/blood.exe"
env = dict(os.environ, BLOOD_CC=str(root / "web/build/llvm-win/bin/clang.exe"))
for name in sys.argv[1:]:
    if not re.fullmatch(r"[A-Za-z0-9_]+", name):
        raise ValueError(name)
    source, = (root / "blood/candidate_suite").glob(name + "-*")
    work = out / name
    work.mkdir(exist_ok=True)
    for file in ["candidate.blood", "package.blood"]:
        (work / file).write_bytes((source / file).read_bytes())
    code = (source / "contract_tests.blood").read_text(encoding="utf8")
    calls = []
    def caller(match):
        symbol = "sample_" + str(len(calls))
        calls.append(symbol + "()")
        return "fn " + symbol + "() {"
    code = re.sub(r'^test "[^"]+"\s*\{', caller, code, flags=re.M)
    if not calls:
        raise ValueError(name)
    (work / "entry.blood").write_text(code + "\npub fn main() {\n" + "\n".join(calls) + "\n}\n", encoding="utf8")
    result = subprocess.run([compiler,"build","candidate.main","-o",work / "draft.exe"],cwd=work,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    (work / "build.log").write_bytes(result.stdout)
    print(name, result.returncode, result.stdout.decode(errors="replace")[:240],flush=True)
    if result.returncode:
        sys.exit(result.returncode)
