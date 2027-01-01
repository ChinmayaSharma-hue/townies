"""Puts several pictures in one, to look at them quickly. python3 tools/dev.py run build/homes-and-letters/tile.py out.png in1.png in2.png ... (phone pictures: put 390 in the out name)"""
import sys
from playwright.sync_api import sync_playwright
import base64, pathlib
fs = sys.argv[2:]; w = 640 if '390' not in sys.argv[1] else 390
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); g = b.new_page(viewport={'width': w * (2 if w == 640 else 4) + 10, 'height': 400})
    g.set_content('<body style="margin:0;display:flex;flex-wrap:wrap;gap:5px;background:#f0f">' + ''.join(f'<img style="width:{w}px" src="data:image/png;base64,{base64.b64encode(pathlib.Path(f).read_bytes()).decode()}">' for f in fs)); g.wait_for_timeout(300); g.screenshot(path=sys.argv[1], full_page=True); b.close()
