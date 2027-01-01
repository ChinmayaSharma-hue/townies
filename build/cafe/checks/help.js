// Small helpers put in front of every block that play.py runs.
const wait = ms => new Promise(r => setTimeout(r, ms)), $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const click = t => { const b = $$('button').find(b => b.textContent.includes(t) && b.offsetParent); if (!b) throw Error('no button ' + t); if (b.disabled) throw Error('disabled ' + t); b.click(); };
const until = async (f, ms = 25000) => { for (let t = 0; t < ms; t += 50) { const x = f(); if (x) return x; await wait(50); } throw Error('waited too long: ' + f); };
const key = (k, o = {}) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, code: /^[0-9]$/.test(k) ? 'Digit' + k : k, bubbles: true, cancelable: true, ...o }));
// sudoku
const tap = i => { $('#sq' + i).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); dispatchEvent(new PointerEvent('pointerup')); };
const empties = () => $$('.sq').map((e, i) => i).filter(i => /empty/.test($('#sq' + i).getAttribute('aria-label')));
const answers = async () => { const S = await import('/web/cafe/sudoku.js'); return S.solve($$('.sq').map(e => e.classList.contains('given') ? +e.textContent : 0), 1)[0]; };
const fillIn = async (leave = 0) => { const a = await answers(), o = empties(); for (const i of o.slice(0, o.length - leave)) { tap(i); key(String(a[i])); } await wait(300); return o.length - leave; };
const said = () => $('.say').textContent;
// Low Water: autoplay presses the real buttons, letting isle-bot.js decide. It stops when the game is over or stopAt(S) is true.
const game = () => window.solo ? ctx.store.mine.get('cafe:isle:solo') : ctx.store.get('cafe:isle:game');
const press = f => { const b = $(`[data-f="${f}"]`); if (!b) throw Error('missing ' + f); if (b.disabled) throw Error('disabled ' + f); b.click(); };
const cell = i => { const c = $(`[data-cell="${i}"]`); if (!c) throw Error('no field ' + i); c.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
const isOpen = f => $(`[data-f="${f}"]`).getAttribute('aria-pressed') === 'true';
async function autoplay(style = 'even', stopAt = () => false, seats = [ctx.me]) {
  const B = await import('/web/cafe/isle-bot.js'), tried = [], did = {}; let turn = '', idle = 0, late = 0;
  while (idle < 400) {
    const S = game(); if (!S) break; if (S.over || stopAt(S)) { await wait(300); return { round: S.round, over: S.over, did }; }
    if (S.round + S.turn !== turn) { turn = S.round + S.turn; tried.length = 0; }
    if ($('[data-f=plans-show]')) { press('plans-show'); await wait(30); }
    if ($('[data-f=keep]')) { $$('.plans button')[0].click(); $$('.plans button')[1].click(); press('keep'); await wait(60); continue; }
    const plans = p => ctx.store.mine.get('cafe:isle:plans')?.[S.id]?.[p]?.keep || [], go = a => { did[a] = (did[a] || 0) + 1; idle = 0; }; let acted = false; try { // the saved game can be a moment ahead of the screen: look again, but not for ever
    for (const p of seats) { const q = p === 'A' ? 'B' : 'A'; if (!S.offers[q] || S.phase === 'setup') continue;
      const a = B.answer(S, p, style, plans(p)); if (a.do === 'refuse') tried.push(S.offers[q].give.join('') + S.offers[q].want.join('')); press(a.do + '-' + q); go(a.do); acted = true; break; }
    if (!acted && seats.includes(S.turn) && !S.offers[S.turn]) {
      const a = B.move(S, S.turn, style, plans(S.turn), tried); go(a.do); acted = true;
      if (a.do === 'place' || a.do === 'rise') cell(a.i);
      else if (a.do === 'hut' || a.do === 'hall' || a.do === 'wall') { if (!$(`[data-f="${a.do}"]`) || $('.cell.sel')?.dataset.cell !== String(a.i)) cell(a.i); press(a.do); }
      else if (a.do === 'swap') { if (!isOpen('open-swap')) press('open-swap'); press('swg' + a.g); press('swh' + a.h); press('swap'); }
      else if (a.do === 'offer') { if (isOpen('open-deal')) press('open-deal'); press('open-deal'); a.give.forEach((n, g) => { for (; n > 0; n--) press('less' + g); }); a.want.forEach((n, g) => { for (; n > 0; n--) press('more' + g); }); press('offer'); tried.push(a.give.join('') + a.want.join('')); }
      else press(a.do); }
    late = 0; } catch (e) { if (++late > 15) throw e; await wait(80); continue; }
    if (!acted) idle++; await wait(40); }
  return { stuck: true, S: game(), did };
}
