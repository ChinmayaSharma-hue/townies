"""Plays the cafe through the real screen as both players: python3 tools/dev.py run build/cafe/play.py SCRIPT.js [width height]
SCRIPT.js is cut into blocks. A line '//A name' or '//B name' starts a block that runs in that player's tab (as the body of an async function) and saves
build/cafe/shots/name.png after it ('-' for no picture). '//reload A' reloads that tab. Prints what each block returns, page errors, and overflow.
Blocks can use wait, $, $$, click('button text'), until(fn) and key('5', {shiftKey: true}). One browser at a time."""
import sys, json, pathlib, mimetypes, re
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; sys.stdout.reconfigure(encoding='utf-8'); a = sys.argv[1:]
w, h = (int(a[1]), int(a[2])) if len(a) > 2 else (1280, 640); shots = R / 'build/cafe/shots'; shots.mkdir(exist_ok=True)
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    if p.is_file() and R in p.parents: r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain')
    else: r.fulfill(status=404, body='missing')
blocks = re.split(r'^//(A|B|reload) *(.*)$', pathlib.Path(a[0]).read_text(encoding='utf-8'), flags=re.M)
HELP = (pathlib.Path(__file__).parent / 'checks/help.js').read_text(encoding='utf-8')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--mute-audio']); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 600, is_mobile=w < 600); c.route('http://town.test/**', serve); P = {}
    def page(me):
        if me not in P:
            g = P[me] = c.new_page(); g.on('console', lambda m: print(me, m.type, m.text)); g.on('pageerror', lambda e: print(me, 'EXCEPTION', e, (e.stack or '')[:400]))
            g.goto('http://town.test/web/dev.html?place=cafe&town=0&me=' + me); g.wait_for_function('window.ready')
        return P[me]
    try:
        for who, name, code in zip(blocks[1::3], blocks[2::3], blocks[3::3]):
            name = name.strip()
            if who == 'reload': g = page(name); g.reload(); g.wait_for_function('window.ready'); continue
            g = page(who); print(who, name, '->', json.dumps(g.evaluate('(async()=>{' + HELP + code + '\n})()'), ensure_ascii=False)); g.wait_for_timeout(200)
            s = g.evaluate('[document.documentElement.scrollWidth,document.documentElement.scrollHeight]')
            if s[0] > w or (s[1] > h and w > 600): print('   OVERFLOW', s)
            if name != '-': g.screenshot(path=str(shots / (name + '.png')))
    finally: b.close()
