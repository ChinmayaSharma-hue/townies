"""Downloads the three typefaces, cut down to the characters the card uses, into web/fonts.css."""
import re, base64, pathlib, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
R = pathlib.Path(__file__).resolve().parent.parent
CH = ''.join(map(chr, range(32, 127))) + '“”‘’–—…·•×°½é→←↑↓♪£₹明日月あした'
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
def one(f):
    fam, w = f
    css = get(f'https://fonts.googleapis.com/css2?family={fam.replace(" ", "+")}:wght@{w}&display=swap&text={urllib.parse.quote(CH)}').decode()
    u = re.findall(r'url\((https://[^)]+)\)', css); assert len(u) == 1, (fam, len(u))
    b = get(u[0]); return f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{base64.b64encode(b).decode()}) format('woff2')}}", len(b)
with ThreadPoolExecutor(5) as ex: r = list(ex.map(one, [('Dela Gothic One', 400), ('Zen Maru Gothic', 500), ('Zen Maru Gothic', 700), ('Zen Maru Gothic', 900), ('Klee One', 600)]))
(R/'web/fonts.css').write_text('\n'.join(x[0] for x in r), encoding='utf-8'); print([x[1] for x in r])
