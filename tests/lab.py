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
SEEN = set()
def bad(r):
    e = str(r.get('err', r) if isinstance(r, dict) else r)[:420]
    if e not in SEEN: SEEN.add(e); print('ERR', e)
    return []
STY = ['cheap', 'premium', 'trend', 'exporter', 'banker', 'leverage', 'climber', 'beginner', 'saboteur']
def duel(seeds=1, months=48, pol='balanced', styles=STY):
    """Every pair of styles, both seats, over several seeds. Who wins, how early it is settled, and how the town does."""
    pairs = [[a, b, s * 100 + i, pol] for s in range(1, seeds + 1) for i, (a, b) in enumerate(itertools.permutations(styles, 2))]; n = 12; rows = []
    for r, t in go('tests/duel.test.js', [{'pairs': pairs[i::n], 'months': months} for i in range(n)]): rows += r if isinstance(r, list) else [{'err': r.get('err')}]
    bad = [r for r in rows if 'err' in r]; rows = [r for r in rows if 'err' not in r]; print(f'{len(rows)} matches of {months // 12} years, {pol} council' + (f'; {len(bad)} CRASHED: {bad[0]["err"][:300]}' if bad else ''))
    if not rows: return rows
    fin = lambda r, k: r['w'][k]; won = lambda r: r['a'] if fin(r, 0) > fin(r, 1) else r['b']; win = {s: [] for s in styles}
    for r in rows:
        for s in {r['a'], r['b']}: win[s].append(won(r) == s)
    print('win rate: ' + ', '.join(f'{s} {st.mean(v):.0%}' for s, v in sorted(win.items(), key=lambda x: -st.mean(x[1])) if v))
    med = {s: st.median([fin(r, 0) if r['a'] == s else fin(r, 1) for r in rows if s in (r['a'], r['b'])]) for s in styles}; print('typical final worth ($1000s, from 50): ' + ', '.join(f'{s} {v / 1000:.0f}' for s, v in sorted(med.items(), key=lambda x: -x[1])))
    nt = [(a, b) for a, b in itertools.combinations(styles, 2) if st.mean([won(r) == a for r in rows if {r['a'], r['b']} == {a, b}] or [.5]) in (0, 1)]; print(f'pairings where one side always won: {len(nt)} of {len(styles) * (len(styles) - 1) // 2}')
    ld = lambda r, y: r['path'][y][0] > r['path'][y][1]; decent = [r for r in rows if 'beginner' not in (r['a'], r['b'])]
    for y in range(1, months // 12):
        s = [(r['cum'][0][0] > r['cum'][0][1]) == (r['cum'][y][0] > r['cum'][y][1]) for r in decent]; print(f'  leader after year 1 also leads after year {y + 1}: {st.mean(s):.0%}')
    print(f"  winner has more than three times the loser: {st.mean([max(r['w']) > 3 * max(1, min(r['w'])) for r in decent]):.0%}; first seat wins {st.mean([fin(r, 0) > fin(r, 1) for r in rows]):.0%}; rescues per match {st.mean([r.get('resc', 0) for r in rows]):.2f}")
    # decisions or luck: share of the spread in log final worth explained by who played, against seed and the rest
    import math
    x = [(r['a'], math.log(max(1000, fin(r, 0)))) for r in rows] + [(r['b'], math.log(max(1000, fin(r, 1)))) for r in rows]; m = st.mean(v for _, v in x); tot = sum((v - m) ** 2 for _, v in x); by = {}; [by.setdefault(s, []).append(v) for s, v in x]; print(f'  share of results explained by style: {sum(len(v) * (st.mean(v) - m) ** 2 for v in by.values()) / max(tot, 1e-9):.0%}')
    print('  town goal met: ' + ', '.join(f"year {y + 1} {st.mean([r['met'][y] for r in rows if len(r['met']) > y]):.0%}" for y in range(months // 12)) + '; homes after each year: ' + ' -> '.join(str(round(st.median([r['path'][y][2] for r in rows]))) for y in range(months // 12)))
    return rows
def growth(seeds=6):
    """The same two decent players under each council."""
    for pol in ['balanced', 'spender', 'lowtax', 'protect', 'neglect', 'none']:
        rows = []
        for r, t in go('tests/duel.test.js', [{'pairs': [['climber', 'trend', 50 + s, pol]], 'months': 48} for s in range(seeds)]): rows += r if isinstance(r, list) else [r]
        bad = [r for r in rows if 'err' in r]; rows = [r for r in rows if 'err' not in r]
        if bad: print(pol, 'CRASH', bad[0]['err'][:200])
        if rows: md = lambda f: [round(st.median([f(r, y) for r in rows]), 3) for y in range(4)]; print(f"{pol:9} homes {md(lambda r, y: r['path'][y][2])}  unemployment {md(lambda r, y: r['path'][y][3])}  town score {md(lambda r, y: r['path'][y][4] or 0)}  town cash $1000s {md(lambda r, y: r['path'][y][5])}  debt {md(lambda r, y: r['path'][y][6])}  mood {md(lambda r, y: r['path'][y][7])}  companies worth {round(st.median([sum(r['w']) for r in rows]) / 1000)}k  {max(r['ms'] for r in rows) / 48:.0f} ms a month")
def cheat(seeds=3, months=30, only=None, households=None):
    """Every trick on several seeds, against the same player playing straight."""
    a = {'mode': 'list', 'months': months, **({'only': only} if only else {}), **({'households': households} if households else {})}; res = [r for r, t in go('tests/cheat.test.js', [{**a, 'seed': s + 1} for s in range(seeds)])]; res2 = [r for r in res if 'got' in r]; [print('ERR', r) for r in res if 'got' not in r]
    if not res2: return
    print(f"straight play ends at {[r['base'][0] // 1000 for r in res2]}k. Gain over that in $1000s (rival's gain; households):"); rows = []
    for k in res2[0]['got']:
        v = [r['got'].get(k) for r in res2]; c = [x for x in v if isinstance(x, str)]
        if c: print('  CRASH', k, c[0][:300]); continue
        rows.append((st.mean(x[0] for x in v) / 1000, k, [round(x[0] / 1000) for x in v], round(st.mean(x[1] for x in v) / 1000), round(st.mean(x[3] for x in v)), sum(x[4] for x in v)))
    for g, k, v, b, h, q in sorted(rows, reverse=True): print(f"  {'LOOK ' if g > .35 * st.mean(r['base'][0] for r in res2) / 1000 else '     '}{g:8.0f} {v}  {k}   (rival {b:+}, homes {h:+}{', rescued ' + str(q) if q else ''})")
def search(n=4, seconds=45):
    for r, t in go('tests/cheat.test.js', [{'mode': 'search', 'seed': i + 1, 'seconds': seconds} for i in range(n)]): print(json.dumps(r)[:1500])
def fuzz(seeds=8):
    for r, t in go('tests/fuzz.test.js', [{'seeds': [40 * i + j for j in range(1, max(2, seeds // 4 + 1))], 'months': 48} for i in range(4)]): print('FUZZ', r if isinstance(r, str) else r['err'][:900])
CATS9 = ['food', 'cafe', 'clothes', 'home', 'care', 'play', 'gadget', 'books', 'treats']
def clones(seeds=10, months=24, dup=0, part='both'):
    """What near-identical products earn, by category, and where the extra sales come from."""
    sh = [x for r, t in go('tests/clones.test.js', [{'mode': 'shelf', 'dup': dup, 'seeds': [s + 1 for s in range(seeds)][i::4]} for i in range(4 if part != 'play' else 0)]) for x in (r if isinstance(r, list) else bad(r))]
    print(f'share of a category held by 1, 2, 4, 8 identical products ({seeds} towns), and who the extra sales come from')
    for c in CATS9:
        v = [x for x in sh if x['c'] == c]
        if v: print(f"  {c:8} " + ' '.join(f"{st.mean(x['share'][i] for x in v):6.1%}" for i in range(4)) + '   from imports {:.0%}, other local shops {:.0%}'.format(*[st.mean(x['from'][k] for x in v) for k in ('imports', 'other local shops')]))
    if part == 'shelf': return
    ar = [{'mode': 'play', 'dup': dup, 'seeds': [s + 1], 'cats': cs, 'ns': [1, 4, 12], 'months': months} for s in range(seeds) for cs in (['mixed'] + CATS9[:4], CATS9[4:])]
    pl = [x for r, t in go('tests/clones.test.js', ar) for x in (r if isinstance(r, list) else bad(r))]
    print(f'whole matches, {months} months: final worth in $1000s with 1, 4, 12 products (median of {seeds} seeds), seeds where 12 beat 4, staff with 12')
    for c in ['mixed'] + CATS9:
        v = [x['n'] for x in pl if x['c'] == c]
        if v: print(f"  {c:8} " + ' '.join(f"{st.median(x[k][0] for x in v):6.0f}" for k in ('1', '4', '12')) + f"   12 beat 4 in {sum(x['12'][0] > x['4'][0] for x in v)} of {len(v)}; staff {st.mean(x['12'][2] for x in v):.1f}; products kept {st.mean(x['12'][3] for x in v):.1f}; homes {st.median(x['1'][4] for x in v):.0f} -> {st.median(x['12'][4] for x in v):.0f}")
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); a = sys.argv[1:] or ['quick']; n = [int(x) for x in a[1:] if x.isdigit()]
    if a[0] == 'real': real(*(n or [500, 20]))
    if a[0] == 'duel': duel(*(n or [1]))
    if a[0] == 'clones': clones(n[0] if n else 10, 24, float(a[2]) if len(a) > 2 else 0, a[3] if len(a) > 3 else 'both')
    if a[0] == 'growth': growth(*(n or [6]))
    if a[0] == 'cheat': cheat(*(n or [3]))
    if a[0] == 'shares': cheat(n[0] if n else 3, 30, ['shares', 'owner'], 320)
    if a[0] == 'search': search(*(n or [4]))
    if a[0] == 'fuzz': fuzz(*(n or [8]))
    if a[0] == 'quick': fuzz(8); cheat(2, 24); duel(1, 24, styles=['cheap', 'premium', 'trend', 'banker', 'beginner']); growth(2)
    if a[0] == 'health': real(60, n[0] if n else 24, 216, '60 households for 20 years, nobody playing')
