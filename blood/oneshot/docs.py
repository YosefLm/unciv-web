# Original: web/BUILDING.md
# Upstream: https://github.com/anomalyco/blood/tree/v0.0.25/docs
import json, tarfile, urllib.request
from pathlib import Path

commit = '427981f4d5a53da52eaa1f70b75170bd23c2de46'
target = Path(__file__).resolve().parents[2] / 'web/build/blood-docs-0.0.25.json'
docs = {}
with urllib.request.urlopen('https://codeload.github.com/anomalyco/blood/tar.gz/' + commit, timeout=90) as response, tarfile.open(fileobj=response, mode='r|gz') as archive:
    for entry in archive:
        path = entry.name.partition('/')[2]
        if not entry.isfile() or set(path.lower().split('/')) & {'skills', 'skill.md', 'agents.md', '.github', '.pi'}:
            continue
        if path.endswith(('.md', '.mdx')) or path.startswith(('docs/', 'std/', 'examples/', 'pkg/', 'apps/')) and path.endswith('.blood'):
            docs[path] = archive.extractfile(entry).read().decode('utf8')
assert 'docs/README.md' in docs and len(docs) > 650
target.parent.mkdir(parents=True, exist_ok=True)
temp = target.with_suffix('.tmp')
temp.write_text(json.dumps(docs, ensure_ascii=False), encoding='utf8')
temp.replace(target)
print(len(docs), 'documents and sources indexed')
