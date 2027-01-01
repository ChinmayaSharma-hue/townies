"""The first month through the real page with real clicks, alone: names, first evening if it can be skipped, desk, product, price, Lock in. Nothing is set by script.
python3 tools/dev.py run build/host/first.py [folder for pictures] [--small]"""
import sys, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; a = [x for x in sys.argv[1:] if not x.startswith('--')]; OUT = pathlib.Path(a[0]) if a else None; small = '--small' in sys.argv; bad = []
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--mute-audio']); c = b.new_context(viewport={'width': 390, 'height': 780} if small else {'width': 1366, 'height': 650}); c.route('http://town.test/**', serve); c.set_default_timeout(6000); g = c.new_page()
    g.on('pageerror', lambda e: bad.append('EXCEPTION ' + str(e))); g.on('console', lambda m: m.type == 'error' and bad.append(m.text[:300]))
    n = [0]
    def snap(t):
        n[0] += 1; print(n[0], t, '|', g.evaluate("location.hash+' '+document.body.innerText.replace(/\\s+/g,' ').slice(0,260)"))
        if OUT: OUT.mkdir(exist_ok=True); g.screenshot(path=str(OUT / f'{n[0]:02}-{t}.png'))
    try:
        g.goto('http://town.test/web/index.html'); g.click('text=First player'); g.wait_for_selector('text=Try it alone'); g.fill('input >> nth=0', 'One'); g.fill('input >> nth=1', 'Two'); g.click('text=Try it alone'); g.wait_for_selector('.p-first'); g.wait_for_timeout(800); snap('first')
        print('buttons:', g.evaluate("[...document.querySelectorAll('button')].map(b=>b.textContent).slice(0,20)"))
        g.evaluate("location.hash='desk'"); g.click('text=Show my desk'); g.wait_for_timeout(500); snap('pick'); g.locator('.cat').first.click(); g.wait_for_timeout(300); snap('design'); g.click('text=Next: the price'); g.wait_for_timeout(600); snap('price')
        k = g.locator('footer .btn').last; print('button:', k.inner_text(), k.bounding_box(), 'on top:', k.evaluate("e=>{const r=e.getBoundingClientRect(),x=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return x===e||x?.outerHTML.slice(0,200)}")); k.click(); g.wait_for_timeout(700); snap('locked')
        if g.get_by_text('Lock it in anyway').count(): g.click('text=Lock it in anyway'); g.wait_for_timeout(700); snap('anyway')
        g.wait_for_function('ctx.town.month===1'); g.wait_for_timeout(900); snap('month-over')
    except Exception as e: bad.append(str(e)[:400]); snap('stuck')
    b.close()
print('BAD' if bad else 'ALL GOOD'); [print(' ', x) for x in bad]; sys.exit(bool(bad))
