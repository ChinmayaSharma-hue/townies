"""The lab. Everything here is split over four browsers.   PY tests/lab.py real [households] [seeds] | duel [seeds] | health [seeds] | quick | cheat"""
import sys, json, pathlib, itertools, statistics as st
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from run import one
def go(file, args, limit=150, j=4):
    with ProcessPoolExecutor(j) as ex:
        for name, r, out, s in ex.map(one, [(file, None, a, limit) for a in args]):
            for o in out[:6]: print('   ', o[:300])
            yield (r['r'] if r['ok'] else {'err': r['r'][:400]}), s
# fact -> (low, high). Ranges from docs/REAL.md; B rows are our own.
R = {'1 ': (.08, .18), '1b': (.005, .2), '2 ': (.4, .85), '2b': (1, 1.6), '2c': (1, 1.6), '3 ': (.28, .4), '3b': (.05, .2), '4 ': (.06, .2), '5 ': (.02, .12), '6 ': (-.2, .05), '6b': (.15, .35), '9 ': (.28, .45), '10 ': (.45, .75), '10b': (.01, .12), '11': (.52, .7), '12 ': (.03, .08), '12b': (0, .15), '13 ': (.02, .045), '13b': (.02, .055), '13c': (1, 9), '14 ': (.015, .055), '14b': (.7, 4), '14c': (-1, -.3), '15': (-.7, -.2), '16 ': (0, .05), '16b': (.2, .5), '17 ': (.015, .06), '17b': (0, .05), '17c': (0, .03), '19': (1.3, 1.9), '20 ': (.07, .2), '20b': (.25, .45), '20c': (.04, .12), '21': (.25, .5), '22 ': (0, .1), '22b': (.15, .4), '24 ': (.12, .28), '24b': (.3, .6), '24c': (.2, 6), '24d': (.03, .15), '25 ': (.45, .75), '25b': (.05, .3), '26': (.24, .36), '27': (2.5, 6.5), '28 ': (.03, .1), '28b': (.5, .72), '31 ': (.01, .04), '31b': (.002, .01), '33': (.08, .25), '38': (.4, .8), '42 ': (.07, .17), '42b': (.1, .25), '43 ': (-.1, .1), '43b': (.05, .35), '44': (8, 30), 'B1': (-.03, .03), 'B2': (-.02, .08), 'B3': (.06, .3), 'B4': (50, 75), 'B5': (.8, 1.35), 'B6': (.5, 12), 'ms': (0, 100)}
def rng(k): return next((R[q] for q in sorted(R, key=len, reverse=True) if k.startswith(q)), None)
def table(rows, title):
    print(f'\n{title}: {len(rows)} towns'); keys = sorted({k for r in rows for k in r['F']}, key=lambda k: (not k[0].isdigit(), int(''.join(c for c in k.split()[0] if c.isdigit()) or 0), k)); ok = n = 0
    for k in keys:
        v = [r['F'][k] for r in rows if k in r['F']]; m = st.mean(v); g = rng(k); p = g and g[0] <= m <= g[1]; n += bool(g); ok += bool(p); print(f"{'  ok ' if p else ' OUT ' if g else '     '} {k:44} {m:9.3f}   [{min(v):8.3f} {max(v):8.3f}]   {g[0] if g else '':>6} to {g[1] if g else ''}")
    print(f'{ok} of {n} in range')
def real(h=500, seeds=20, months=60, title=None, **k):
    hh = {'speed': 0} if h > 90 else {}; rows = []
    for r, s in go('tests/real.test.js', [{'seed': i + 1, 'households': h, 'burn': 24, 'months': months, **hh, **k} for i in range(seeds)]):
        if 'err' in r: print('ERR', r['err']); continue
        rows.append(r)
    if rows: table(rows, title or f'{h} households, nobody playing'); print('yearly: households, unemployment, inflation, reserves, money, town cash ($1000s), mood, firms, empty homes, wage'); [print('  seed', r['seed'], ' '.join(str(y) for y in r['years'][::max(1, len(r['years']) // 5)])) for r in rows[:5]]
    return rows
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); a = sys.argv[1:] or ['quick']; n = [int(x) for x in a[1:] if x.isdigit()]
    if a[0] == 'real': real(*(n or [500, 20]))
    if a[0] == 'health': real(60, n[0] if n else 24, 216, '60 households for 20 years, nobody playing')
