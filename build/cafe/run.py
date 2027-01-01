"""Opens a page from build/cafe and runs a script in it: python3 tools/dev.py run build/cafe/run.py sud.html build/cafe/sud1.js"""
import sys,json,pathlib,mimetypes
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parents[2]; sys.stdout.reconfigure(encoding='utf-8')
def serve(r):
    p=(R/r.request.url.split('town.test/',1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(),content_type='text/javascript' if p.suffix=='.js' else 'text/html') if p.is_file() else r.fulfill(status=404,body='no')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome'); g=b.new_page(); g.route('http://town.test/**',serve)
    g.on('console',lambda m:print(m.text)); g.on('pageerror',lambda e:print('EXC',e,(e.stack or '')[:600]))
    g.goto('http://town.test/build/cafe/'+sys.argv[1]); g.wait_for_function('window.ready',timeout=8000)
    print(json.dumps(g.evaluate('(async()=>{'+pathlib.Path(sys.argv[2]).read_text(encoding='utf-8')+'})()'),ensure_ascii=False,indent=None)); b.close()
