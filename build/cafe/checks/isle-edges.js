// Low Water odds and ends: keyboard only, putting a game away, both browsers finishing together, CR winning on the chalkboard, and a late visitor to a finished game.
//A -
click('Low Water'); await wait(100); click('Two screens'); await wait(100); $$('.plans button')[0].click(); $$('.plans button')[2].click(); press('keep'); await wait(100); await ctx.store.patch('cafe:isle:game', s => ({ ...s, turn: 'A', first: 'A' })); await wait(100);
const c = $('.cell.lit'), i = +c.dataset.cell; c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(150); return [game().cells[i].b, document.activeElement.dataset.cell === String(i)];
//B -
click('Low Water'); await wait(100); click('Put this game away'); const t = $('[data-do=away]').textContent; click('Yes, put it away'); await wait(150); return [t, game(), !!$('[data-do=two]')];
//A -
return [!!$('[data-do=two]'), game()];
//A -
const I = await import('/web/cafe/isle.js'), B = await import('/web/cafe/isle-bot.js'); let S; for (let seed = 1; ; seed++) { S = { ...I.newGame({ seed, mode: 'two', id: 'cr-wins' }), host: 'A' }; while (!(I.lastRound(S) && S.turn === S.order[1] && S.phase === 'play')) S = I.act(S, S.turn, B.move(S, S.turn, 'loner', [])); if (I.crScore(S) > 6 + Math.max(I.score(S, 'A'), I.score(S, 'B'))) break; }
await ctx.store.mine.set('cafe:isle:plans', { 'cr-wins': { A: { keep: ['sand', 'two'] } } }); await ctx.store.set('cafe:isle:game', S); await wait(100); click('Carry on'); await wait(100); return [S.turn, S.round, I.crScore(S)];
//B -
await ctx.store.mine.set('cafe:isle:plans', { 'cr-wins': { B: { keep: ['sand', 'two'] } } }); click('Carry on'); await wait(150); const S = game(), I = await import('/web/cafe/isle.js'); await ctx.store.patch('cafe:isle:game', s => I.act(s, s.turn, { do: 'end', plans: ['sand', 'two'] })); await wait(400); return [$('.isle-in h3').textContent, (window.events || []).length, ctx.store.get('cafe:score').isle];
//A lw-cr-wins
await wait(200); return [$('.isle-in h3').textContent, (window.events || []).length, game().told];
//reload B
//B lw-board-cr
click('Low Water'); await wait(150); click('Back to the room'); await wait(100); return [$('.board').innerText, (window.events || []).length];
