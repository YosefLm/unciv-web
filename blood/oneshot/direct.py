# Original: core/src/com/unciv/logic/map/HexMath.kt
import argparse
from plan import ROOT, run_index

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    target = ROOT / 'blood/hex/generated_coordinates.blood'
    code = run_index(ROOT, [], '--generate-hex').replace('\r\n', '\n')
    if not code.startswith('// Original:') or code.count('@export(') != 4:
        raise SystemExit('Incomplete Kotlin extraction')
    if args.write:
        target.write_text(code, encoding='utf8', newline='\n')
    elif target.read_text(encoding='utf8') != code:
        raise SystemExit('Coordinate port stale. Regenerate with python -B blood/oneshot/direct.py --write')

if __name__ == '__main__':
    main()
