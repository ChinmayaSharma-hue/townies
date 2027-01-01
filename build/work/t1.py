# Work station: shared clock, lists, yesterday's leftovers, call link, sounds. Run at 1280x640 and at 390x780 --calm.
import datetime
A.go('work'); B.go('work'); B.wait(300); A.wait(300); check('A sees B at desk', 'At their desk' in A.text()); check('B sees A at desk', 'At their desk' in B.text()); A.shot('idle.png')
r = A.js("const {at}=await import('/web/places/work.js'),v={start:0,work:25,rest:5},m=60000;return [0,24.5*m,25*m,29.9*m,30*m,61*m].map(t=>{const q=at(v,t);return [q.round,q.rest,Math.round(q.left/1000)]})"); check('clock sums', r == [[1, False, 1500], [1, False, 30], [1, True, 300], [1, True, 6], [2, False, 1500], [3, False, 1440]], r)
A.click('Start'); A.wait(1200); ta, tb = A.text('.time'), B.text('.time'); print(ta, tb); check('same time on both', ta == tb); check('B sees work', 'Work, round 1' in B.text('.word'))
B.click('Pause'); B.wait(1300); p = A.text('.time'); A.wait(1200); check('paused for both', A.text('.time') == p and 'Paused' in A.text('.word')); A.click('Carry on'); A.wait(1400); check('carries on from there', A.text('.time') != p and B.text('.time') != p); A.shot('running.png')
A.go('work'); check('reload keeps the clock', 'Work, round 1' in A.text('.word'))
A.js("await ctx.store.patch('work:timer',v=>({...v,start:Date.now()-25*60000+2500}))"); A.wait(3200); check('turns to rest', 'Rest, round 1' in A.text('.word') and 'Rest, round 1' in B.text('.word')); check('one event', A.js("return (window.events||[]).filter(e=>e.type==='work.round').length") == 1); A.shot('rest.png')
A.click('Stop'); B.wait(200); check('stopped for both', B.p.get_by_role('button', name='Start', exact=True).count() == 1)
# both press start at the same moment, and a repeated pause
A.click('Start'); B.js("await ctx.store.patch('work:timer',v=>v||{id:'x',by:'B',start:Date.now(),work:1,rest:1})"); check('first start wins', A.get('work:timer')['by'] == 'A'); A.click('Stop')
# lists
A.p.get_by_label('Add to your list').fill('<b>Test job</b> one'); A.p.keyboard.press('Enter'); A.wait(200); check('typing can go on', A.js("return document.activeElement.type") == 'text'); A.p.keyboard.type('Test job two'); A.p.keyboard.press('Enter'); A.wait(200)
check('B sees list, escaped', '<b>Test job</b> one' in B.text()); A.p.get_by_role('checkbox', name='Test job two').check(); A.wait(200); check('B sees done', B.p.locator('.done').count() == 1); check('B cannot tick it', B.p.get_by_role('checkbox', name='Test job two').count() == 0)
for i in range(9): A.p.get_by_label('Add to your list').fill(f'Another thing that needs doing, number {i}'); A.p.keyboard.press('Enter'); A.wait(80)
A.shot('lists.png'); B.shot('lists-b.png'); check('Add button on screen', A.js("const r=$('form .btn').getBoundingClientRect();return innerWidth<600||r.bottom<=innerHeight"))
y = (datetime.date.today() - datetime.timedelta(days=2)).isoformat(); B.p.evaluate("k=>ctx.store.set(k,{items:[{id:'o1',t:'Old test job',done:false},{id:'o2',t:'Old done job',done:true}]})", 'work:list:B:' + y); B.go('work'); B.wait(300); B.p.get_by_role('button', name='Bring over 1 unfinished').click(); B.wait(500); check('brought over once', B.text().count('Old test job') == 1 and B.p.get_by_role('button', name='Bring over').count() == 0, B.text()); B.click('Take off the list: Old test job'); B.wait(300); check('taken off and not offered again', 'Old test job' not in B.text() and 'Bring over' not in B.text())
# link
A.click('Add a call link')
for bad in ['javascript:alert(1)', 'http://example.com/x', 'https://a:b@example.com', 'data:text/html,x', 'hello']: A.p.get_by_label('Call link').fill(bad); A.js("$('dialog form').noValidate=true"); A.click('Keep it'); check('refused ' + bad, A.p.locator('dialog').count() == 1 and 'https' in A.text('dialog .say'))
A.shot('link.png'); A.p.get_by_label('Call link').fill('https://call.example.com/room?x=1'); A.click('Keep it'); A.wait(300); l = B.p.get_by_role('link', name='Join the call'); check('B gets link', l.get_attribute('href') == 'https://call.example.com/room?x=1' and 'noopener' in l.get_attribute('rel'))
B.js("await ctx.store.set('work:call',{url:'javascript:alert(1)'})"); A.wait(200); check('bad stored link not shown', A.p.get_by_role('link').count() == 0)
# sounds
lv = A.js("""const {hum}=await import('/web/rooms/hum.js');const C=AudioContext.prototype,o=[];let cur;const add=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...x){if(d===this.context.destination){const an=this.context.createAnalyser();an.fftSize=32768;add.call(this,an);cur=an;}return add.call(this,d,...x)};
for(const k of ['rain','train','cafe','fire']){const s=hum(k,1);await wait(2600);const d=new Float32Array(32768);cur.getFloatTimeDomainData(d);o.push([k,+Math.sqrt(d.reduce((a,x)=>a+x*x,0)/d.length).toFixed(4),+Math.max(...d.map(Math.abs)).toFixed(3)]);s.stop();await wait(1000)}AudioNode.prototype.connect=add;return o"""); print('level and peak at full volume', lv); check('every sound sounds and none clips', all(.01 < q[1] and q[2] < 1 for q in lv), lv)
A.click('Rain'); A.shot('sound.png'); check('rain is on', A.p.get_by_role('button', name='Rain', exact=True).get_attribute('aria-pressed') == 'true'); A.click('Fire'); A.click('Fire'); check('off again', A.p.get_by_role('button', name='Fire').get_attribute('aria-pressed') == 'false')
A.js("window.shut()"); B.wait(300); check('leaving is seen', 'Not at their desk' in B.text())
