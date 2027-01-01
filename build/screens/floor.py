"""Uses the exchange as both players through the real buttons: looks, buys, is refused, lists a company (dressed up as an old one), sees flags.
python3 tools/dev.py run build/screens/floor.py [folder for pictures] [--small]"""
import sys, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; a = [x for x in sys.argv[1:] if not x.startswith('--')]; small = '--small' in sys.argv; OUT = pathlib.Path(a[0]) if a else None; W, H = (390, 780) if small else (1280, 640); bad = []
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
# Test only: gives both companies a year of good accounts, the same in each tab, so that listing can be tried.
RICH = "(()=>{const S=ctx.town.S,E=ctx.town.E;for(const k of ['A','B']){const f=S.firms[k];E.books.raise(S,f,'w:away',6000000,'test');for(const m of f.hist){m.sales=(m.sales||0)+1500000;m.profit+=300000}}})()"
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); c = b.new_context(viewport={'width': W, 'height': H}, has_touch=small, is_mobile=small, reduced_motion='reduce'); c.route('http://town.test/**', serve); P = {}
    def press(g, t): g.get_by_role('button', name=t, exact=True).first.click(); g.wait_for_timeout(150)
    def tab(g, t): g.get_by_role('tab', name=t).click(); g.wait_for_timeout(150)
    def has(g, t):
        if t not in g.locator('.main').inner_text(): bad.append(f'missing: {t}')
    def look(g, name):
        x = g.evaluate("[document.documentElement.scrollWidth,innerWidth,(e=>[e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth])(document.querySelector('.p-floor .main'))]")
        if x[0] > x[1] or x[2][2] > x[2][3] + 1: bad.append(f'{name}: runs off sideways {x}')
        if not small and x[2][0] > x[2][1] + 1: print('  scrolls down:', name, x[2][:2])
        if OUT: OUT.mkdir(exist_ok=True); g.screenshot(path=str(OUT / f'floor-{name}.png'))
    for me in 'AB':
        g = P[me] = c.new_page(); g.on('console', lambda m, me=me: bad.append(f'{me} {m.text}') if m.type == 'error' else None); g.on('pageerror', lambda e, me=me: bad.append(f'{me} EXCEPTION {e}'))
        g.goto(f'http://town.test/web/dev.html?place=floor&me={me}&homes=320&skip=20'); g.wait_for_function('window.ready', timeout=60000); g.evaluate(RICH)
    for me, g in P.items():
        g.bring_to_front(); look(g, f'{me}-market'); press(g, 'Buy'); has(g, 'This page is private'); press(g, 'Show my page'); look(g, f'{me}-ticket')
        n = g.get_by_label('Shares', exact=True); n.fill('9999999'); press(g, 'Add this order'); has(g, 'That could cost'); n.fill('0'); press(g, 'Add this order'); has(g, 'a whole number'); n.fill('40'); press(g, 'Add this order'); has(g, 'Take it back')
        g.get_by_role('radio', name='Sell').click(); press(g, 'Add this order'); has(g, 'You don’t own any'); look(g, f'{me}-refused')
        tab(g, 'My company'); look(g, f'{me}-company')
        if me == 'A': press(g, 'Plan the listing'); has(g, 'In the plan'); look(g, 'A-listed')
    for m in range(2):
        for g in P.values(): g.bring_to_front(); g.evaluate('ctx.town.lockIn()'); g.wait_for_timeout(300)
        g.wait_for_timeout(600)
        for me, g in P.items(): g.bring_to_front(); tab(g, 'My company' if me == 'A' else 'My shares'); look(g, f'{me}-after{m + 1}')
    if not P['A'].evaluate('ctx.town.S.firms.A.listed'): bad.append('A did not get listed')
    print('deals', P['A'].evaluate('ctx.town.S.ex.deals.map(d=>[d.who,d.firm,d.n,d.px])'), 'list', P['A'].evaluate('ctx.town.S.firms.A.listed'))
    if len({g.evaluate('JSON.stringify(ctx.town.S)') for g in P.values()}) != 1: bad.append('the two browsers have different towns')
    g = P['A']; g.evaluate("ctx.town.S.ex.flags.push({id:'x',t:ctx.town.S.t,kind:'pump',who:'pB',by:'B',firm:'paper',text:'The price of The Paper Shop went up while one person bought, and that person then sold.',facts:{bought:300,sold:280,partOfTrading:.41,from:1100,to:1400,rise:.27,weeks:3}})"); tab(g, 'Notices'); look(g, 'A-notices'); press(g, 'See the evidence'); look(g, 'A-evidence'); b.close()
print('\n'.join(bad) or 'all good'); sys.exit(bool(bad))
