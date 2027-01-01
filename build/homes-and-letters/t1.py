# All four places opened from the real main page, leaving each by its own button, and a piece of furniture dragged by touch. Run at 1280x640 and at 390x780 (the touch part only there).
A.go('house'); A.js("await ctx.store.set('names',{A:'First',B:'Second'})")
for i, (id, head) in enumerate([('house', 'Your house'), ('post', 'The post office'), ('library', 'The library'), ('work', 'Your list')]):
    A.p.goto(f'https://town.test/web/index.html?me=A&n={i}#{id}'); A.p.get_by_role('heading', name=head, exact=True).wait_for(timeout=20000)
    if A.p.get_by_role('button', name='Start for two').count(): A.p.locator('#over input').nth(0).fill('First'); A.p.locator('#over input').nth(1).fill('Second'); A.click('Start for two'); A.p.get_by_role('heading', name=head, exact=True).wait_for(timeout=20000); A.wait(500)
    A.shot(f'host-{id}.png'); top = A.js("const b=[...$$('#place button')].find(b=>b.textContent==='Back to town').getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2).closest('button')?.textContent"); check(id + ': the way out is not covered', top == 'Back to town', top)
    A.js("location.hash='map'"); A.wait(1500); check(id + ': leaves nothing behind', A.p.locator('.p-' + id).count() == 0)
A.go('house'); A.click('Go in'); A.click('Arrange'); b = A.p.locator('.thing[aria-label="Floor lamp"] .hit').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2; cdp = ctx0.new_cdp_session(A.p)
touch = lambda t, px, py: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': px, 'y': py}]})
if W < 600: # the wide page has no touch screen
    touch('touchStart', x, y)
    for k in range(1, 9): touch('touchMove', x - 8 * k, y)
    touch('touchEnd', 0, 0); A.wait(700); it = next(i for i in A.get('house:A:room:front')['items'] if i['k'] == 'floorlamp'); check('dragged by touch', it['x'] < 860, it)
