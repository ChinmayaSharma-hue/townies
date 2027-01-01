# Compare settings side by side. usage: sweep.py '[{"firms":{"keeper":0.6}}, ...]' [bal]   (at most 4 settings, one browser each)
import json, subprocess, sys, re, time
from concurrent.futures import ThreadPoolExecutor
sets = json.loads(sys.argv[1]); bal = int(sys.argv[2]) if len(sys.argv) > 2 else 1
def go(j):
    k, (hh, s, m) = j; r = subprocess.run([sys.executable, 'tests/run.py', 'tests/facts.js', '--t=170', '--arg=' + json.dumps({'seeds': s, 'months': m, 'hh': hh, 'twin': 0, 'bal': bal, 'K': sets[k]})], capture_output=True, text=True, encoding='utf-8')
    o = r.stdout; i = o.find('{"'); 
    try: return json.JSONDecoder().raw_decode(o[i:])[0]
    except Exception: return {'ERR': o[-400:] + r.stderr[-300:]}
for lab, j in (('60 households', (0, [1, 10], 96)), ('500 households', (500, [1, 3], 48))):
    t = time.time()
    with ThreadPoolExecutor(4) as x: R = list(x.map(go, [(k, j) for k in range(len(sets))]))
    print('==', lab, round(time.time() - t), 's'); keys = []
    for r in R:
        for k in r: k in keys or keys.append(k)
    for k in keys:
        if any(w in k for w in ('Engel', 'grocery', 'price changes', 'cuts', 'median change')): continue
        print(f'{k[:38]:40}', *[f"{str(r.get(k, '')).replace('median ', ''):>10}" for r in R])
