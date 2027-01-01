// node build/cafe/rules.mjs   Checks the Low Water rules without a screen: goods never negative, no illegal or repeated move changes anything, maps are usable.
import assert from 'node:assert'; import * as I from '../../web/cafe/isle.js'; import * as B from '../../web/cafe/isle-bot.js';
const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0)) / 2; let small = 1e9, moves = 0;
for (let seed = 1; seed <= 400; seed++) for (const c of I.geo(seed).cells) { if (!c.sliver) small = Math.min(small, area(c.poly)); assert(c.near.length, 'a field with no neighbours'); }
for (let seed = 1; seed <= 150; seed++) {
  let S = I.newGame({ seed, first: seed % 2 ? 'A' : 'B' }); const plans = { A: ['sand', 'walk'], B: ['mason', 'five'] }, tried = []; let turn = '';
  for (let k = 0; !S.over; k++) { assert(k < 600, 'a game that does not end'); const p = S.turn, q = p === 'A' ? 'B' : 'A'; if (turn !== S.round + p) { turn = S.round + p; tried.length = 0; }
    const before = JSON.stringify(S);
    for (const a of [{ do: 'hut', i: 0 }, { do: 'end' }, { do: 'swap', g: 0, h: 1 }, { do: 'ship' }, { do: 'rise', i: 3 }, { do: 'place', i: 9 }]) assert.equal(I.act(S, q, a), S, 'moved out of turn'); // the same object back means refused
    for (const a of [{ do: 'swap', g: 1, h: 1 }, { do: 'swap', g: 9, h: 1 }, { do: 'offer', give: [-1, 0, 0, 0, 0], want: [0, 1, 0, 0, 0] }, { do: 'offer', give: [99, 0, 0, 0, 0], want: [0, 1, 0, 0, 0] }, { do: 'hut', i: 99 }, { do: 'nonsense' }, { do: 'end', n: S.n - 1 }]) assert.equal(I.act(S, p, a), S, 'accepted ' + JSON.stringify(a));
    const a = { ...B.move(S, p, 'even', plans[p], tried), n: S.n }, T = I.act(S, p, a); assert.notEqual(T, S, 'refused ' + JSON.stringify(a)); assert.equal(JSON.stringify(S), before, 'changed the old game'); assert.equal(I.act(T, p, a), T, 'the same move counted twice');
    S = T; moves++; if (a.do === 'offer') { const w = B.answer(S, q, 'even', plans[q]); if (w.do === 'refuse') tried.push(a.give.join('') + a.want.join('')); S = I.act(S, q, w); }
    for (const x of 'AB') assert(S.hands[x].every(n => Number.isInteger(n) && n >= 0), 'bad hand'); }
  S.cells.forEach((c, i) => assert(!c.h || !I.geo(seed).cells[i].sliver, 'land on a sliver'));
  assert(JSON.stringify(S).length < 2e4, 'too big to save'); }
console.log(`Rules hold over 150 games and ${moves} moves. Smallest field that can be land: ${small | 0} (a typical one is 13,000).`); assert(small > 4000, 'a field too small to press');
