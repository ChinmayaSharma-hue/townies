"""Takes the pictures for the Gazette, the story screens and the first evening, as both players. Writes to the folder you name, or to townies-story in the computer's temporary folder. The notebook pictures (notes-*) give away part of the mystery: don't keep them in the repo.
  python3 tools/dev.py run build/story/look.py [only=part-of-a-name] [folder]"""
import json, pathlib, subprocess, sys, tempfile
R = pathlib.Path(__file__).resolve().parents[2]
only = next((a[5:] for a in sys.argv[1:] if a.startswith('only=')), '')
out = pathlib.Path(next((a for a in sys.argv[1:] if not a.startswith('only=')), pathlib.Path(tempfile.gettempdir()) / 'townies-story')); out.mkdir(parents=True, exist_ok=True)
TOWN = {'town:start': {'seed': 7, 'households': 0, 'skip': 14}, 'town:name': 'Lower Testing', 'names': {'A': 'Player A', 'B': 'Player B'}}
W = 'await wait(1500);'
SIZE = 'return [...$$(".stage,.scene,.book")].map(e=>[e.className,e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight].join(" "))'
STORY = W + '[...$$(".foot button")].find(b=>/word|story/.test(b.textContent)).click();await wait(500);'
NOTES = '[...$$(".bar button")].find(b=>b.textContent=="Notebook").click();await wait(200);[...$$("button")].find(b=>b.textContent=="Open it").click();await wait(200);'
KEYS = 'for(let i=0;i<4;i++){$(".btn").click();await wait(120)}'
NAME = KEYS + 'const i=$("#f-name");i.value="Little "+(ctx.me=="A"?"Testing":"Trying");$("form .btn").click();await wait(200);'
SHOTS = [
    # name, place, js for A, js for B (or None), state
    ('paper', 'gazette', W + SIZE, W + '$(".turn").click();' + SIZE, TOWN),
    ('shelf', 'gazette', W + '[...$$(".foot button")].find(b=>b.textContent=="All the papers").click();' + SIZE, None, TOWN),
    ('scene', 'gazette', STORY + '$(".opt").click();await wait(300);' + SIZE, STORY + 'await wait(400);' + SIZE, TOWN),
    ('notes', 'gazette', STORY + NOTES + SIZE, STORY + NOTES + SIZE, TOWN),
    ('empty', 'gazette', W + SIZE, STORY + SIZE, {'town:start': {'seed': 7}}),
    ('first-train', 'first', 'await wait(7500);return 1', None, {}),
    ('first-blank', 'first', '$(".btn").click();return 1', None, {}),
    ('first-keys', 'first', '$(".btn").click();$(".btn").click();$(".btn").click();await wait(200);return $(".box").innerText', '$(".btn").click();$(".btn").click();return $(".box").innerText', {}),
    ('first-name', 'first', NAME + 'return 1', NAME + 'await wait(200);return $(".box").innerText', {}),
    ('first-agree', 'first', NAME + 'return 1', KEYS + 'const y=[...$$("button")].find(b=>/^Yes to/.test(b.textContent));y.click();await wait(300);return [$(".box").innerText,ctx.store.get("town:name")]', {}),
    ('first-law', 'first', KEYS + 'await wait(100);$(".btn").click();await wait(200);$$(".law")[1].click();await wait(200);return [$(".box").scrollHeight,$(".box").clientHeight]', KEYS + '$(".btn").click();await wait(200);return $(".box").innerText', {'town:name': 'Lower Testing'}),
]
for name, place, a, b, state in SHOTS:
    if only not in name: continue
    f = out / 'state.json'; f.write_text(json.dumps(state), encoding='utf-8')
    for w, h in ((1280, 640), (390, 780)):
        cmd = [sys.executable, str(R / 'tools/shot.py'), place, str(out / f'{name}-{w}.png'), str(w), str(h), a, f'--state={f}'] + ([f'--two={b}'] if b else [])
        print('==', name, w); r = subprocess.run(cmd, cwd=R, capture_output=True, text=True, encoding='utf-8'); print(r.stdout, r.stderr[-1500:])
