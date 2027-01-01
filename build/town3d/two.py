"""Two players through the real main page: start, draw a street in 3D, vote, run a month, see it built in both, open a place and come back.
  python3 tools/dev.py run build/town3d/two.py"""
import sys, pathlib, mimetypes, json
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent.parent
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=' + ('metal' if sys.platform == 'darwin' else 'default')]); c = b.new_context(viewport={'width': 1280, 'height': 720}); c.route('http://town.test/**', serve); P = {}
    for me in 'AB':
        g = P[me] = c.new_page(); g.on('pageerror', lambda e, me=me: print(me, 'EXCEPTION', str(e), (e.stack or '')[:500])); g.on('console', lambda m, me=me: m.type == 'error' and print(me, m.text[:300])); g.goto(f'http://town.test/web/index.html?me={me}'); g.wait_for_timeout(700)
        if me == 'A': g.fill('input >> nth=0', 'One'); g.fill('input >> nth=1', 'Two'); g.click('text=Start for two'); g.wait_for_selector('.p-first'); print('first evening opens')
    A, B = P['A'], P['B']; [g.evaluate("ctx.go('town3d')") for g in (A, B)]; B.bring_to_front(); B.wait_for_function('window.town3d'); A.bring_to_front(); A.wait_for_timeout(1500); A.screenshot(path=str(R / 'build/town3d/main.png'))
    print('drawn', A.evaluate('!!window.town3d.street(1500, 360)')); A.click('text=Ask the council'); A.wait_for_timeout(400); print('A told:', A.inner_text('.t3-plan').split('\n')[0])
    for g in (A, B): g.evaluate('ctx.town.lockIn()'); g.wait_for_timeout(500)
    for me, g in P.items(): print(me, 'month', g.evaluate('ctx.town.month'), '|', g.inner_text('#over').replace('\n', ' '), '| streets', g.evaluate("town3d.M.net.road.flat().length"), g.evaluate("ctx.store.get('map:layout').streets.at(-1).name"))
    A.bring_to_front(); A.click('#over >> text=Back to town'); A.wait_for_timeout(900); A.click('.t3-labels >> text=Town hall'); A.wait_for_selector('.p-council'); print('town hall open:', A.inner_text('.p-council header p')); A.click('text=Back to town'); A.wait_for_selector('.t3 canvas'); print('back in', A.evaluate('location.hash')); A.click('.h-bot >> text=Flat map'); A.wait_for_timeout(900); print('flat map open:', A.locator('.p-map').count() == 1); A.click('text=See it in 3D'); A.wait_for_selector('.t3 canvas'); print('3D again'); b.close()
