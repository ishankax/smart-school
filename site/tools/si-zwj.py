"""Adds the zero-width joiner Sinhala needs for rakaransaya (ප්‍ර) and yansaya (ක්‍ය), which text tools often drop.
Leaves repaya (ර් + consonant, e.g. කාර්ය) alone. Usage: python3 tools/si-zwj.py [--check] FILE...
--check only counts what it would change (exit 1 if anything)."""
import re, sys

ZWJ = '\u200d'
CONS = '[\u0d9a-\u0dc6]'  # Sinhala consonants
# consonant + al-lakuna + (ra | ya), with no ZWJ yet; ra/ya after ර (repaya cases) is left alone for ya.
RA = re.compile(f'({CONS})\u0dca(?!{ZWJ})(\u0dbb)')
YA = re.compile(f'([\u0d9a-\u0dba\u0dbc-\u0dc6])\u0dca(?!{ZWJ})(\u0dba)')

def fix(t):
    t2 = RA.sub(lambda m: m.group(1) + '\u0dca' + ZWJ + m.group(2), t)
    return YA.sub(lambda m: m.group(1) + '\u0dca' + ZWJ + m.group(2), t2)

check = '--check' in sys.argv
bad = 0
for f in [a for a in sys.argv[1:] if a != '--check']:
    t = open(f, encoding='utf-8').read()
    n = fix(t)
    k = sum(1 for a, b in zip(t, n) if a != b) + abs(len(n) - len(t))
    if n != t:
        bad += 1
        print(f'{f}: {len(n) - len(t)} joiners {"missing" if check else "added"}')
        if not check:
            open(f, 'w', encoding='utf-8').write(n)
sys.exit(1 if check and bad else 0)
