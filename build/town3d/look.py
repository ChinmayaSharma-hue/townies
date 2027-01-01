"""Pictures and speed of the 3D town, using the real graphics chip (tools/shot.py draws 3D without it, which is slow).
  python3 tools/dev.py run build/town3d/look.py NAME [homes] [skip] [width] [height] ["js to run first"]     -> build/town3d/NAME.png"""
import sys, json, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent.parent; a = sys.argv[1:] + [''] * 6; name, homes, skip, w, h, js = a[0], a[1] or 0, a[2] or 0, int(a[3] or 1280), int(a[4] or 720), a[5]
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=' + ('metal' if sys.platform == 'darwin' else 'default'), '--mute-audio']); g = b.new_page(viewport={'width': w, 'height': h}); g.route('http://town.test/**', serve)
    g.on('console', lambda m: print(m.type, m.text[:600])); g.on('pageerror', lambda e: print('EXCEPTION', str(e), (e.stack or '')[:700])); g.goto(f'http://town.test/web/dev.html?place=town3d&me=A&homes={homes}&skip={skip}'); g.wait_for_function('window.ready', timeout=60000); g.wait_for_timeout(1200)
    print('js ->', json.dumps(g.evaluate('(async()=>{const t=window.town3d,wait=ms=>new Promise(r=>setTimeout(r,ms)),$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];' + js + '})()'), ensure_ascii=False)); g.wait_for_timeout(2200); print('perf', g.evaluate('window.town3d.perf?.()')); print('chip', g.evaluate("(()=>{const c=document.createElement('canvas').getContext('webgl2'),e=c.getExtension('WEBGL_debug_renderer_info');return e?c.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})()")); g.screenshot(path=str(R / 'build/town3d' / (name + '.png'))); b.close()
