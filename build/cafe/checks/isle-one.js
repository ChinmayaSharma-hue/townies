// Low Water on one shared screen: A's browser plays both seats, B's browser may only watch.
//A lw-one-plans
click('Low Water'); await wait(100); click('One shared screen'); await wait(100); return $('.isle-in').innerText;
//A lw-one
return autoplay('even', S => S.round >= 3 && S.phase === 'play', ['A', 'B']);
//B lw-one-watching
click('Low Water'); await wait(100); const t = $('.sud-cards p').textContent; click('Carry on'); await wait(100); const n = game().n; $$('[data-cell]').map(c => c.dataset.cell).forEach(cell); await wait(100); return [t, $('.isle-in').innerText, game().n === n];
//A lw-one-plans-held
press('open-plans'); const before = $('.held').hidden; $('[data-hold]').dispatchEvent(new PointerEvent('pointerdown')); return [before, $('.held').hidden, $('.held').innerText];
//A lw-one-deal
press('open-deal'); return ['less', 'more'].map(k => { const b = $$(`[data-a=${k}]`).filter(b => !b.disabled).at(k === 'less' ? 0 : -1), t = b.ariaLabel; b.click(); return t; });
//A lw-one-end
press('open-deal'); return [await autoplay('even', undefined, ['A', 'B']), window.events, ctx.store.get('cafe:score').isle];
//B -
return [window.events, ctx.store.get('cafe:score').isle];
