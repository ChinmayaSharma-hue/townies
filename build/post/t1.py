# Post office: drafts, sealing by date and occasion, arrival, taking back, a full store, closing mid-letter. Run at 1280x640 and at 390x780 --calm.
import datetime
ENVS = "const o=[];for(const k of await ctx.store.keys('post:env:'))o.push(ctx.store.get(k));return o"
A.go('post'); B.go('post'); A.shot('empty.png')
A.click('Write a letter'); tx = 'A test letter.\n<img src=x onerror=alert(1)> & "quotes"\n\nSecond paragraph, for length.'; A.p.get_by_label('Your letter').fill(tx); A.wait(800); check('kept', 'Kept in your drafts' in A.text()); A.shot('write.png')
A.go('post'); A.click('Drafts (1)'); A.shot('drafts.png'); check('B has no draft', B.js("return !ctx.store.mine.get('post:drafts')")); A.p.locator('.env').click(); check('draft survives reload', A.p.get_by_label('Your letter').input_value() == tx)
A.click('Seal it and post it'); A.wait(400); check('B told', 'has just come in' in B.text('.say')); check('draft gone', not A.js("return ctx.store.mine.get('post:drafts').length")); B.shot('arrived.png')
check('words folded', 'test letter' not in str(A.js("const o=[];for(const k of await ctx.store.keys('post:'))o.push(ctx.store.get(k));return o")))
B.p.locator('.env.fresh').click(); B.wait(900); B.shot('read.png'); check('words exact', B.p.locator('.words').inner_text() == tx, B.p.locator('.words').inner_text()); B.p.keyboard.press('Escape'); A.click('Sent'); A.wait(); check('sender sees opened', 'Opened' in A.text('.shelf'))
# empty, then a date
B.click('Write a letter'); B.click('Seal it and post it'); check('empty refused', 'nothing on the page' in B.text('.say')); B.p.get_by_label('Your letter').fill('Dated test letter.'); B.p.get_by_label('On a date').check(); B.click('Seal it and post it'); check('needs a day', 'Pick the day' in B.text('.say'))
B.js("await ctx.store.set('house:A:front',{zone:'Asia/Kolkata'})"); B.p.get_by_label('On an occasion').check(); B.p.get_by_label('On a date').check()
B.p.get_by_label('Opens on').fill(B.js("return new Date(Date.now()+2*864e5).toISOString().slice(0,10)")); B.p.get_by_label('Opens at').fill('08:00'); B.shot('date.png'); B.wait(700); B.click('Seal it and post it'); B.wait()
e = next(v for v in B.js(ENVS) if v.get('kind') == 'date'); check('08:00 in Kolkata is 02:30 UTC', datetime.datetime.fromtimestamp(e['opens'] / 1000, datetime.timezone.utc).strftime('%H:%M') == '02:30', e)
A.click('For you'); A.wait(); A.p.locator('.env').first.click(); A.shot('notyet.png'); check('stays shut', 'Not yet' in A.text('dialog')); A.p.keyboard.press('Escape')
# occasion
B.click('Write a letter'); B.p.get_by_label('Your letter').fill('Occasion test letter.'); B.p.get_by_label('On an occasion').check(); B.click('you can’t sleep'); B.shot('when.png'); B.click('Seal it and post it'); B.wait()
A.p.locator('.env.fresh').click(); A.shot('occasion.png'); A.click('Not yet'); check('still sealed', A.p.locator('.env.fresh').count() == 1); A.p.locator('.env.fresh').click(); A.click('It’s time'); A.wait(900); check('opens', 'Occasion test' in A.text('.words')); A.p.keyboard.press('Escape'); A.wait(300); A.shot('list.png')
# take back the dated one, then post it again
B.click('Sent'); B.p.locator('.env', has_text='Opens').click(); B.shot('sent.png'); B.click('Take it back'); B.wait(600); check('back in drafts', 'Dated test' in B.text('.shelf')); A.wait(); check('gone for A', 'Opens' not in A.text('.shelf'))
B.p.locator('.env').first.click(); B.wait(300); B.click('Seal it and post it'); B.wait(500)
e2 = [v for v in B.js(ENVS) if v.get('kind') == 'date'][0]; check('moment kept after taking back', e2['opens'] == e['opens'], (e, e2))
A.go('post', ahead=3 * 86400); A.wait(300); A.p.locator('.env.fresh').click(); A.wait(900); check('opens after the date', 'Dated test' in A.text('.words')); A.go('post'); A.wait(200); check('reload keeps both', A.p.locator('.env').count() == 2)
# a full store keeps the words, and a second try posts one letter
B.go('post'); B.click('Write a letter'); B.p.get_by_label('Your letter').fill('Full store test.'); B.wait(700); FILL(B); B.click('Seal it and post it'); B.wait(); check('says it is full', 'no room' in B.text('.say'), B.text('.say')); check('words still there', B.p.get_by_label('Your letter').input_value() == 'Full store test.'); EMPTY(B); B.click('Seal it and post it'); B.wait(500); check('second try works', A.p.locator('.env.fresh').count() == 1)
B.click('Write a letter'); B.p.get_by_label('Your letter').fill('Closing test'); B.js("window.shut()"); B.wait(300); check('closing keeps the draft', B.js("return ctx.store.mine.get('post:drafts')[0].first") == 'Closing test')
