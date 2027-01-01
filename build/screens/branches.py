"""Opens and closes a branch through the real buttons, as both players, and finds it on both maps. No page errors, the books tie, both browsers agree.
python3 tools/dev.py run build/screens/branches.py [folder for pictures] [--small]"""
import sys, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; a = [x for x in sys.argv[1:] if not x.startswith('--')]; small = '--small' in sys.argv; OUT = pathlib.Path(a[0]) if a else None; W, H = (390, 780) if small else (1280, 640); bad = []; Q = 'homes=320&skip=14&seed=3'
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
def want(ok, what):
    print('ok  ' if ok else 'BAD ', what)
    if not ok: bad.append(what)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--mute-audio']); c = b.new_context(viewport={'width': W, 'height': H}, has_touch=small, is_mobile=small, reduced_motion='reduce'); c.route('http://town.test/**', serve); c.set_default_timeout(6000); pages = {}
    def press(g, t): g.get_by_role('button', name=t, exact=True).first.click(); g.wait_for_timeout(150)
    def tab(g, t): g.get_by_role('tab', name=t, exact=True).click(); g.wait_for_timeout(150)
    def forecast(g): g.wait_for_function("!document.querySelector('footer').textContent.includes('Rehearsing')", timeout=60000)
    def look(g, name, sel='.p-desk .main'):
        x = g.evaluate("s=>[document.documentElement.scrollWidth-innerWidth,(e=>e?e.scrollWidth-e.clientWidth:0)(document.querySelector(s))]", sel); want(max(x) <= 1, f'{name} fits sideways')
        if OUT: OUT.mkdir(exist_ok=True); g.screenshot(path=str(OUT / f'{name}.png'))
    def opened(me, place):
        g = c.new_page(); g.on('console', lambda m: bad.append(f'{me} {place} {m.type}: {m.text}') if m.type == 'error' else None); g.on('pageerror', lambda e: bad.append(f'{me} {place} EXCEPTION {e}'))
        g.goto(f'http://town.test/web/dev.html?place={place}&me={me}&{Q}'); g.wait_for_function('window.ready', timeout=60000); return g
    def month():
        t = pages['A'].evaluate('ctx.town.S.t')
        for g in pages.values():
            g.bring_to_front()
            if 'Plan ' in g.locator('footer').inner_text(): g.locator('footer .btn').last.click(); g.wait_for_timeout(200)
            forecast(g); g.locator('footer .btn').last.click(); g.wait_for_timeout(250)
            if g.get_by_text('Lock it in anyway').count(): press(g, 'Lock it in anyway')
            if g.get_by_text('Not quite ready').count(): bad.append('refused: ' + g.locator('dialog').inner_text())
        for g in pages.values(): g.wait_for_function(f'ctx.town.S.t==={t + 1}', timeout=15000); g.wait_for_timeout(200)
    at = "JSON.stringify(ctx.town.S.firms.A.branches||[])"
    for me in 'AB':
        g = pages[me] = opened(me, 'desk'); press(g, 'Show my desk')
        if g.get_by_role('tab', name='Products', exact=True).count(): tab(g, 'Products')
        g.locator('.cat').nth(1 if me == 'A' else 7).click(); g.wait_for_timeout(150); press(g, 'Next: the price')
    g = pages['A']; tab(g, 'Branches'); look(g, 'empty'); cards = g.locator('.main').inner_text(); print(cards)
    first = g.get_by_role('button', name='Open in ').first; where = first.get_attribute('aria-label')[8:]; before = g.evaluate('ctx.town.S.acc.A'); first.click(); g.wait_for_timeout(200)
    want(g.get_by_role('button', name=f'Cancel {where}').count() == 1, f'opening in {where} is in the plan'); want(g.get_by_role('button', name='Open in ').count() == 0, 'a second one is not offered without the money'); forecast(g); look(g, 'opening')
    press(g, f'Cancel {where}'); want(g.evaluate("!(ctx.town.draft().plan.branch||[]).length"), 'it can be taken back'); g.get_by_role('button', name=f'Open in {where}').click(); g.wait_for_timeout(150)
    month(); S = g.evaluate(at); want(S.count('"d"') == 1, f'the branch opened: {S}'); want(S == pages['B'].evaluate(at), 'the other browser has it too')
    tie = "(async()=>{const m=await import('/web/screens/facts.js'),f=ctx.town.S.firms.A;return f.hist.every((_,i)=>m.statement(f,i).ties)})()"; want(g.evaluate(tie), 'the statements tie'); look(g, 'result'); tab(g, 'Branches'); look(g, 'have')
    lay = {}
    for me, place in (('A', 'map'), ('B', 'town3d')):
        m = opened(me, place); m.wait_for_timeout(1500); k = 'townMap' if place == 'map' else 'town3d'
        lay[place] = m.evaluate("JSON.stringify(ctx.store.get('map:layout')?.at)"); iden = [x for x in m.evaluate("Object.keys(ctx.store.get('map:layout').at)") if x.startswith('A/')]; want(len(iden) == 1, f'{place}: the branch stands in town {iden}')
        if iden: m.evaluate(f"{k}.show('{iden[0]}')"); m.wait_for_timeout(1500); want('A branch of' in m.locator('#place').inner_text(), f'{place}: its card says what it is'); look(m, place, 'body')
        m.close()
    want(lay['map'] == lay['town3d'], 'both maps have the same layout')
    g.bring_to_front(); press(g, f'Close {where}'); press(g, 'Close it'); want(g.get_by_role('button', name=f'Keep {where}').count() == 1, 'closing is in the plan'); look(g, 'closing')
    month(); want(g.evaluate(at) == '[]', 'the branch closed'); want(g.evaluate(at) == pages['B'].evaluate(at), 'both browsers agree'); want(g.evaluate(tie), 'the statements still tie')
    m = opened('A', 'map'); m.wait_for_timeout(1200); want(not m.evaluate("Object.keys(ctx.store.get('map:layout').at).some(x=>x.startsWith('A/'))"), 'its building is an empty shop again'); b.close()
print('BAD' if bad else 'ALL GOOD'); [print(' ', x) for x in bad]; sys.exit(bool(bad))
