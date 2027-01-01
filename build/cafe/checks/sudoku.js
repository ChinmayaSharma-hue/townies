// Sudoku through the screen: the daily as both players, one together (notes, drag, undo, hint, reload), a race, then the chalkboard.
//A sud-menu
click('Sudoku'); await wait(200); return $$('.sud-cards h3').map(x => x.textContent);
//A sud-daily-half
click('Start'); await until(() => $('.sud-grid')); await wait(1300); return fillIn(5);
//reload A
//A -
click('Sudoku'); await wait(200); const t = $('[data-do=daily]').textContent; click('Carry on'); await wait(200); return [t, $('.time').textContent, empties().length];
//A sud-daily-done
const a = await answers(), e = empties(), r = {}; tap(e[0]); key(String(a[e[0]] % 9 + 1)); click('Check'); r.check = said(); r.bad = $$('.bad').length;
click('Undo'); r.afterUndo = empties().length; click('Redo'); r.afterRedo = empties().length; click('Undo'); click('Hint'); r.hint = said(); click('Tell me why'); await wait(50); r.why = said();
for (const i of e.slice(1)) { tap(i); key(String(a[i])); } tap(e[0]); key(String(a[e[0]] % 9 + 1)); r.fullButWrong = said(); tap(e[0]); key(String(a[e[0]])); await wait(300); r.end = said(); r.events = window.events; return r;
//B sud-daily-b
click('Sudoku'); await wait(200); click('Start'); await until(() => $('.sud-grid')); await fillIn(); return [said(), window.events];
//A -
click('Another'); await wait(150); $('[data-level="1"]').click(); await wait(50); $('[data-do=tog]').click(); await until(() => $('.sud-grid')); return $('.sud-side h2').textContent;
//B sud-together-b
click('Another'); await wait(150); const quiet = $('.quiet').textContent; click('Carry on'); await until(() => $('.sud-grid')); const at = i => { const b = $('#sq' + i).getBoundingClientRect(); return { bubbles: true, clientX: b.x + 9, clientY: b.y + 9 }; };
$('#sq39').dispatchEvent(new PointerEvent('pointerdown', at(39))); for (const i of [40, 41, 42]) $('.sud-grid').dispatchEvent(new PointerEvent('pointermove', at(i))); dispatchEvent(new PointerEvent('pointerup')); const drag = $$('.sel').length;
tap(empties()[0]); key('3', { shiftKey: true }); key('5', { altKey: true }); await wait(100); const notes = $$('.sq i,.sq u').length; click('Undo'); click('Undo'); await wait(50); const after = $$('.sq i,.sq u').length; await fillIn(1); return { quiet, drag, notes, after };
//reload A
//A sud-together-done
click('Sudoku'); await wait(150); $('[data-do=tog-on]').click(); await wait(200); click('Hint'); await wait(50); await fillIn(); return [said(), window.events];
//B -
return [said(), (window.events || []).length];
//A -
click('Another'); await wait(150); $('[data-do=race]').click(); await until(() => $('[data-do=race-on]')); $('[data-do=race-on]').click(); await until(() => $('.sud-grid')); return $('.bars').textContent;
//B sud-race-b
click('Another'); await wait(150); click('Start my clock'); await until(() => $('.sud-grid')); await wait(1200); return fillIn(3);
//A sud-race-a
await wait(3000); await fillIn(); return [said(), $('.bars').innerHTML.match(/width:[\d.]+/g)];
//B -
await fillIn(); return [said(), window.events];
//A room-scores
const t = said(); click('Another'); await wait(100); click('Back to the room'); await wait(200); return [t, $('.board').innerText, window.events];
//B -
click('Another'); await wait(100); $('[data-do=race]').click(); await until(() => $('[data-do=race-on]')); $('[data-do=race-on]').click(); await until(() => $('.sud-grid')); click('Concede'); click('Yes'); await wait(200); const t = said(); click('Back'); await wait(100); return [t, $$('.sud-cards section')[3].textContent];
//B sud-solo
$('[data-do=solo]').click(); await until(() => $('.sud-grid')); await fillIn(20); click('Back'); await wait(100); const c = $('[data-do=solo-on]').textContent; $('[data-do=solo-on]').click(); await fillIn(); return [c, said()];
//A -
click('Sudoku'); await wait(100); $('[data-do=race-on]').click(); await until(() => $('.sud-grid')); await fillIn(); return [said(), window.events.at(-1)];
