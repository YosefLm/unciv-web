"""Run independent JVM and generated-JS cases. All outputs are under build/."""
import argparse
import os
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

here = Path(__file__).resolve().parent
repo = here.parents[2]
out = here / "build"
out.mkdir(exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("--gradle", default=shutil.which("gradle"))
parser.add_argument("--stock", type=Path, default=repo.parent / "teavm-vanilla")
parser.add_argument("--fork", type=Path, default=repo.parent / "teavm-unciv")
parser.add_argument("--targets", nargs="+", choices=["jvm","stock","fork"], default=["jvm","stock","fork"])
parser.add_argument("--cases", nargs="+", type=int, choices=range(1,48), default=list(range(1,48)))
args = parser.parse_args()
sources = [p for i in sorted(set(args.cases)) if i <= 44
           for p in sorted(here.glob(f"{i:02}-*/Case{i:02}*.java"))]
ids = [p.stem[4:] for p in sources]
suites = {n: next(here.glob(f"{n}-*/suite.txt")).read_text().strip() for n in (45,46,47)}
tests = {n: s for n, s in suites.items() if n in args.cases}
classes = out / "classes"
classes.mkdir(exist_ok=True)
cache = Path(os.environ.get("GRADLE_USER_HOME", Path.home()/".gradle")) / "caches/modules-2/files-2.1/org.jetbrains.kotlin"
cp = [str(classes)]
if "40" in ids:
    for module in ["kotlin-stdlib","kotlin-reflect"]:
        jar = next((cache/module/"2.4.20").glob(f"*/{module}-2.4.20.jar"), None)
        if not jar:
            sys.exit("Resolve the web project's Kotlin 2.4.20 dependencies first.")
        cp.append(str(jar))
cp = os.pathsep.join(cp)
if ids:
    subprocess.run(["javac","-encoding","UTF-8","--release","17","-cp",cp,"-d",classes,*sources],check=True)

def execute(cmd, log, marker):
    try:
        p = subprocess.run(cmd, capture_output=True,timeout=16)
        text = (p.stdout + p.stderr).decode(errors="replace")
        ok = not p.returncode and marker in text.splitlines()
    except subprocess.TimeoutExpired:
        text, ok = "TIMEOUT", False
    log.write_text(text, encoding="utf8")
    return "PASS" if ok else "FAIL"

def gradle(cmd, log):
    if not args.gradle:
        sys.exit("Provide --gradle path to Gradle 9.6.1")
    with log.open("w",encoding="utf8") as f:
        return subprocess.run([args.gradle,*cmd,"--max-workers=2","--no-daemon","--console=plain","--continue"],
            cwd=repo,stdout=f,stderr=subprocess.STDOUT).returncode

def parse_probe(text, name):
    # Gradle can print a task again with FAILED after its diagnostics.
    pattern = r"^> Task :web:probe" + re.escape(name) + r"(?= |$)([^\n]*)(.*?)(?=^> Task |\Z)"
    blocks = list(re.finditer(pattern, text, re.M | re.S))
    output = "".join(m[0].split("\nFAILURE:")[0] for m in blocks)
    failed_task = not blocks or any("FAILED" in m[1] for m in blocks)
    diagnostic = re.search(r"^(?:Class|Method|Field) .*?was not found",output,re.M)
    return failed_task, diagnostic, output

failed = False
def record(target, n, status, detail=""):
    global failed
    failed |= status != "PASS"
    (out/target/f"Case{n}.result").write_text(status+"\n"+detail.strip()+"\n",encoding="utf8")
    print(target, n, status, detail[:120], flush=True)

for target in args.targets:
    folder = out/target
    folder.mkdir(exist_ok=True)
    if target == "jvm":
        for n in ids:
            record(target,n,execute(["java","-cp",cp,"Case"+n],folder/f"Case{n}.log","PASS:Case"+n))
        continue
    source = getattr(args,target).resolve()
    sha = subprocess.check_output(["git","-C",source,"rev-parse","HEAD"],text=True).strip()
    (folder/"revision").write_text(sha)
    if ids:
        log = folder/"gradle.log"
        rc = gradle(["-Pweb",f"-PteavmPath={source.as_posix()}","-PteavmVersion=0.18.0",
            "-PwebCompilerInProcess=true","-Dorg.gradle.jvmargs=-Xmx8192m -XX:MaxMetaspaceSize=1g",
            "-Pkotlin.compiler.execution.strategy=in-process","-I",str(here/"matrix.gradle"),
            f"-PprobeVariant={target}","-PprobeCases="+",".join(ids),":web:blockerMatrix"],log)
        text = log.read_text(encoding="utf8",errors="replace")
        for n in ids:
            name = "Case"+n
            failed_task, diagnostic, output = parse_probe(text, name)
            js = folder/name/"case.js"
            (folder/(name+".compile.log")).write_text(output[:4000],encoding="utf8")
            if failed_task or not js.is_file() or not js.stat().st_size:
                record(target,n,"MISSING" if diagnostic else "BUILD ERROR",diagnostic[0] if diagnostic else "See gradle.log")
            else:
                record(target,n,execute(["node",here/"check.cjs",js,name],folder/(name+".log"),"PASS:"+name))
        if rc and " FAILED" not in text:
            sys.exit(f"Unexpected Gradle failure in {log}")
    if tests:
        log = folder/"compiler.log"
        gradle(["-p",str(source),"-I",str(here/"compiler.gradle"),f"-PcaseRoot={here.as_posix()}",":core:test",
            *[item for suite in tests.values() for item in ["--tests",suite]]],log)
        for n,suite in tests.items():
            xml = source/"core/build/test-results/test"/f"TEST-{suite}.xml"
            if not xml.exists() or not re.search(r"^> Task :core:test(?: |$)",log.read_text(errors="replace"),re.M):
                record(target,n,"BUILD ERROR","See compiler.log")
                continue
            tree = ET.parse(xml).getroot()
            errors = [e.get("message","") for e in tree.iter() if e.tag in ("error","failure")]
            ok = int(tree.get("tests")) > 0 and not errors and tree.get("skipped") == "0"
            shutil.copyfile(xml,folder/f"Case{n}.xml")
            record(target,n,"PASS" if ok else "FAIL",errors[0] if errors else tree.get("tests")+" tests")
sys.exit(int(failed))
