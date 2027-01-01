"""A year through the real main page as two players, each selling something: same town, same paper, no errors, and a letter shows on the bar.
  python3 tools/dev.py run build/host/year.py"""
import sys, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent.parent; bad = []
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=' + ('metal' if sys.platform == 'darwin' else 'default')]); c = b.new_context(viewport={'width': 1280, 'height': 720}); c.route('http://town.test/**', serve); P = {}
    for me in 'AB':
        g = P[me] = c.new_page(); g.on('pageerror', lambda e, me=me: bad.append(me + ' ' + str(e))); g.on('console', lambda m, me=me: m.type == 'error' and bad.append(me + ' ' + m.text[:200])); g.goto(f'http://town.test/web/index.html?me={me}'); g.wait_for_timeout(700)
        if me == 'A': g.fill('input >> nth=0', 'One'); g.fill('input >> nth=1', 'Two'); g.click('text=Start for two'); g.wait_for_selector('.p-first')
    A, B = P['A'], P['B']; [g.evaluate("ctx.go('town3d')") for g in (A, B)]; A.wait_for_timeout(1500)
    B.evaluate("(async()=>{await ctx.store.set('post:words:x1',{w:''});await ctx.store.set('post:env:x1',{id:'x1',from:'B',to:'A',at:Date.now(),kind:'now'});await ctx.store.patch('post:bell',b=>({...(b||{}),A:'x1',n:1}))})()"); A.bring_to_front(); A.wait_for_timeout(600); print('bar:', A.inner_text('.h-bot').replace('\n', ' | '))
    for m in range(12):
        for me, g in P.items():
            g.bring_to_front()
            if m == 0: g.evaluate("([cat,name,price]) => ctx.town.setDraft(d => ({ ...d, plan: { new: [{ cat, name, q: 5, style: [0,0,0], local: .3, price, make: 120 }] } }))", ['treats', 'Toffee', 700] if me == 'A' else ['books', 'Almanac', 1400])
            g.evaluate('ctx.town.lockIn()'); g.wait_for_timeout(250)
        for g in (A, B): g.bring_to_front(); g.wait_for_function(f'ctx.town.month === {m + 1}'); g.wait_for_selector('#over .h-card'); g.click('#over >> text=Back to town'); g.wait_for_timeout(250)
    same = A.evaluate('JSON.stringify(ctx.town.S)') == B.evaluate('JSON.stringify(ctx.town.S)'); print('months', A.evaluate('ctx.town.month'), '| same town', same, '| papers', A.evaluate("Object.keys(localStorage).filter(k=>/gazette:\\d+$/.test(k)).length"), '| worth', A.evaluate("JSON.stringify(ctx.town.S.stats.at(-1).score)")[:330]); print('speed', A.evaluate('town3d.perf()')); A.bring_to_front(); A.wait_for_timeout(600); A.screenshot(path=str(R / 'build/host/year.png')); print('errors', bad or 'none'); b.close(); sys.exit(bool(bad) or not same)
