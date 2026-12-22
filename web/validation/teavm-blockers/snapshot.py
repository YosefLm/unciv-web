"""Refresh reports after a complete run. Refuse partial/mismatched inputs."""
from pathlib import Path
import json
import re
import sys

root = Path(__file__).resolve().parent
out = root/'build'
refs = {t: (out/t/'revision').read_text().strip() for t in ('stock','fork')}
header = (root/'README.md').read_text(encoding='utf8').split('## Results')[0]
for target, sha in refs.items():
    if not any(line.startswith('| '+target.title()+' |') and sha in line for line in header.splitlines()):
        sys.exit(f'Check the pinned {target} revision before refreshing the report')
targets = ('jvm','stock','fork')
browser = json.loads((out/'browser.json').read_text(encoding='utf8'))
if browser['revisions'] != refs:
    sys.exit('Browser results use different revisions')
chrome = re.search(r'HeadlessChrome/(\d+)', browser['browser'])[1]
columns = '| JVM | Stock JS (Node) | Fork JS (Node) | Stock Chrome | Fork Chrome |'
divider = '|---|---|---|---|---|---|'
labels = {'PASS':'Pass','FAIL':'Fail','MISSING':'Missing API'}
groups = {heading: [] for heading in (
    'Fork runtime failures', 'Fork compilation blocked', 'Stock runtime failures',
    'Stock compilation blocked', 'Both pass', 'Compiler suites')}

evidence = {}
for i in range(1,48):
    n = f'{i:02}'
    directory = next(root.glob(n+'-*'))
    doc = directory/'case.md'
    notes = doc.read_text(encoding='utf8').split('## Validation snapshot')[0].strip()
    title = re.sub(r'^# (?:\d+ — )?', '', notes.splitlines()[0]).replace('`','')
    title = title.replace('Thread subclass.setContextClassLoader','Worker.setContextClassLoader')
    lines = [notes, '', '## Validation snapshot', '',
             'Tested against the [pinned toolchains](../README.md#reproduction) in this report.', '',
             '| Probe '+columns if i < 45 else '| Probe | JVM | Stock compiler | Fork compiler | Stock Chrome | Fork Chrome |', divider]
    findings = []
    for code in ([n,n+'b'] if i in (12,13) else [n]):
        probe = 'Case'+code
        src = probe+'.java' if i < 45 else ('Case45Test.java' if i == 45 else 'suite.txt')
        assert (directory/src).exists()
        summary = []
        for target in targets:
            if target == 'jvm' and i >= 45:
                summary.append('—')
                continue
            base = out/target/probe
            result = base.with_suffix('.result').read_text(encoding='utf8').splitlines()
            state = result[0]
            detail = result[1] if len(result) > 1 else ''
            if state not in labels:
                sys.exit(f'Unresolved harness error: {target} {code}')
            if i < 45 and state != 'MISSING':
                raw = base.with_suffix('.log').read_text(encoding='utf8')
                if state == 'PASS':
                    assert 'PASS:'+probe in raw.splitlines()
                else:
                    detail = re.sub(r'^<ref \*\d+> ', '', raw.splitlines()[0])
                    if i == 39: detail += ' in Matcher.processReplacement'
                    if i == 35: detail += ' in String.getChars during Path normalization'
                    frame = re.search(r'at Case13_main .*case.js:(\d+):', raw)
                    if i == 13 and frame:
                        line = int(frame[1])
                        js = (base/'case.js').read_text(encoding='utf8').splitlines()
                        if 'new jl_UnsupportedOperationException' in js[line-2]:
                            detail = 'UnsupportedOperationException while reading DOS attributes'
            if state != 'PASS':
                findings.append(f'- **{target.title()} {code}**  `{detail.replace(chr(96), "")}`')
            evidence.setdefault(code,{})[target] = dict(status=state, detail=detail)
            summary.append(labels[state] if i < 45 or state != 'PASS' else 'Pass ('+detail.split()[0]+')')
        for t in ('stock','fork'):
            if i >= 45:
                summary.append('N/A')
                continue
            item = browser['cases'][code][t]
            state = item['status']
            if (state == 'BLOCKED') != (evidence[code][t]['status'] == 'MISSING'):
                sys.exit(f'Rerun browser.cjs for {t} {code}')
            evidence[code][t+'_browser'] = item
            summary.append('Compile blocked' if state == 'BLOCKED' else labels[state])
            if state == 'FAIL':
                findings.append(f"- **Chrome {chrome}, {t} {code}**  `{item['detail']}`")
        lines.append('| ['+src+']('+src+') | '+' | '.join(summary)+' |')
        if i >= 45:
            group = 'Compiler suites'
        else:
            group = 'Both pass'
            for target in ('fork', 'stock'):
                states = {evidence[code][key]['status'] for key in (target, target+'_browser')}
                if 'FAIL' in states or 'MISSING' in states:
                    group = target.title()+(' runtime failures' if 'FAIL' in states else ' compilation blocked')
                    break
        label = {'12b': 'UUID getters (supplemental)', '13b': 'DOS attribute view (supplemental)'}.get(code, title)
        groups[group].append('| ['+code+' - '+label+']('+directory.name+'/case.md) | '+' | '.join(summary)+' |')
    if findings:
        lines.extend(['',*findings])
    if i >= 45:
        lines += ['', 'Browser testing is inapplicable. This JUnit suite exercises the compiler and produces no browser program.']
    else:
        lines += ['', f'Headless Chrome {chrome} runs each compiled case in a fresh page. Compile blocked means TeaVM emitted no runnable JavaScript.']
    lines += ['', '## How to reproduce', '', 'From the Unciv root with the [setup described here](../README.md#reproduction), run', '',
              '```powershell', f'python web/validation/teavm-blockers/run.py --cases {i}', '```', '']
    if i < 45:
        lines += ['The JVM and each generated JavaScript program must finish successfully and print their own '+
                  f'`PASS:Case{n}` marker'+(' (with a trailing `b` for the supplemental probe).' if i in (12,13) else '.'),
                  'After a full build, run `node web/validation/teavm-blockers/browser.cjs` from the repository root to repeat the Chrome checks, including this case.']
    else:
        suite = (directory/'suite.txt').read_text().strip()
        lines += [f'The runner selects `{suite}` in both compiler checkouts. Results come from the JUnit XML. No separate JVM reference applies.']
        if i > 45:
            lines += ['', 'The executable fixtures live in the pinned TeaVM checkout. [Open the JUnit source](https://github.com/konsoletyper/teavm/blob/'+refs['stock']+'/core/src/test/java/'+suite.replace('.','/')+'.java).']
    doc.write_text('\n'.join(lines)+'\n',encoding='utf8')
index = root/'README.md'
intro = index.read_text(encoding='utf8').split('## Results')[0].strip()
totals = []
for t, name in zip(targets, ('JVM', 'Stock TeaVM', 'Refreshed fork')):
    states = [v[t]['status'] for k,v in evidence.items() if k.isdigit() and t in v]
    totals.append(f"{name} passed **{states.count('PASS')}/{len(states)}**.")
for t in ('stock','fork'):
    states = [v[t]['status'] for k,v in browser['cases'].items() if k.isdigit()]
    totals.append(f"Chrome {chrome} ({t}) passed **{states.count('PASS')}/{len(states)}**, with {states.count('FAIL')} runtime failures and {states.count('BLOCKED')} blocked at compilation.")
sections = [intro, '## Results', ' '.join(totals),
            'Sorted by outcome, then case ID. The two supplemental rows are excluded from totals.']
for heading, rows in groups.items():
    if rows:
        cols = columns.replace('JS (Node)', 'compiler') if heading == 'Compiler suites' else columns
        sections.extend(['### '+heading, '| Case '+cols+'\n'+divider+'\n'+'\n'.join(rows)])
index.write_text('\n\n'.join(sections)+'\n', encoding='utf8')
(root/'results.json').write_text(json.dumps(dict(revisions=refs,browser=browser['browser'],cases=evidence),indent=2)+'\n',encoding='utf8')
