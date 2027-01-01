# Brings each module's newest version into the lab: the finished file in ../../engine if it is real, else the owner's draft.
import pathlib, shutil, sys
R = pathlib.Path(__file__).resolve().parents[2]; own = {'people': ['people', 'homes'], 'market': ['shop', 'firms'], 'policy': ['council', 'bank', 'world', 'stats'], 'trade': ['trade'], 'exchange': ['exchange']}
real = lambda p: p.exists() and 'placeholder' not in p.read_text(encoding='utf-8')[:60]
for b, fs in own.items():
    for f in fs:
        a, d = R / 'engine' / f'{f}.js', R / 'build' / b / 'engine' / f'{f}.js'; src = None
        if real(a) and real(d): src = max(a, d, key=lambda p: p.stat().st_mtime)
        elif real(a): src = a
        elif real(d): src = d
        if src: shutil.copy2(src, R / 'build/lab/engine' / f'{f}.js')
        print(f'{f:9}', 'final' if src == a else 'draft' if src else 'missing', src.stat().st_size if src else '')
for f in ['money', 'books', 'state', 'data', 'rng', 'month', 'index'] + ([] if '--keep' in sys.argv else ['create']): shutil.copy2(R / 'engine' / f'{f}.js', R / 'build/lab/engine' / f'{f}.js')
# PATCH: small local fixes for reported bugs, so that measuring can go on. Each is skipped once the owner has fixed it.
for f, a, b in [('month', "exchange.close(S)]", "exchange.close(S, D)]"), ('month', "exchange.session(S, w, D.orders || [])", "exchange.session(S, w, D.orders || [], D)"), ('firms', "export function gap(S, f, cats, tries = 5) {\n", "export function gap(S, f, cats, tries = 5) {\n  if (!cats.length) cats = CK;\n"), ('firms', "|| !CATS[o.cat] ||", "|| !Object.hasOwn(CATS, o.cat) ||")]:
    p = R / 'build/lab/engine' / f'{f}.js'; s = p.read_text(encoding='utf-8')
    if a in s and b not in s: p.write_text(s.replace(a, b), encoding='utf-8'); print('patched', f)

# TRIAL (off unless a test sets shop.K.dup): products of one company that resemble each other share their customers.
p = R / 'build/lab/engine/shop.js'; s = p.read_text(encoding='utf-8')
if 'K.dup' not in s:
    a = "same(S, c, p, f) });\n  }\n  return a;\n}\n"; b = "same(S, c, q, f) }; sh.push(j);"
    if s.count(a) == 1 and s.count(b) == 1:
        s = s.replace(a, "same(S, c, p, f) });\n  }\n  return crowd(a);\n}\nfunction crowd(a) { if (!K.dup) return a; for (const j of a) { if (j.imp) continue; j.k0 ??= j.k; let n = 0; for (const i of a) if (!i.imp && i.p.firm === j.p.firm) { const d = (i.s[0] - j.s[0]) ** 2 + (i.s[1] - j.s[1]) ** 2 + (i.s[2] - j.s[2]) ** 2; n += Math.exp(-2 * d - .08 * (i.q - j.q) ** 2); } j.k = j.k0 - K.dup * Math.log(n); } return a; }\n").replace(b, b + " crowd(sh);")
        p.write_text(s, encoding='utf-8'); print('trial discount added to shop')
    else: print('could not add the trial discount', s.count(a), s.count(b))
