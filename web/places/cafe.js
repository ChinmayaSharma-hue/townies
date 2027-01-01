// The board games cafe: a room with two tables and a chalkboard.
import { room } from '../cafe/room.js';
import { readScore, onScore } from '../cafe/score.js';
import { sudoku } from '../cafe/sudoku-view.js';
import { island } from '../cafe/isle-view.js';
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
export default {
  id: 'cafe', name: 'The board games cafe', line: 'Two tables, warm lamps, and a chalkboard that remembers.',
  open(root, ctx) {
    const el = document.createElement('div'); el.className = 'p-cafe'; root.append(el); let stop = () => {};
    const show = where => { stop(); el.innerHTML = ''; el.dataset.at = where; stop = (where === 'sudoku' ? sudoku(el, ctx, () => show('room')) : where === 'island' ? island(el, ctx, () => show('room')) : lobby()) || (() => {}); };
    function lobby() {
      const n = { A: esc(ctx.names.A), B: esc(ctx.names.B) };
      el.innerHTML = `<div class="room"><div class="scene">${room()}<div class="board" role="region" aria-label="Scores"></div></div>
        <button class="spot s1" data-go="sudoku"><b>Sudoku</b><span class="w1"></span></button><button class="spot s2" data-go="island"><b>Low Water</b><span class="w2"></span></button><button class="link leave">Back to town</button></div>`;
      const draw = () => {
        const s = readScore(ctx), row = (t, a, b) => `<tr><th scope="row">${t}</th><td>${a}</td><td>${b}</td></tr>`;
        el.querySelector('.board').innerHTML = `<table><thead><tr><th></th><th scope="col">${n.A}</th><th scope="col">${n.B}</th></tr></thead><tbody>${row('Daily puzzles', s.daily.A, s.daily.B)}${row('Races', s.race.A, s.race.B)}${row('Low Water', s.isle.A, s.isle.B)}</tbody></table><p>${s.together ? `${s.together} solved together. ` : ''}CR has won ${s.isle.CR || 'nothing'}.</p>`;
        const tg = ctx.store.get('cafe:sudoku:together'), g = ctx.store.get('cafe:isle:game');
        el.querySelector('.w1').textContent = tg && !tg.done ? 'A grid is out, half done' : 'Alone, together or a race';
        el.querySelector('.w2').textContent = g && !g.over && g.mode !== 'solo' ? `A game is on the table, round ${g.round}` : 'An island for two, and CR';
      };
      draw(); el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go)); el.querySelector('.leave').onclick = () => ctx.close();
      const offs = [onScore(ctx, draw), ctx.store.on('cafe:isle:game', draw), ctx.store.on('cafe:sudoku:together', draw)]; return () => offs.forEach(f => f());
    }
    show('room'); return () => { stop(); el.remove(); };
  } };
