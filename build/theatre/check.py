"""Checks every spoken line of web/theatre/classics.js against the Project Gutenberg text it came from (words only, in order), and counts words in all plays.
Usage: check.py <folder with pg1519.txt ...>"""
import re, sys, pathlib
R = pathlib.Path(__file__).resolve().parents[2]; S = pathlib.Path(sys.argv[1]); sys.stdout.reconfigure(encoding='utf-8')
SRC = {'muchado': 1519, 'macbeth': 1533, 'earnest': 844, 'bear': 7986, 'scandal': 1929}
MOD = {'humourd':'humoured','bye':'by','efaith':'ifaith','batchelor':'bachelor','batchelors':'bachelors','laughd':'laughed','fooll':'fool','tho':'though'}
norm = lambda t: ' '.join(MOD.get(w, w) for w in re.sub(r"[^a-z0-9 ]", '', re.sub(r"[-—\s]+", ' ', re.sub(r"\[[^\]]*\]|_", ' ', t.replace('’', "'").replace('é', 'e').lower()))).split())
js = (R/'web/theatre/classics.js').read_text(encoding='utf-8'); bad = 0
for pid, n in SRC.items():
    src = norm((S/f'pg{n}.txt').read_text(encoding='utf-8')); body = js.split(f"id: '{pid}'")[1].split('text: `')[1].split('`')[0]; last = 0; total = 0
    if pid == 'bear': src = src[src.index('elena ivanovna popova'):]
    for l in body.splitlines():
        m = re.match(r'([A-Z])(?: \([^)]*\))?: (.*)', l)
        if not m: continue
        for bit in re.split(r'(?<=[.!?:;])["”]?\s+|\.\.\.+\s*|(?<=[a-z,])--|—', m[2]):
            b = norm(bit); total += len(b.split())
            if b and b not in src: bad += 1; print(pid, 'NOT IN SOURCE:', bit)
    print(pid, total, 'words checked')
print('problems', bad)
for f in ('plays-1', 'plays-2', 'classics'):
    t = (R/f'web/theatre/{f}.js').read_text(encoding='utf-8')
    for m in re.finditer(r"id: '(\w+)'.*?text: `(.*?)`", t, re.S):
        sp = ' '.join(x[1] for x in re.findall(r'^([A-Z])(?: \([^)]*\))?: (.*)$', m[2], re.M)); d = len(re.findall(r'^[>!]', m[2], re.M)); w = len(sp.split()); print(m[1], w, 'spoken words,', d, 'directions and cues, about', round((w/140*60 + d*5)/60, 1), 'minutes', sorted(set(re.findall(r'[^\x20-\x7e\n]', m[2]))))
