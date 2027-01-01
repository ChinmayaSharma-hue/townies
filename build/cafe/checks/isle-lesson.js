// The lesson, doing what each step asks, then on into a game with the ferryman.
//A lw-lesson-1
click('Low Water'); await wait(100); click('Show me how'); await wait(100); return $('.teach').innerText;
//A lw-lesson-hut
click('Next'); click('Next'); click('Next'); await wait(50); return [$('.teach').innerText, $$('.cell.lit').length];
//A lw-lesson-swap
cell($('.cell.lit').dataset.cell); await wait(50); press('hut'); await wait(100); return $('.teach').innerText;
//A lw-lesson-deal
for (const g of [0, 1, 2, 3]) { const b = $(`[data-f=swg${g}]`); if (b.disabled) continue; b.click(); press('swh4'); if (!$('[data-f=swap]').disabled) break; } press('swap'); await wait(100); return $('.teach').innerText;
//A lw-lesson-offer
for (let k = 0; k < 2; k++) $$('[data-a=less]').find(b => !b.disabled && b.dataset.k !== '4').click(); press('more4'); await wait(50); return $('.isle-in').innerText;
//A lw-lesson-ship
press('offer'); await wait(1500); return $('.teach').innerText;
//A lw-lesson-last
if (!$('[data-f=ship]').disabled) press('ship'); await wait(200); return $('.teach').innerText;
//A lw-lesson-game
click('Play the ferryman'); await wait(200); return $('.isle-in').innerText;
