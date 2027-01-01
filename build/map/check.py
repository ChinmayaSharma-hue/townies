"""Uses the map as both players with a real mouse, keyboard and touch, then measures frame times. About a minute. Exits 1 if anything fails.
python3 tools/dev.py run build/map/check.py [folder for pictures]"""
import sys, json, pathlib, mimetypes
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None; bad = []
def ok(name, yes, more=''):
    if not yes and name in bad: return
    print('ok  ' if yes else 'FAIL', name, more); bad.extend([] if yes else [name])
def serve(r):
    p = (R / r.request.url.split('town.test/', 1)[1].split('?')[0]).resolve()
    r.fulfill(body=p.read_bytes(), content_type='text/javascript' if p.suffix == '.js' else mimetypes.guess_type(p.name)[0] or 'text/plain') if p.is_file() and R in p.parents else r.fulfill(status=404, body='missing')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--mute-audio'])
    def world(w=1280, h=640, **k): c = b.new_context(viewport={'width': w, 'height': h}, **k); c.route('http://town.test/**', serve); return c
    def page(c, me, q=''):
        g = c.new_page(); g.on('pageerror', lambda e: ok('no errors', False, str(e))); g.on('console', lambda m: m.type == 'error' and 'favicon' not in m.text and '404' not in m.text and ok('no console errors', False, m.text))
        g.goto(f'http://town.test/web/dev.html?place=map&me={me}&seed=3{q}'); g.wait_for_function('window.ready'); g.evaluate('ctx.went=[];ctx.go=id=>ctx.went.push(id);townMap.setHour(12)'); g.wait_for_timeout(900); return g
    def snap(g, n): out and g.screenshot(path=str(out / (n + '.png')))
    c = world(); A = page(c, 'A'); B = page(c, 'B')
    ok('both browsers hold the same layout', A.evaluate("JSON.stringify(ctx.store.get('map:layout'))") == B.evaluate("JSON.stringify(ctx.store.get('map:layout'))"))
    ok('both draw every building in the same spot', A.evaluate("JSON.stringify(Object.values(townMap.scene.byId).map(b=>[b.id,b.x,b.y]))") == B.evaluate("JSON.stringify(Object.values(townMap.scene.byId).map(b=>[b.id,b.x,b.y]))"))
    A.bring_to_front(); marks = A.evaluate("[...document.querySelectorAll('.tm-mark')].map(e=>e.dataset.place)")
    ok('landmarks at month 0', sorted(marks) == sorted(['desk', 'council', 'cafe', 'theatre', 'library', 'post', 'house', 'work']), str(marks))
    for p in marks: A.click(f'.tm-mark[data-place={p}]')
    ok('labels open places', A.evaluate('ctx.went') == marks)
    A.evaluate('ctx.went=[]'); p = A.evaluate("townMap.at('hall')"); A.mouse.click(p['x'], p['y'] + 8); ok('the building itself opens too', A.evaluate('ctx.went') == ['council'])
    A.evaluate("ctx.went=[];document.querySelector('canvas').focus()"); A.keyboard.press('Tab'); A.keyboard.press('Enter'); ok('keyboard reaches landmarks', A.evaluate('ctx.went') == ['desk'])
    k = A.evaluate("ctx.town.S.homes.filter(k=>k.hh).map(k=>[k.id,townMap.at(k.id)]).find(([,p])=>p.y>380&&p.y<540&&p.x>360&&p.x<1100)"); A.mouse.move(k[1]['x'], k[1]['y']); A.wait_for_timeout(100)
    ok('hover names a home', A.inner_text('.tm-tip').startswith('The '), A.inner_text('.tm-tip')); A.mouse.click(k[1]['x'], k[1]['y']); ok('tap shows a home', 'household' in A.inner_text('.tm-card h2'), A.inner_text('.tm-card').replace('\n', ' | ')); A.wait_for_timeout(200); snap(A, 'card')
    A.keyboard.press('Escape'); ok('escape closes', not A.is_visible('.tm-card'))
    s = A.evaluate('ctx.town.S.hh[5].people[0].name+" "+ctx.town.S.hh[5].name'); A.fill('.tm-find input', s[:-1]); A.keyboard.press('Enter'); A.wait_for_timeout(900); ok('search flies to a person', s.split()[1] in A.inner_text('.tm-card h2'), s); snap(A, 'search')
    A.evaluate("townMap.close();townMap.look({x:1500,y:700,z:2.4})"); got = None
    for _ in range(60):
        A.wait_for_timeout(250); got = A.evaluate("townMap.people.find(p=>p.x>340&&p.x<1200&&p.y>140&&p.y<560)")
        if got: break
    if got: A.mouse.click(got['x'], got['y'])
    ok('tap shows a person', bool(got) and A.is_visible('.tm-card') and got['name'] == A.inner_text('.tm-card h2'), str(got)); snap(A, 'person'); A.evaluate('townMap.close();townMap.home()'); A.wait_for_timeout(800)
    v = A.evaluate('townMap.view'); A.mouse.move(700, 590); A.mouse.down(); A.mouse.move(500, 500, steps=8); A.mouse.up(); A.wait_for_timeout(500); u = A.evaluate('townMap.view'); ok('drag pans', u['x'] > v['x'] + 100); A.mouse.wheel(0, -400); A.wait_for_timeout(300); ok('wheel zooms', A.evaluate('townMap.view.z') > u['z'])
    B.bring_to_front(); B.evaluate("window.got='none';townMap.home();void townMap.plan(p=>{window.got=p})"); B.wait_for_timeout(900); B.mouse.click(760, 600); B.wait_for_timeout(200); snap(B, 'plan'); B.keyboard.press('ArrowRight'); B.click('.tm-plan .tm-btn'); st = B.evaluate('got'); ok('drawing a street returns it', isinstance(st, dict) and set(st) == {'kind', 'x', 'y', 'd'}, json.dumps(st))
    want = A.evaluate("ctx.store.get('map:layout').plans[0]"); r = A.evaluate("""async st=>{const {layout,streetAt}=await import('/web/map/layout.js');const S=JSON.parse(JSON.stringify(ctx.town.S));const L0=ctx.store.get('map:layout');ctx.town.E.council.apply?.(S,{});S.t++;S.council.projects.push({id:'jx',kind:'street',name:'Test Row',x:st.x,y:st.y,cost:10,left:5,months:2});const L=layout(S,L0);const s=L.streets.find(s=>s.name==='Test Row');S.council.projects=[];S.map.districts.push({id:S.map.districts.length,name:'Test Row',x:st.x,y:st.y,zone:'homes',lots:18});const M=layout(S,L);return [s&&[s.r,s.a,s.b],M.streets.filter(s=>s.name==='Test Row').length,M.streets.length-L.streets.length]}""", st)
    ok('the street is built exactly there, once', r == [[want['r'], want['a'], want['b']], 1, 0], str(r)); B.evaluate("void townMap.plan(p=>{window.got=p})"); B.keyboard.press('Escape'); ok('never mind returns null', B.evaluate('got') is None)
    A.evaluate("ctx.town.lockIn()"); B.evaluate("ctx.town.lockIn()"); B.wait_for_timeout(900); ok('a month later both still agree', A.evaluate('ctx.town.month') == 1 and B.evaluate('ctx.town.month') == 1 and A.evaluate("JSON.stringify(Object.values(townMap.scene.byId).map(b=>[b.id,b.x,b.y]))") == B.evaluate("JSON.stringify(Object.values(townMap.scene.byId).map(b=>[b.id,b.x,b.y]))"))
    B.evaluate('shut()'); ok('closing leaves nothing behind', B.evaluate("document.querySelectorAll('.townmap').length") == 0); c.close()
    # A player in another time zone sees the same hour: the light comes from one town clock.
    c = world(timezone_id='Asia/Kolkata'); A = page(c, 'A'); z = A.evaluate("ctx.store.get('map:zone')"); ok('town clock kept', z == 330, str(z)); c.close()
    # Touch: pinch and tap on a phone.
    c = world(390, 780, has_touch=True, is_mobile=True, device_scale_factor=2); A = page(c, 'A'); d = c.new_cdp_session(A); z = A.evaluate('townMap.view.z')
    T = lambda kind, *p: d.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(p)]})
    T('touchStart', (150, 400), (230, 400)); [T('touchMove', (150 - i * 8, 400), (230 + i * 8, 400)) for i in range(1, 9)]; T('touchEnd'); A.wait_for_timeout(300); ok('pinch zooms', A.evaluate('townMap.view.z') > z * 1.8); k = A.evaluate("ctx.town.S.homes.filter(k=>k.hh).map(k=>[k.id,townMap.at(k.id)]).find(([,p])=>p.x>20&&p.x<300&&p.y>140&&p.y<640)")
    A.touchscreen.tap(k[1]['x'], k[1]['y']); A.wait_for_timeout(300); ok('tap on a phone shows a card', A.is_visible('.tm-card')); snap(A, 'phone-card'); ok('no sideways overflow', A.evaluate('document.documentElement.scrollWidth') == 390); c.close()
    # Frame times at 1,000 homes: six seconds of panning and zooming, at ordinary and retina sharpness.
    for w, h, x in [(1280, 640, 1), (1440, 900, 2), (390, 780, 2)]:
        c = world(w, h, device_scale_factor=x); A = page(c, 'A', '&homes=1000')
        r = A.evaluate("""async()=>{const f=[];let on=1,l=performance.now();(function t(n){f.push(n-l);l=n;on&&requestAnimationFrame(t)})(l);townMap.perf(1);const t0=performance.now();await new Promise(done=>{(function go(){const t=(performance.now()-t0)/1000;if(t>6)return done();townMap.look({x:1500+900*Math.sin(t*1.3),y:650+350*Math.sin(t*.9),z:1.5*Math.exp(1.0*Math.sin(t*.8))});requestAnimationFrame(go)})()});on=0;f.splice(0,2);f.sort((a,b)=>a-b);return {frames:f.length,mid:f[f.length>>1],p95:f[f.length*.95|0],worst:f[f.length-1],map:townMap.perf()}}""")
        print(f'{w}x{h} at {x}x, 1,000 homes:', json.dumps(r)); ok('95% of frames under 34 ms', r['p95'] < 34); c.close()
    b.close()
print('FAILED: ' + ', '.join(bad) if bad else 'All good.'); sys.exit(bool(bad))
