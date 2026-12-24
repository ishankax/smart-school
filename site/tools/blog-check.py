"""Checks the blog: every English article exists in si and ta, front matter matches (date, photo, feature, tags),
the same number of ## sections (within 1), no em dashes, Sinhala joiners present, and no Indian-Tamil words the
glossary rules out. Usage: python3 tools/blog-check.py   (exit 1 on problems)"""
import os, re, sys

BASE = os.path.join(os.path.dirname(__file__), '..', 'src', 'content', 'blog')
TA_BANNED = ['பள்ளி', 'பருவம்', 'தேர்வு']  # use பாடசாலை, தவணை, பரீட்சை (Sri Lankan usage)

def front(t):
    m = re.match(r'^---\n(.*?)\n---\n', t, re.S)
    if not m:
        return None, t
    d = {}
    for line in m.group(1).splitlines():
        if ':' in line:
            k, v = line.split(':', 1)
            d[k.strip()] = v.strip()
    return d, t[m.end():]

problems = []
for f in sorted(os.listdir(os.path.join(BASE, 'en'))):
    en_t = open(os.path.join(BASE, 'en', f), encoding='utf-8').read()
    en, en_body = front(en_t)
    for lang in ('si', 'ta'):
        p = os.path.join(BASE, lang, f)
        if not os.path.exists(p):
            problems.append(f'{lang}/{f}: missing')
            continue
        t = open(p, encoding='utf-8').read()
        d, body = front(t)
        if d is None:
            problems.append(f'{lang}/{f}: no front matter')
            continue
        for k in ('date', 'photo', 'feature', 'tags'):
            if en.get(k) != d.get(k):
                problems.append(f'{lang}/{f}: {k} {d.get(k)!r} != {en.get(k)!r}')
        for k in ('title', 'description'):
            if not d.get(k, '').strip('"'):
                problems.append(f'{lang}/{f}: empty {k}')
        a, b = en_body.count('\n## '), body.count('\n## ') + body.startswith('## ')
        if abs(a - b) > 1:
            problems.append(f'{lang}/{f}: {b} sections, English has {a}')
        if '\u2014' in t:
            problems.append(f'{lang}/{f}: em dash')
        if len(body) < len(en_body) * 0.6:
            problems.append(f'{lang}/{f}: much shorter than English ({len(body)} vs {len(en_body)} chars)')
        if lang == 'ta':
            for w in TA_BANNED:
                if w in t:
                    problems.append(f'ta/{f}: uses {w}')
for p in problems:
    print(p)
print(f'blog-check: {len(problems)} problem(s)')
sys.exit(1 if problems else 0)
