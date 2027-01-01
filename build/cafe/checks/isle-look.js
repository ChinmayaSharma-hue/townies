// Low Water, a look at each panel: menu, secret plans, settling, the stall, a deal, own plans, a field. Good for checking phone size (add 390 780).
//A lw-menu
click('Low Water'); await wait(200); return 1;
//A lw-plans
window.solo = 1; click('Play'); await wait(300); return 1;
//A lw-play
return autoplay('even', S => S.round >= 3 && S.turn === 'A' && S.phase === 'play');
//A lw-field
cell($('.cell.lit, .cell').dataset.cell); await wait(50); return $('.isle-in').innerText;
//A lw-stall
press('open-swap'); $$('[data-a=sw-g]').find(b => !b.disabled).click(); press('swh4'); return $('.isle-in').innerText;
//A lw-deal
press('open-deal'); $$('[data-a=less]').find(b => !b.disabled).click(); $$('[data-a=more]').filter(b => !b.disabled).at(-1).click(); return $('.isle-in').innerText;
//A lw-own-plans
press('open-plans'); return $('.isle-in').innerText;
