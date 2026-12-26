# Original: core/src/com/unciv/ui/screens/devconsole/DevConsoleCommand.kt
# Original: core/src/com/unciv/ui/screens/devconsole/ConsoleTriggerAction.kt
"""Export command keys independently from format strings for the descriptor test."""
from pathlib import Path
import re, json

here = Path(__file__).resolve().parent
root = here.parents[1]
folder = root / "core/src/com/unciv/ui/screens/devconsole"
sources = [folder / "DevConsoleCommand.kt", folder / "ConsoleTriggerAction.kt"]
trigger = re.search(r'return "(\$topLevelCommand activatetrigger .*)"', sources[1].read_text(encoding="utf8"))[1]
entries = []
def enumerate_nodes(source, parent):
    lines = source.read_text(encoding="utf8").splitlines()
    for line in lines:
        pair = re.match(r'^\s*"([^"]+)" to (?:object : )?(Console\w+)\((.*)', line)
        if not pair:
            continue
        name, kind, args = pair.groups()
        if kind.endswith("Commands"):
            child = folder / (kind + ".kt")
            sources.append(child)
            enumerate_nodes(child, name)
            continue
        assert kind in ("ConsoleAction","ConsoleRiverAction","ConsoleTriggerAction"), kind
        fmt = json.JSONDecoder().raw_decode(args)[0]
        if kind == "ConsoleTriggerAction":
            fmt = trigger.replace("$topLevelCommand",fmt).replace("${capitalized}",fmt.capitalize())
        entries.append((parent,name,fmt))
enumerate_nodes(sources[0], "")
assert len(entries) == 66
s = "".join("// Original: " + f.relative_to(root).as_posix()+"\n" for f in sources)
s += """// Original: core/src/com/unciv/ui/screens/devconsole/DevConsolePopup.kt
namespace console

pub struct Descriptor { pub parent: str, pub key: str, pub description: str }

pub fn enumerate_commands() -> Vec<Descriptor> {
    [
"""
for parent, name, fmt in entries:
    s += '        Descriptor { parent: %s, key: %s, description: %s },\n' % tuple(json.dumps(v,ensure_ascii=False) for v in (parent,name,fmt))
(here/"commands.blood").write_text(s+"    ]\n}\n",encoding="utf8")
