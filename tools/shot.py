"""shot.py place out.png width height ["js for player A, may be async"] [--two="js for player B"] [--calm] [--me=B] [--ahead=seconds] [--url=/web/other.html] [--state=file.json]
Opens web/places/<place>.js in web/dev.html and saves a picture. --two opens a second player in a second tab (picture: out-b.png).
--state is a JSON object of store keys to start from. Prints console messages and sideways or downward overflow. One browser each, so run only one at a time."""
import sys, json, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent; sys.stdout.reconfigure(encoding='utf-8')
a = [x for x in sys.argv[1:] if not x.startswith('--')]; o = dict((x[2:].split('=', 1) + [''])[:2] for x in sys.argv[1:] if x.startswith('--'))
place, out, w, h = a[0], a[1], int(a[2]), int(a[3]); js = a[4] if len(a) > 4 else ''
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--mute-audio', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 600, is_mobile=w < 600, reduced_motion='reduce' if 'calm' in o else 'no-preference'); c.route('http://town.test/**', serve)
    st = json.loads(pathlib.Path(o['state']).read_text(encoding='utf-8')) if o.get('state') else {}
    if st: c.add_init_script("if(!sessionStorage.seeded){sessionStorage.seeded=1;const s=%s;for(const k in s)if(localStorage.getItem('our-town:'+k)===null)localStorage.setItem('our-town:'+k,JSON.stringify(s[k]))}" % json.dumps(st))
    def page(me):
        g = c.new_page(); g.on('console', lambda m: print(me, m.type, m.text)); g.on('pageerror', lambda e: print(me, 'EXCEPTION', str(e), (e.stack or '')[:500]))
        g.goto('http://town.test' + (o['url'] + ('&' if '?' in o['url'] else '?') + 'me=' + me if o.get('url') else f"/web/dev.html?place={place}&me={me}&ahead={o.get('ahead', 0)}")); g.wait_for_timeout(900); return g
    def go(g, code, me):
        if code: print(me, 'js ->', json.dumps(g.evaluate('(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];' + code + '})()'), ensure_ascii=False))
        g.wait_for_timeout(300)
    def snap(g, f, me): print(me, 'size', g.evaluate('[document.documentElement.scrollWidth,document.documentElement.scrollHeight]'), 'of', [w, h]); g.screenshot(path=f)
    m = o.get('me', 'A'); A = page(m); B = page('B' if m == 'A' else 'A') if 'two' in o else None
    go(A, js, m)
    if B: go(B, o['two'], 'other'); snap(B, out.replace('.png', '-b.png'), 'other')
    snap(A, out, m); b.close()
