# Original: core/src/com/unciv/utils/Randomness.kt
# Original: core/src/com/unciv/logic/map/HexMath.kt
import argparse
from plan import ROOT, run_index

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    for target, mode, exports in [
        ('blood/hex/generated_coordinates.blood', '--generate-hex', 4),
        ('blood/identifiers/generated_hash.blood', '--generate-hash', 1),
    ]:
        path = ROOT / target
        code = run_index(ROOT, [], mode).replace('\r\n', '\n')
        if not code.startswith('// Original:') or code.count('@export(') != exports:
            raise SystemExit(f'Incomplete Kotlin extraction for {target}')
        if args.write:
            path.write_text(code, encoding='utf8', newline='\n')
        elif path.read_text(encoding='utf8') != code:
            raise SystemExit(f'{target} stale. Regenerate with python -B blood/oneshot/direct.py --write')

if __name__ == '__main__':
    main()
