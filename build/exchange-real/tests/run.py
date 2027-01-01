"""Runs engine scripts in real Chrome (there is no Node on this machine). Every file runs at the same time, each in its own browser.
  PY tests/run.py tests/a.test.js tests/b.test.js     run test files; each does:  export default async (E, log, arg) => {...}   (throw = fail)
  PY tests/run.py -e "const S=E.create(1); ...; return x"     run a snippet (E is engine/index.js)
  options:  --arg=JSON (one value passed to every file)   --t=SECONDS (limit, default 60)   -j N (at once, default 5)
PY = C:/Users/chira/AppData/Local/Temp/claude/s/121203069517/scratchpad/venv/Scripts/python.exe"""
import sys, json, time, pathlib, mimetypes
from concurrent.futures import ProcessPoolExecutor
ROOT = pathlib.Path(__file__).resolve().parent.parent
def one(job):
    from playwright.sync_api import sync_playwright
    name, code, arg, limit = job; out = []; t = time.time()
    def serve(route):
        u = route.request.url.split('town.test/', 1)[1].split('?')[0]; p = (ROOT / u).resolve()
        if u == '': return route.fulfill(body='<!doctype html><title>t</title>', content_type='text/html')
        if not p.is_file() or ROOT not in p.parents: return route.fulfill(status=404, body='missing ' + u)
        route.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain')
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome'); g = b.new_page(); g.route('http://town.test/**', serve); g.goto('http://town.test/')
        g.on('console', lambda m: out.append(m.text)); g.on('pageerror', lambda e: out.append('PAGE ERROR ' + str(e)))
        js = """async ([name, code, arg, limit]) => { const E = await import('/engine/index.js'); const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
          const f = code ? new (Object.getPrototypeOf(async () => {}).constructor)('E', 'log', 'arg', code) : (await import('/' + name)).default;
          try { const r = await f(E, log, arg); return { ok: true, r: r === undefined ? null : JSON.parse(JSON.stringify(r)) }; } catch (e) { return { ok: false, r: String(e.stack || e) }; } }"""
        g.evaluate("a => { window.__done = null; (" + js + ")(a).then(r => window.__done = r, e => window.__done = { ok: false, r: String(e.stack || e) }); }", [name, code, arg, limit])
        try: g.wait_for_function('() => window.__done', timeout=limit * 1000, polling=100); r = g.evaluate('window.__done')
        except Exception as e: r = {'ok': False, 'r': 'did not finish in %ss: %s' % (limit, str(e)[:120])}
        try: b.close()
        except Exception: pass
    return name, r, out, time.time() - t
if __name__ == '__main__':
    a = sys.argv[1:]; arg = None; limit = 60; j = 5; jobs = []; i = 0
    while i < len(a):
        if a[i].startswith('--arg='): arg = json.loads(a[i][6:])
        elif a[i].startswith('--t='): limit = int(a[i][4:])
        elif a[i] == '-j': i += 1; j = int(a[i])
        elif a[i] == '-e': i += 1; jobs.append(['snippet', a[i]])
        else: jobs.append([a[i].replace('\\', '/'), None])
        i += 1
    jobs = [(n, c, arg, limit) for n, c in jobs]; bad = 0; sys.stdout.reconfigure(encoding='utf-8')
    with ProcessPoolExecutor(min(j, len(jobs))) as ex:
        for name, r, out, s in ex.map(one, jobs):
            bad += not r['ok']; print(f"{'PASS' if r['ok'] else 'FAIL'} {name} {s:.1f}s"); [print('   ', o) for o in out]
            if r['r'] is not None: print('   ', r['r'] if isinstance(r['r'], str) else json.dumps(r['r'], ensure_ascii=False))
    sys.exit(bool(bad))
