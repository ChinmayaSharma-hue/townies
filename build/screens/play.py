"""Plays the desk as both players through the real buttons, month by month, and checks it: no page errors, statements tie, nothing runs off the page,
bad input is refused.   python3 tools/dev.py run build/screens/play.py [months=7] [folder for pictures] [homes] [--small]"""
import sys, pathlib, mimetypes, json
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; a = [x for x in sys.argv[1:] if not x.startswith('--')]; small = '--small' in sys.argv
N = int(a[0]) if a else 7; OUT = pathlib.Path(a[1]) if len(a) > 1 else None; homes = a[2] if len(a) > 2 else '0'; W, H = (390, 780) if small else (1280, 640); bad = []
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); c = b.new_context(viewport={'width': W, 'height': H}, has_touch=small, is_mobile=small, reduced_motion='reduce'); c.route('http://town.test/**', serve); pages = {}
    def press(g, t): g.get_by_role('button', name=t, exact=True).first.click(); g.wait_for_timeout(120)
    def tab(g, t): g.get_by_role('tab', name=t, exact=True).click(); g.wait_for_timeout(150)
    def forecast(g): g.wait_for_function("!document.querySelector('footer').textContent.includes('Rehearsing')", timeout=30000)
    def look(g, name):
        x = g.evaluate("[document.documentElement.scrollWidth, innerWidth, (e=>e?[e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth]:[0,0,0,0])(document.querySelector('.p-desk .main'))]")
        if x[0] > x[1] or x[2][2] > x[2][3] + 1: bad.append(f'{name}: runs off sideways {x}')
        if not small and x[2][0] > x[2][1] + 1: print('  scrolls down:', name, x[2][:2])
        if OUT: OUT.mkdir(exist_ok=True); g.screenshot(path=str(OUT / f'{name}.png'))
    def lock(g):
        g.locator('footer .btn').last.click(); g.wait_for_timeout(200)
        if g.get_by_text('Lock it in anyway').count(): press(g, 'Lock it in anyway')
        if g.get_by_text('Not quite ready').count(): bad.append('refused: ' + g.locator('dialog').inner_text())
        g.wait_for_timeout(250)
    for me in 'AB':
        g = pages[me] = c.new_page(); g.on('console', lambda m, me=me: bad.append(f'{me} {m.type}: {m.text}') if m.type == 'error' else None); g.on('pageerror', lambda e, me=me: bad.append(f'{me} EXCEPTION {e}'))
        g.goto(f'http://town.test/web/dev.html?place=desk&me={me}&homes={homes}'); g.wait_for_function('window.ready'); 
        if me == 'A': look(g, 'cover')
        press(g, 'Show my desk')
    for t in range(1, N + 1):
        for me, g in pages.items():
            g.bring_to_front()
            if t == 1:
                look(g, f'{me}1-pick'); g.locator('.cat').nth(1 if me == 'A' else 7).click(); g.wait_for_timeout(150); g.locator('#dname').fill("Night train tea" if me == 'A' else "The Owl's Almanac"); forecast(g); look(g, f'{me}1-design'); press(g, 'Next: the price'); forecast(g); g.wait_for_timeout(100); look(g, f'{me}1-price')
                make = g.get_by_label('Make this many', exact=True); make.fill('lots'); assert 'not a number' in g.locator('.price').inner_text(), 'junk was not refused'; make.fill('-4'); assert 'The least is 0' in g.locator('.price').inner_text(), 'below nothing was not refused'; make.fill('400' if me == 'A' else '100')
            else:
                look(g, f'{me}{t}-result')
                ties = g.evaluate("(async()=>{const m=await import('/web/screens/facts.js'),f=ctx.town.S.firms[ctx.me];return f.hist.every((_,i)=>m.statement(f,i).ties)})()")
                if not ties: bad.append(f'{me} month {t - 1}: statements do not tie')
                tab(g, 'Books'); look(g, f'{me}{t}-books'); tab(g, 'Products'); forecast(g); look(g, f'{me}{t}-plan')
                if g.locator('.tip .btn').count(): g.locator('.tip .btn').click()
                if t == 2: g.get_by_label('Adverts, every month').fill('100')
                if t == 4 and me == 'A':
                    tab(g, 'People'); g.get_by_role('button', name='One more').click(); look(g, 'A4-people'); tab(g, 'Money'); look(g, 'A4-money'); g.get_by_label('Borrow').fill('9999999'); assert 'The bank will lend up to' in g.locator('.main').inner_text(), 'too big a loan was not refused'; g.get_by_label('Borrow').fill('3000'); g.get_by_label('Buy machines for').fill('5000'); look(g, 'A4-money2')
                if t == 4 and me == 'B':
                    press(g, '+ Something new'); g.locator('.cat').nth(8).click(); g.wait_for_timeout(150); press(g, 'Next: the price'); forecast(g); look(g, 'B4-second')
                if t == 7: tab(g, 'Money'); look(g, f'{me}7-money')
                if t == 7 and me == 'A': g.get_by_label('Pay back early').fill('500')
                if t == 7 and me == 'B': g.get_by_label('Pay yourself, a month').fill('50'); g.get_by_label('Dividend, once').fill('100')
                if t == 8 and me == 'B':
                    tab(g, 'September')
                    if 'Owners were paid $100' not in g.locator('.main').inner_text(): bad.append('the dividend was not reported')
                    if g.evaluate('ctx.town.S.firms.B.hist.at(-1).founder') != -5000: bad.append('own pay was not paid')
                    tab(g, 'Products')
                if t == 8 and me == 'A' and g.evaluate('ctx.town.S.firms.A.hist.at(-1).debt-ctx.town.S.firms.A.hist.at(-2).debt') > -50000: bad.append('the loan was not paid back')
            g.wait_for_timeout(50); forecast(g); lock(g)
            if t == 1 and me == 'A': look(g, 'A1-waiting')
        g.wait_for_timeout(400)
        for me, g in pages.items():
            h = g.evaluate('(()=>{const f=ctx.town.S.firms[ctx.me],h=f.hist[f.hist.length-1];return [ctx.town.month,h&&h.profit/100,h&&h.cash/100]})()'); print(f'month {h[0]} {me}: profit {h[1]}, bank {h[2]}')
            if h[0] != t: bad.append(f'{me}: month {t} did not run')
    for g in pages.values(): g.bring_to_front(); look(g, f'{"AB"[list(pages.values()).index(g)]}-end')
    same = len({g.evaluate('JSON.stringify(ctx.town.S)') for g in pages.values()}) == 1
    if not same: bad.append('the two browsers have different towns')
    b.close()
print('\n'.join(bad) or 'all good'); sys.exit(bool(bad))
