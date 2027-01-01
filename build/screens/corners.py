"""The less used buttons, in a bigger town where everything is open: hire, pay rises, letting go, stealing staff, survey, quality, trains, dividend refused,
a near-copy, scrap, stop selling, take a plan back, reload, and the real host page played alone.   python3 tools/dev.py run build/screens/corners.py [folder for pictures]"""
import sys, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None; bad = []
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0].split('#')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); c = b.new_context(viewport={'width': 1280, 'height': 640}, reduced_motion='reduce'); c.route('http://town.test/**', serve)
    def page(u):
        g = c.new_page(); g.set_default_timeout(9000); g.on('console', lambda m: bad.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None); g.on('pageerror', lambda e: bad.append(f'EXCEPTION {e} {(e.stack or "")[:300]}')); g.goto('http://town.test' + u); return g
    def press(t): g.get_by_role('button', name=t, exact=True).first.click(); g.wait_for_timeout(150)
    def tab(t): g.get_by_role('tab', name=t, exact=True).click(); g.wait_for_timeout(150)
    def has(t, where='.p-desk'):
        x = g.locator(where).inner_text()
        if t not in x: bad.append(f'missing: {t}')
    def look(n):
        if OUT: OUT.mkdir(exist_ok=True); g.screenshot(path=str(OUT / f'corner-{n}.png'))
    def plan(): return g.evaluate('ctx.town.draft().plan')
    def month(): g.evaluate('ctx.town.lockIn().then(()=>ctx.town.alone())'); g.wait_for_timeout(500)
    g = page('/web/dev.html?place=desk&homes=320&skip=2'); g.wait_for_function('window.ready', timeout=60000); press('Show my desk'); tab('Products')
    g.locator('.cat').nth(2).click(); g.wait_for_timeout(200); d = g.locator('#dname'); d.fill('<b>'); has('Names can’t have'); d.fill(''); has('It needs a name'); d.fill("Mill & Co"); has('Names can’t have'); d.fill("The mill's best"); assert plan()['new'][0]['name'] == 'The mill’s best', plan()
    press('Next: the price'); press('Scrap it'); g.locator('dialog .btn.danger').click(); g.wait_for_timeout(200); has('What will you make?'); assert not plan()['new']
    g.locator('.cat').nth(5).click(); g.wait_for_timeout(200); press('Next: the price'); press('What else is on the shelf?'); look('shelf'); press('Close')
    g.get_by_label('Price', exact=True).first.fill('1'); g.wait_for_timeout(100); has('You lose'); g.locator('footer .btn').last.click(); g.wait_for_timeout(200); has('You lose money on every one', 'dialog'); look('warned'); press('Back to the plan'); g.get_by_label('Price', exact=True).first.fill('29')
    press('+ Something new'); g.locator('.cat').nth(5).click(); g.wait_for_timeout(200); press('Next: the price'); g.wait_for_timeout(1500); has('Much like Board game'); has('Keeping 2 products going'); look('copy'); press('Scrap it'); g.locator('dialog .btn.danger').click(); g.wait_for_timeout(200)
    tab('People'); [g.get_by_role('button', name='One more').click() for _ in range(3)]; press('Steal somebody'); look('steal'); g.locator('dialog tbody tr').first.click(); g.wait_for_timeout(200); g.get_by_label('Pay, a month').fill('9000'); g.wait_for_timeout(100); look('offer'); press('Make the offer'); has('Offering'); assert len(plan()['poach']) == 1
    month(); has('joined you'); look('result'); tab('People'); look('staff'); n = len(g.evaluate('ctx.town.E.state.staffOf(ctx.town.S,"A")')); print('staff', n)
    press('Change'); g.get_by_label('Pay, a month').fill('1'); has('The least is', 'dialog'); g.get_by_label('Pay, a month').fill('15000'); press('Use this pay'); has('$15,000')
    g.get_by_role('button', name='Change').last.click(); g.wait_for_timeout(100); look('person'); g.locator('dialog .btn', has_text='Let ').click(); g.wait_for_timeout(200); press('Let them go'); has('Keep after all'); assert len(plan()['fire']) == 1, plan(); want = plan()['jobs']
    tab('Products'); press('Ask people'); press('Ask them'); press('Quality'); g.locator('dialog input[type=range]').fill('7'); press('Use this'); press('Other towns'); g.locator('dialog .k-num').nth(1).fill('30'); look('trains'); press('Use these prices'); print('plan', plan())
    tab('Money'); look('money'); month(); staff = g.evaluate('ctx.town.E.state.staffOf(ctx.town.S,"A").length'); print('staff after', staff, 'wanted', want); has('was let go')
    tab('Products'); press('Ask people'); look('survey'); press('Not now'); press('Stop selling it'); g.locator('dialog .btn.danger').click(); g.wait_for_timeout(200); has('What will you make?'); assert plan()['drop']
    tab('Books'); press('Sales in town'); look('trend'); press('Close'); press('Earlier'); g.evaluate('ctx.town.lockIn()'); g.wait_for_timeout(200); tab('Products'); has('Your plan is in'); press('Change my plan'); has('What will you make?'); g.reload(); g.wait_for_function('window.ready', timeout=60000); has('Show my desk'); assert plan()['drop'], 'the draft was lost on reload'; g.close()
    c.clear_cookies(); g = c.new_page(); g.goto('http://town.test/web/store-local.js'); g.evaluate('localStorage.clear()'); g.close()
    g = page('/web/index.html?me=A'); g.locator('input').nth(0).fill('Wren'); g.locator('input').nth(1).fill('Lark'); press('Try it alone'); g.wait_for_timeout(1500); look('host-map'); press('Your desk'); press('Show my desk')
    g.locator('.cat').nth(3).click(); g.wait_for_timeout(200); press('Next: the price'); g.wait_for_timeout(1500); look('host-price'); press('Lock in March'); g.wait_for_timeout(700); look('host-over'); press('See how you did'); press('Show my desk'); g.wait_for_timeout(200); has('Wren’s company'); look('host-result'); b.close()
print('\n'.join(bad) or 'all good'); sys.exit(bool(bad))
