"""Checks server/home.py and web/store-online.js with two separate browsers, as if on two computers.   python3 tools/dev.py run server/tests/home.py"""
import http.client, json, pathlib, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent.parent; PORT = 8723; D = tempfile.mkdtemp(); bad = []; errs = []
def ok(t, x): print('ok  ' if x else 'FAIL', t, flush=True); x or bad.append(t)
def until(g, js, timeout=15000):   # wait_for_function needs eval, which the page's own rules forbid
    end = time.time() + timeout / 1000
    while time.time() < end:
        try:
            if g.evaluate('(async () => !!(await (' + js + ')))()'): return
        except Exception as e:
            if 'navigat' not in str(e) and 'destroyed' not in str(e) and 'undefined' not in str(e): raise
        g.wait_for_timeout(60)
    print('page says:', g.inner_text('body')[:300], errs[:5]); raise TimeoutError(js)
def up(): p = subprocess.Popen([sys.executable, str(R / 'server/home.py'), '--port', str(PORT), '--data', D], stdout=subprocess.PIPE); p.stdout.readline(); return p
def ask(path, method='GET', body=None, cookie='', **h):
    c = http.client.HTTPConnection('127.0.0.1', PORT, timeout=8); hd = {'Host': f'localhost:{PORT}', 'Origin': f'http://localhost:{PORT}', 'Cookie': cookie, **h}; c.request(method, path, body, {k: v for k, v in hd.items() if v is not None}); r = c.getresponse(); b = r.read(); c.close(); return r.status, b.decode('utf-8', 'replace'), dict((k.lower(), v) for k, v in r.getheaders())
S = up(); codes = json.loads((pathlib.Path(D) / 'codes.json').read_text())
try:
    for p in ('/web/host.js', '/engine/index.js', '/api/all', '/api/live', '/api/get?k=x'): ok('closed before signing in: ' + p, ask(p)[0] == 401)
    ok('the door says nothing about the game', 'town' not in ask('/')[1].lower().replace('name="town"', '')); ok('strange host refused', ask('/', Host='evil.example')[0] == 421); ok('other sites cannot sign in for you', ask('/login', 'POST', 'code=' + codes['A'], Origin='http://evil.example')[0] == 403)
    ck = {}
    for w in 'AB': s, _, h = ask('/login', 'POST', 'code=' + codes[w].upper().replace('-', ' ')); ck[w] = h['set-cookie'].split(';')[0]; ok(f'{w} signs in, cookie is closed to scripts', s == 303 and 'HttpOnly' in h['set-cookie'] and 'SameSite=Strict' in h['set-cookie'])
    for p in ('/web/../server/home.py', '/web/%2e%2e/server/home.py', '/server/home.py', '/server/local/codes.json', '/web/story/SPOILERS.md', '/web/dev.html', '/.git/config', '/web//host.js', '/web/story'): ok('not served: ' + p, ask(p, cookie=ck['A'])[0] == 404)
    ok('served once inside', ask('/web/host.js', cookie=ck['A'])[0] == 200); put = lambda w, **m: ask('/api/put', 'POST', json.dumps({'base': -1, 'op': str(time.time()), **m}), ck[w])
    put('A', k='secret', m=1, v='"mine"'); ok('private keys stay private', 'mine' not in ask('/api/all', cookie=ck['B'])[1] and 'mine' not in ask('/api/get?k=secret&m=1', cookie=ck['B'])[1] and 'mine' in ask('/api/all', cookie=ck['A'])[1])
    ok('rubbish refused', put('A', k='x', v='{bad')[0] == 400 and put('A', k='x' * 300, v='1')[0] == 400 and put('A', k='x', v='"' + 'y' * 200_001 + '"')[0] == 413 and ask('/api/put', 'POST', '[1]', ck['A'])[0] == 400 and ask('/api/put', 'POST', '{}', ck['A'], Origin=None)[0] == 403)
    for _ in range(10): ask('/login', 'POST', 'code=wrong')
    ok('guessing is stopped', 'ten minutes' in ask('/login', 'POST', 'code=' + codes['A'])[1]); S.terminate(); S.wait(); S = up()                          # a fresh start forgets the guesses
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', args=['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=' + ('metal' if sys.platform == 'darwin' else 'default')]); P = {}; C = {}
        for w in 'AB':
            C[w] = b.new_context(viewport={'width': 1280, 'height': 720}); g = P[w] = C[w].new_page(); g.on('pageerror', lambda e, w=w: errs.append(w + ' ' + str(e))); g.on('console', lambda m, w=w: m.type == 'error' and 'ERR_' not in m.text and '409' not in m.text and errs.append(w + ' ' + m.text[:200])); g.goto(f'http://localhost:{PORT}/'); g.fill('input', codes[w]); g.click('button'); until(g, 'window.ctx')
        A, B = P['A'], P['B']; ok('each is who they should be', A.evaluate('ctx.me') == 'A' and B.evaluate('ctx.me') == 'B'); ok('no playing alone here', A.locator('text=Try it alone').count() == 0); until(A, "ctx.live.here().length === 2"); ok('each sees the other', True)
        A.fill('input >> nth=0', 'One'); A.fill('input >> nth=1', 'Two'); A.click('text=Start for two'); B.wait_for_selector('.p-first'); ok('the other computer starts too', A.evaluate('ctx.town.S.seed') == B.evaluate('ctx.town.S.seed'))
        for g in (A, B): g.evaluate("(async()=>{window.all=Promise.all(Array.from({length:60},(_, i)=>ctx.store.patch('t:n',a=>[...(a||[]),ctx.me+i])))})()")
        for g in (A, B): g.evaluate('window.all')
        A.wait_for_timeout(500); n = [g.evaluate("ctx.store.get('t:n')") for g in (A, B)]; ok('120 writes at once to one thing, none lost or doubled', n[0] == n[1] and len(n[0]) == 120 == len(set(n[0])))
        B.evaluate("void ctx.live.on('hi',(d,f)=>window.hi=[d,f])"); A.evaluate("ctx.live.send('hi',{x:1})"); until(B, 'window.hi'); ok('live messages arrive', B.evaluate('window.hi') == [{'x': 1}, 'A'])
        A.evaluate("ctx.store.set('post:words:z',{w:'hidden'})"); until(B, "(async()=>(await ctx.store.keys('post:words:')).length)()"); ok('a letter is fetched only when asked for', B.evaluate("ctx.store.get('post:words:z')") == {'w': 'hidden'} and 'hidden' not in ask('/api/all', cookie=ck['B'])[1])
        for g in (A, B): g.evaluate("ctx.go('town3d')"); until(g, 'window.town3d')
        for w, g in P.items(): g.evaluate("c => ctx.town.setDraft(d => ({ ...d, plan: { new: [{ cat: c, name: 'Thing', q: 5, style: [0,0,0], local: .3, price: 900, make: 100 }] } }))", 'treats' if w == 'A' else 'books')
        for m in range(1, 5):
            for g in (A, B) if m % 2 else (B, A): g.evaluate('ctx.town.lockIn()')
            for g in (A, B): until(g, f'ctx.town.month === {m}', timeout=20000)
        ok('four months, same town on both', A.evaluate('JSON.stringify(ctx.town.S)') == B.evaluate('JSON.stringify(ctx.town.S)'))
        for g in (A, B): g.evaluate("window.v = ctx.store.patch('t:both', x => ({ ...(x || {}), [ctx.me]: 1 }))")
        C['B'].set_offline(True); B.evaluate("void ctx.store.patch('t:n', a => [...a, 'late']).then(() => window.sent = 1)"); B.wait_for_timeout(900); ok('offline: kept, shown and said so', B.evaluate("ctx.store.get('t:n').at(-1)") == 'late' and B.locator('text=Not connected').count() == 1 and 'late' not in A.evaluate("ctx.store.get('t:n')")); A.evaluate("ctx.store.patch('t:n', a => [...a, 'meanwhile'])"); C['B'].set_offline(False)
        until(B, 'window.sent', timeout=25000); until(A, "ctx.store.get('t:n').includes('late')"); until(B, "ctx.store.get('t:n').includes('meanwhile')", timeout=15000); ok('back online: both changes survive, in the same order', A.evaluate("ctx.store.get('t:n')") == B.evaluate("ctx.store.get('t:n')"))
        S.kill(); S.wait(); A.wait_for_timeout(600); A.evaluate("void ctx.store.patch('t:n', a => [...a, 'during']).then(() => window.sent = 1)"); time.sleep(1); S = up(); until(A, 'window.sent', timeout=25000); until(B, "ctx.store.get('t:n').includes('during')", timeout=25000); ok('server killed and restarted: nothing lost, both come back', True)
        until(A, "ctx.live.here().length === 2", timeout=20000); before = A.evaluate('JSON.stringify(ctx.town.S)'); A.reload(); until(A, 'window.ctx && ctx.town'); ok('a reload gives the same town', A.evaluate('JSON.stringify(ctx.town.S)') == before)
        for p in ('desk', 'council', 'gazette', 'cafe', 'theatre', 'house', 'post', 'library', 'work', 'map', 'town3d'): A.evaluate(f"ctx.go('{p}')"); A.wait_for_timeout(700); ok('opens: ' + p, 'not open yet' not in A.inner_text('#place'))
        C['A'].close(); until(B, "ctx.live.here().length === 1", timeout=30000); ok('leaving is noticed', True); b.close()
    ok('no errors in either browser', not errs); errs and print(errs[:6])
finally: S.terminate()
print('ALL GOOD' if not bad else f'{len(bad)} WRONG: {bad}'); sys.exit(bool(bad))
