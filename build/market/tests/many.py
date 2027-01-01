"""Runs facts.js for 20 seeds in 4 browsers and averages.  PY tests/many.py [months] [seeds] [households]"""
import sys, json, subprocess, pathlib
from concurrent.futures import ThreadPoolExecutor
R = pathlib.Path(__file__).resolve().parent.parent; M = int(sys.argv[1]) if len(sys.argv) > 1 else 120; N = int(sys.argv[2]) if len(sys.argv) > 2 else 20; H = int(sys.argv[3]) if len(sys.argv) > 3 else 0
def go(i):
    a = {'seeds': [1 + i * N // 4, (i + 1) * N // 4], 'months': M, 'hh': H}; r = subprocess.run([sys.executable, 'tests/run.py', 'tests/facts.js', '--arg=' + json.dumps(a), '--t=100'], cwd=R, capture_output=True, text=True, encoding='utf-8'); L = [l.strip() for l in r.stdout.splitlines()]
    if not L or not L[0].startswith('PASS'): print('\n'.join(L[:8]), r.stderr[-300:]); return {}
    return json.loads(L[-1])
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as ex: out = list(ex.map(go, range(4)))
    for k in {k: 1 for o in out for k in o}:
        v = [float(str(o[k]).replace('median ', '')) for o in out if k in o]; print(f'{k:44s} {sum(v)/len(v):8.2f}   {min(v):.2f} .. {max(v):.2f}')
