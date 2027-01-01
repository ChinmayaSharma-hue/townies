"""Plays the real host page (web/index.html) as two players: first evening, months, Gazette, missed papers, story. Also once alone. Prints PASS or what went wrong.
  python3 tools/dev.py run build/story/two.py [folder for pictures]"""
import mimetypes, pathlib, re, sys
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None; bad = []
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0].split('#')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
def ok(what, x):
    print('ok  ' if x else 'FAIL', what); x or bad.append(what)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--mute-audio'])
    def player(c, me):
        g = c.new_page(); g.on('pageerror', lambda e: bad.append(f'{me} error {e}') or print(me, 'EXCEPTION', e)); g.goto(f'http://town.test/web/index.html?me={me}#map'); g.wait_for_timeout(700); return g
    def context():
        c = b.new_context(viewport={'width': 1280, 'height': 640}); c.route('http://town.test/**', serve); return c
    wait = lambda *gs: [g.wait_for_timeout(350) for g in gs]
    press = lambda g, text: g.get_by_role('button', name=text).first.click()
    store = lambda g, k: g.evaluate('k => ctx.store.get(k)', k)
    def month(*gs):
        for g in gs: g.evaluate('ctx.town.lockIn()'); g.wait_for_timeout(120)
        wait(*gs)
    c = context(); A, B = player(c, 'A'), player(c, 'B')
    f = A.locator('#over input'); f.nth(0).fill('Player A'); f.nth(1).fill('Player B'); press(A, 'Start for two'); wait(A, B)
    for g in (A, B):
        g.evaluate("ctx.go('first')"); g.wait_for_timeout(600)
        for t in ('Get off', 'Ask where', 'Pick up', 'Put it'): press(g, t); g.wait_for_timeout(120)
    A.fill('#f-name', 'Much Testing'); A.keyboard.press('Enter'); wait(A, B); ok('one player cannot name the town alone', not store(B, 'town:name'))
    B.fill('#f-name', 'half a th'); A.fill('#f-name', 'Much  Testing '); A.keyboard.press('Enter'); wait(A, B); ok('typing is kept when the other player acts', B.input_value('#f-name') == 'half a th')
    B.fill('#f-name', 'much testing'); B.keyboard.press('Enter'); wait(A, B); ok('same name from both names the town, first spelling kept', store(A, 'town:name') == store(B, 'town:name') == 'Much Testing')
    for g in (A, B): press(g, 'Go in')
    wait(A, B); press(A, 'Ducks'); wait(A, B); ok('one vote is not a law', not store(B, 'first:law')); press(B, 'Ducks'); wait(A, B); ok('two votes are', (store(B, 'first:law') or {}).get('text', '').startswith('Ducks'))
    if out: A.screenshot(path=str(out / 'law.png'))
    for g in (A, B): press(g, 'Good night')
    wait(A, B); month(A, B)
    for g in (A, B): press(g, 'Read the Gazette')
    wait(A, B); A.wait_for_selector('.paper h1'); B.wait_for_selector('.paper h1'); ok('both see the same first paper', A.inner_text('.paper') == B.inner_text('.paper') and 'Much Testing' in A.inner_text('.paper h1'))
    ok('the first law is in it', 'Ducks' in str(store(A, 'gazette:1')))
    for g in (A, B): g.evaluate("ctx.go('map')")
    for _ in range(5): month(A, B)
    ok('the main page prints a paper every month', all(store(A, f'gazette:{t}') for t in range(1, 7))); [A.evaluate(f"ctx.store.remove('gazette:{t}')") for t in (3, 4, 5, 6, 'mem')]; ok('the newest papers taken away, as if both pages had been closed', not store(A, 'gazette:6')); now = A.evaluate('ctx.town.month'); ok(f'six months played ({now})', now == 6)
    for g in (B, A): press(g, 'Read the Gazette')
    wait(A, B); A.wait_for_timeout(1200); ok('missed papers are printed', all(store(A, f'gazette:{t}') for t in range(1, 7))); ok('both see the same paper', A.inner_text('.paper') == B.inner_text('.paper'))
    same = A.evaluate("""async () => { const { frontPage } = await import('/web/story/gazette.js'); const p = ctx.store.get('gazette:6'), f = frontPage(ctx.town.S, null, { names: { ...ctx.names, town: ctx.store.get('town:name') } }).page; return JSON.stringify(p.figures) === JSON.stringify(f.figures); }"""); ok('the replayed town has the same figures as the real one', same)
    press(A, 'Older'); wait(A); ok('older paper opens', A.inner_text('.paper .date') != B.inner_text('.paper .date'))
    month(A, B); [press(g, 'Read the Gazette') for g in (A, B)]; wait(A, B); ok('a new month arrives while the paper is open', store(A, 'gazette:7') is not None)
    ok('the story has started', bool(store(A, 'story:state'))); before = A.inner_text('.paper'); A.reload(); A.wait_for_timeout(1200); ok('the paper is the same after a reload', A.inner_text('.paper') == before)
    if out: A.screenshot(path=str(out / 'host.png'))
    # the story: agreeing on a scene, private notebooks, a wrong paper and a right one (the answer is fetched, never printed)
    for g in (A, B): g.evaluate("ctx.go('map')"); g.evaluate("ctx.go('gazette')")
    wait(A, B)
    for g in (A, B): g.wait_for_selector('.foot button'); g.locator('.foot button', has_text=re.compile('word|story')).first.click()
    wait(A, B); A.locator('.opt').nth(0).click(); wait(A, B); B.locator('.opt').nth(1).click(); wait(A, B); ok('picking different things settles nothing', 'different things' in A.inner_text('.scene')); B.locator('.opt').nth(0).click(); wait(A, B); ok('agreeing does', A.locator('.opt').count() == 0 and B.locator('.opt').count() == 0)
    for g in (A, B): press(g, 'Notebook'); press(g, 'Open it')
    wait(A, B); ok('the two notebooks differ', A.inner_text('.book section') != B.inner_text('.book section')); ans = A.evaluate("import('/web/story/chapters.js').then(m => m.ANSWER)")
    def sign(g, who, name, why): g.locator('.book select').nth(0).select_option(who); g.locator('.book input').fill(name); g.locator('.book select').nth(1).select_option(why); press(g, 'Sign it'); g.evaluate('document.activeElement.blur()'); wait(A, B)
    other = A.evaluate("a => [...document.querySelectorAll('.book select')[0].options].map(o => o.value).find(v => v && v !== a)", ans['who'])
    for g in (A, B): sign(g, other, 'nowhere', ans['why'])
    A.evaluate('document.activeElement.blur()'); ok('a wrong paper is turned down', (store(A, 'story:state') or {}).get('solved') == 0 and len(store(A, 'story:state')['tries']) == 1)
    for g in (A, B): press(g, 'Back to the story'); press(g, 'Back to the paper')
    month(A, B)
    for g in (A, B): g.evaluate("document.querySelector('#over').replaceChildren()"); g.locator('.foot button', has_text=re.compile('word|story')).first.click(); g.wait_for_timeout(300); press(g, 'Notebook'); press(g, 'Open it')
    wait(A, B); sign(A, ans['who'], ans['name'], ans['why']); ok('one signature is not enough', not store(B, 'story:state')['solved']); sign(B, ans['who'], ans['name'].upper() + ' ', ans['why']); ok('two are', bool(store(A, 'story:state')['solved']))
    c.close(); c = context(); A = player(c, 'A'); f = A.locator('#over input'); f.nth(0).fill('Player A'); f.nth(1).fill('Player B'); press(A, 'Try it alone'); wait(A); A.evaluate("ctx.go('first')"); wait(A, A)
    for t in ('Get off', 'Ask where', 'Pick up', 'Put it'): press(A, t); A.wait_for_timeout(120)
    A.fill('#f-name', '<b>Nook</b>'); A.keyboard.press('Enter'); wait(A); ok(f'alone: one name is enough, and no markup gets in ({store(A, "town:name")})', store(A, 'town:name') == 'bNook/b'); press(A, 'Go in'); press(A, 'The kettle'); wait(A); ok('alone: one vote is a law', bool(store(A, 'first:law')))
    press(A, 'Good night'); wait(A); month(A); press(A, 'Read the Gazette'); A.wait_for_timeout(900); ok('alone: the paper comes out', 'bNook/b' in A.inner_text('.paper h1')); c.close(); b.close()
print('PASS' if not bad else f'{len(bad)} wrong: {bad}')
