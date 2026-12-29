# Original: core/src/com/unciv/Constants.kt
# Original: settings.gradle.kts
"""Measure PSI lowering separately from full file or runtime parity."""
from collections import Counter, defaultdict
import re, json, subprocess, time, zipfile, io
from plan import BASE, OUT, ROOT, run_index, write_atomic

from lowering import RULES

WORK = OUT / 'converter'

def scan():
    src = WORK / 'source'
    plan = json.loads((OUT / 'plan.json').read_text())
    paths = [j['path'] for j in sorted(plan, key=lambda j:(j['group'], j['path']))]
    data = subprocess.check_output(['git','archive','--format=zip',BASE,'--','*.kt'], cwd=ROOT)
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if set(paths) != {f.filename for f in archive.infolist() if not f.is_dir()} or len(paths)!=850:
            raise ValueError('Pinned inventory mismatch')
        archive.extractall(src)
    rows = defaultdict(list)
    for row in run_index(src,paths,'--converter').splitlines():
        path,line,kind,name,value = row.split('\t')
        rows[path].append((int(line),kind,name,value))
    return paths,rows

def repeated_shape(kind, line):
    # Scheduling heuristic only. PSI and compiler checks remain authoritative.
    if kind not in ('Property','FunctionExpression','FunctionBlock'): return None
    text=line.split('//',1)[0].strip()
    operator=re.search(r'\boperator\s+fun\s+(\w+)',text)
    if operator: return kind,'operator',operator[1]
    if '=' not in text: return None
    lhs,rhs=text.split('=',1)
    rhs=rhs.strip()
    factory=re.match(r'(\w+)\s*(?:<[^>]+>)?\s*\(',rhs)
    if factory: return kind,'call',factory[1]
    if re.fullmatch(r'(true|false|-?[0-9]+[fF]?|"[^"$]*")',rhs):
        return kind,'literal','str' if rhs.startswith('"') else 'bool' if rhs.isalpha() else 'number'
    if re.fullmatch(r'\w+\.\w+',rhs): return kind,'member'
    if re.fullmatch(r'\w+\s*[+*/-]\s*\w+',rhs):
        return kind,'binary',re.search(r'[+*/-]',rhs)[0]
    return None

def blockers(paths,rows,rules):
    groups = defaultdict(list)
    repeated = defaultdict(list)
    route_jobs = []
    for path in paths:
        if not path.startswith('core/src/'): continue
        lines = (WORK/'source'/path).read_text(encoding='utf-8-sig').splitlines()
        for line,kind,name,_ in rows[path]:
            if kind in rules or not name: continue
            shape = (kind,lines[line-1].strip().split(' ',1)[0][:30])
            groups[shape].append(dict(path=path,kind=kind,line=line,source='\n'.join(lines[line-1:line+15])))
            # Prioritize unresolved logic adjacent to the live route and noise bindings.
            # Keep one record per real declaration, including less common getter shapes.
            if (path.endswith(('/RouteNode.kt','/PrioritizedNode.kt','/PathingMap.kt','/PathingMapAStarPathfinder.kt',
                              '/PathingMapCache.kt','/TileMap.kt','/UnitMovement.kt',
                              '/UniqueType.kt','/UniqueTarget.kt','/TileImprovement.kt','/MapParameters.kt','/Tile.kt',
                              '/MapGenerationRandomness.kt','/MapLandmassGenerator.kt'))
                    and kind in ('FunctionExpression','FunctionBlock','Property')
                    and not (path.endswith('/RouteNode.kt') and name in {
                        'initialized','moveSinceStoppable','moveUsedThisTurn','parentClockDir',
                        'turns','endTurnWithoutMoreDamage','damagingTiles'})):
                route_jobs.append(groups[shape][-1])
            syntax=repeated_shape(kind,lines[line-1])
            if syntax: repeated[syntax].append(groups[shape][-1])
    jobs = [entries[0] for entries in sorted(groups.values(),key=len,reverse=True) if len(entries)>1]
    for entries in sorted(repeated.values(),key=len,reverse=True):
        if len(entries)<2: continue
        example=next((e for e in entries if e not in jobs),None)
        if example: jobs.append(example)
    # Retain the exact existing JSON objects so digest-based assignments stay stable.
    seen=set()
    ordered=[]
    for job in route_jobs+jobs:
        key=job['path'],job['line']
        if key not in seen:
            ordered.append(job)
            seen.add(key)
    jobs=ordered
    write_atomic(WORK/'blockers.json',json.dumps(jobs,indent=2))

def constant(template,kind,name,value):
    if kind=='IntMatrix':
        rows=value.split(';')
        if len({len(r.split(',')) for r in rows})!=1:
            raise ValueError('Ragged integer matrix')
        value=','.join(rows)
    if kind in ('IntArray','IntMatrix'):
        entries=value.split(',')
        if not all(re.fullmatch(r'-?[0-9]+',v) and -2147483648<=int(v)<=2147483647 for v in entries):
            raise ValueError('Invalid i32 array payload')
        value=', '.join(entries)
        template=template.replace('$size',str(len(entries)))
    if kind in ('Long','Float'): value=value.rstrip('LfF')
    if kind=='Float' and '.' not in value: value+='.0'
    return template.replace('$name',name).replace('$value',value),value

def declarations(sources, matrices):
    result={source:{} for source in sources}
    for row in run_index(ROOT,sources,'--converter').splitlines():
        path,_,kind,name,value=row.split('\t')
        if kind not in RULES or kind=='Enum': continue
        key=re.sub('([a-z0-9])([A-Z])',r'\1_\2',name).upper()
        if key in result[path]:
            raise ValueError(f'Ambiguous declaration {path} {key}')
        if kind=='IntMatrix':
            matrices[path,key]=[list(map(int,row.split(','))) for row in value.split(';')]
        result[path][key]=constant(RULES[kind],kind,key,value)[0]
    return result

def emit(paths,rows,rules):
    code = ['namespace converted']
    hits = Counter()
    missed = Counter()
    for i,path in enumerate(paths):
        for j,(line,kind,name,value) in enumerate(rows[path]):
            if kind not in rules:
                missed[kind]+=1
                continue
            hits[path]+=1
            key = f'K{i}_{j}_{name}'
            template = rules[kind].replace('$name',key)
            code.append(f'// Original: {path}\n// Kotlin line {line}')
            if kind in ('IntArray','IntMatrix'):
                declaration,_=constant(template,kind,key,value)
                code.extend([declaration,f'test "check_{key}" {{'])
                code.extend(f' assert {key}[{index}] == {v}' for index,v in enumerate(value.replace(';',',').split(',')))
                code.append('}')
            elif kind=='Enum':
                tags=value.split(',')
                code.extend(['@derive(std.Eq)',template.replace('$entries',value),f'test "check_{key}" {{'])
                for index,tag in enumerate(tags):
                    code.append(f' let item{index}: {key} = .{tag}\n assert item{index} == .{tag}')
                    if index: code.append(f' assert item{index} != .{tags[index-1]}')
                code.append('}')
            else:
                declaration,value=constant(template,kind,key,value)
                code.extend([declaration,f'test "check_{key}" {{ assert {key} == {value} }}'])
    return '\n'.join(code)+'\n',dict(inputs=len(paths),emitted=sum(hits.values()),touched=len(hits),
        blockers=missed.most_common(),perFile={p:hits[p] for p in paths})

def benchmark():
    start=time.monotonic()
    paths,rows=scan()
    rules=RULES
    blockers(paths,rows,rules)
    print('PSI scan seconds',round(time.monotonic()-start,2),flush=True)
    for selection in ([p for p in paths if p.startswith('core/src/')][:100],paths):
        package=WORK/str(len(selection))
        package.mkdir(exist_ok=True)
        code,report=emit(selection,rows,rules)
        write_atomic(package/'package.blood','// Original: settings.gradle.kts\nPackage { name: "converted", caps: [] }\n')
        write_atomic(package/'converted.blood',code)
        report['passed']=False
        write_atomic(package/'report.json',json.dumps(report,indent=2))
        print({k:v for k,v in report.items() if k not in ('perFile','passed')},flush=True)
        if not report['emitted']: raise ValueError('No generated declarations')
        for engine in ('vm','native'):
            cmd=['wsl','-d','Ubuntu-24.04','--','env','BLOOD_NO_VERDICT_CACHE=1','BLOOD_CC=clang-18','/opt/unciv-tools/blood','test']
            if engine=='vm': cmd+=['--engine','vm']
            result=subprocess.run(cmd,cwd=package,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
            (package/(engine+'.log')).write_bytes(result.stdout)
            result.check_returncode()
            if f"executed={report['emitted']} passed={report['emitted']} failed=0 skipped=0 refused=0".encode() not in result.stdout:
                raise RuntimeError('Incomplete converter tests')
            print(engine,result.stdout.decode().strip()[-130:],flush=True)
        report['passed']=True
        write_atomic(package/'report.json',json.dumps(report,indent=2))

if __name__=='__main__':
    benchmark()
