"""Runs a scenario as both players in turn, in one browser. python3 tools/dev.py run build/homes-and-letters/two.py build/house/t1.py [width height] [--calm] [--out=folder]
The scenario is a Python file that gets A and B (A.go('house'), A.click('Arrange'), A.shot('name.png'), ...) and the plain playwright pages as A.p and B.p.
Pictures go to --out, or to a temporary folder printed at the end. Addresses are https so that the microphone (a pretend one that beeps) works. Nothing goes online."""
import sys, json, pathlib, mimetypes, tempfile
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent.parent; a = [x for x in sys.argv[1:] if not x.startswith('--')]; W, H = (int(a[1]), int(a[2])) if len(a) > 2 else (1280, 640); ERR = []; OUT = pathlib.Path(next((x[6:] for x in sys.argv if x.startswith('--out=')), '') or tempfile.mkdtemp(prefix='town-shots-')); OUT.mkdir(parents=True, exist_ok=True); sys.stdout.reconfigure(encoding='utf-8')
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
class Player:
    def __init__(s, c, me): s.c, s.me, s.p = c, me, None
    def go(s, place, ahead=0):
        if not s.p:
            s.p = s.c.new_page(); s.p.set_default_timeout(5000)
            s.p.on('console', lambda m: (print('  ', s.me, m.type, m.text), ERR.append(m.text) if m.type == 'error' else 0)); s.p.on('pageerror', lambda e: (print('  ', s.me, 'EXCEPTION', e, (e.stack or '')[:400]), ERR.append(str(e))))
        s.p.goto(f'https://town.test/web/dev.html?place={place}&me={s.me}&town=0&ahead={ahead}'); s.p.wait_for_function('window.ready'); s.p.wait_for_timeout(300); return s
    def js(s, code): return s.p.evaluate('async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];' + code + '}')
    def get(s, k): return s.p.evaluate('k=>ctx.store.get(k)', k)
    def keys(s, k): return s.p.evaluate('k=>ctx.store.keys(k)', k)
    def click(s, name, exact=True, nth=0, role='button'): s.p.bring_to_front(); s.p.get_by_role(role, name=name, exact=exact).nth(nth).click(); s.p.wait_for_timeout(150)
    def wait(s, ms=400): s.p.wait_for_timeout(ms)
    def text(s, q='#place'): return s.p.locator(q).first.inner_text()
    def shot(s, name):
        s.p.bring_to_front(); s.p.wait_for_timeout(350); f = OUT / name; s.p.screenshot(path=str(f)); d = s.js('const e=document.documentElement;return [e.scrollWidth,e.scrollHeight,...$$("button,a,input,select").filter(b=>{const r=b.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)}).map(b=>b.textContent||b.type)]'); print('  shot', name, d)
def check(what, ok, more=''): print('ok  ' if ok else 'FAIL', what, '' if ok else more); ok or ERR.append(what)
def FILL(P): P.js("let n=1e6,i=0;while(n>20){try{localStorage.setItem('fill'+i++,'x'.repeat(n))}catch{n=n/2|0}}")  # leaves no room in the browser's store
def EMPTY(P): P.js("for(const k of Object.keys(localStorage))if(k.startsWith('fill'))localStorage.removeItem(k)")
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    def fresh():
        c = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 600, is_mobile=W < 600, ignore_https_errors=True, reduced_motion='reduce' if '--calm' in sys.argv else 'no-preference', permissions=['microphone'], locale='en-GB'); c.route('https://town.test/**', serve); return c
    ctx0 = fresh(); A, B = Player(ctx0, 'A'), Player(ctx0, 'B')
    try: exec(compile(pathlib.Path(a[0]).read_text(encoding='utf-8'), a[0], 'exec'), dict(globals()))
    except Exception as x: import traceback; print('STOPPED at line', next(f.lineno for f in traceback.extract_tb(x.__traceback__) if f.filename == a[0]), str(x)[:900]); ERR.append('stopped')
    finally: b.close()
print('PROBLEMS' if ERR else 'ALL FINE', len(ERR), ERR[:10])
print('pictures:', OUT); sys.exit(1 if ERR else 0)
