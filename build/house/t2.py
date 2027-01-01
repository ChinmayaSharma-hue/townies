# House: paint, keepsakes, other rooms, tunes, night, closing. Run at 1280x640 and at 390x780 --calm.
import json
A.go('house'); B.go('house'); ph = W < 600; tag = 'p-' if ph else 'w-'
A.shot(f'{tag}street.png'); A.click('Paint the front'); A.p.locator('.paint .sw').nth(1).locator('button').nth(6).click(); A.shot(f'{tag}paint.png'); A.p.keyboard.press('Escape'); A.wait(300)
fr = A.get('house:A:front'); print(fr); B.wait(200); check('B sees paint', B.js("return $('[data-house=A]').innerHTML.includes(ctx.store.get('house:A:front').roof?'':'zz')"))
svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>window.parent.hacked=1</script><rect width="100" height="100" fill="#1f6572"/><circle cx="50" cy="50" r="30" fill="#fbdf9a" onclick="alert(1)"/></svg>'
for k, v in {'bill': dict(kind='playbill', title='A test play <i>in two acts</i>', line='A test line.', at=1798800000000), 'cup': dict(kind='trophy', title='Test cup', at=1798800000000), 'ros': dict(kind='rosette', title='Test prize', colour='teal', at=1798800000000), 'pic': dict(kind='picture', title='Test picture', svg=svg, at=1798800000000), 'odd': dict(title=None), 'bad': 7}.items(): A.p.evaluate('([k,v])=>ctx.store.set(k,v)', ['keepsakes:A:' + k, v])
A.click('Go in'); A.click('Arrange'); A.p.get_by_label('Cupboard').select_option('Won'); n = A.p.locator('.panel .th').count(); check('six keepsakes', n == 6, n)
for i in range(6): A.p.locator('.panel .th').nth(i).click(); A.wait(100)
A.shot(f'{tag}won.png'); A.p.locator('.panel .th').nth(0).click(); check('once only', 'already out' in A.text('.say')); check('script did not run', not A.js('return window.hacked||0'))
for s in ['Beds','Light','Rugs','Walls','Oddities','Kitchen','Plants']:
    A.p.get_by_label('Cupboard').select_option(s); A.p.locator('.panel .th').nth(1).click(); A.wait(60)
A.shot(f'{tag}busy.png'); A.click('Done'); A.p.locator('.thing[aria-label="Test cup"]').press('Enter'); A.shot(f'{tag}cup.png'); A.p.keyboard.press('Escape'); A.wait(200)
A.click('Bedroom'); A.shot(f'{tag}bed.png'); A.click('Kitchen'); A.shot(f'{tag}kitchen.png')
if ph: # drag by touch-size screen with the mouse
    A.click('Arrange'); A.shot('p-kitchen-arr.png')
B.click('Visit'); B.click('Leave something'); B.shot(f'{tag}leave.png'); B.p.get_by_role('textbox').fill('one'); B.click('Leave it on the step')
# both writing at once, and twice
r = A.js("const f=v=>[...(v||[]).filter(x=>x.id!=='t'),{id:'t',from:'B',k:'note',c:'red',wrap:'red',at:Date.now(),note:''}];await ctx.store.patch('house:A:step',f);await ctx.store.patch('house:A:step',f);return ctx.store.get('house:A:step').length"); check('patch twice is once', r == 2, r)
# tunes
A.click('Done') if ph else None; A.js("const r=ctx.store.get('house:A:room:kitchen')||{wall:['plain','sky'],floor:['lino','sky'],view:'sea',items:[]};r.items.push({id:'pp',k:'piano',x:200,y:460,c:'oak'});await ctx.store.set('house:A:room:kitchen',r)"); A.click('Front room'); A.click('Kitchen'); A.p.locator('.thing[aria-label*="piano"]').press('Enter'); A.wait(300)
A.click('Back outside'); check('shut is clean', A.js("window.shut();return $('#place').children.length") == 0)
for h_, nm in [(0, 'n0'), (6, 'n6'), (12, 'n12')]:
    if not ph: B.go('house', ahead=h_*3600); B.shot(f'w-{nm}.png')
