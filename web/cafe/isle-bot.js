// The computer opponent for Low Water. It sees what a person at the table sees: the map, both hands, the ship and the next tide. Never the other side's plans.
// move(S, me, style, plans, tried) gives the next thing to do on its own turn; answer(...) says what it does with an offer. No screen, no randomness of its own.
import { GOODS, K, COST, PLANS, geo, shore, swapCost, hutCost, hutSpots, riseSpots, harvestOf, has, score, crScore, lastRound } from './isle.js';
const other = p => p === 'A' ? 'B' : 'A', sum = a => a.reduce((x, y) => x + y, 0), clone = x => JSON.parse(JSON.stringify(x));
// How each style sees the world. Numbers multiply what something is worth; envy is how much it minds the other side gaining.
export const STYLES = {
  even: { name: 'Even', hut: 1.15, hall: 1, wall: 1, ship: .95, plan: 1, envy: .5, margin: .1, trade: 1 },
  spread: { name: 'Spreader', hut: 1.35, hall: .9, wall: .9, ship: .9, plan: 1, envy: .5, margin: .1, trade: 1 },
  mason: { name: 'Mason', hut: 1.05, hall: 1.25, wall: 1.25, ship: .9, plan: 1, envy: .5, margin: .1, trade: 1 },
  purser: { name: 'Purser', hut: 1.1, hall: .95, wall: .95, ship: 1.15, plan: 1, envy: .5, margin: .1, trade: 1 },
  loner: { name: 'Loner', hut: 1.15, hall: 1, wall: 1, ship: .95, plan: 1, envy: 1, margin: 99, trade: 0 },
  hard: { name: 'Hard bargainer', hut: 1.15, hall: 1, wall: 1, ship: .95, plan: 1, envy: .8, margin: .25, trade: 1 },
  soft: { name: 'Soft touch', hut: 1.15, hall: 1, wall: 1, ship: .95, plan: 1, envy: .15, margin: 0, trade: 1 } };
const left = S => S.ending || S.round >= K.rounds ? 0 : K.rounds - S.round; // harvests still to come
const worth = S => left(S) >= 2 ? .4 : left(S) === 1 ? .28 : 0; // a loose good, in points

function danger(S, i) { // chance each dusk that the sea takes this field
  const c = S.cells[i]; if (!c.h || c.h === 2 || c.wall || !shore(S, i)) return 0; if (i === S.doomed) return 1;
  return 1 / Math.max(4, S.cells.filter((x, j) => x.h === 1 && !x.wall && shore(S, j)).length + 1);
}
function future(S, c, risk) { // goods a building brings in from tomorrow until the end, and the chance it is still standing
  let alive = 1, got = 0; const T = left(S);
  for (let t = 1; t <= T; t++) { alive *= 1 - risk; const y = t === 1 && S.nextTide != null ? harvestOf(c, S.nextTide) : (harvestOf(c, 0) * 4 + harvestOf(c, 1) * 3 + harvestOf(c, 2) * 4) / 11; got += alive * y; }
  return { got, alive: T ? alive : 1 - risk };
}
const planWorth = (S, p, plans) => { const T = left(S); return sum((plans || []).map(k => { const f = Math.min(1, PLANS[k].f(S, p)); return f >= 1 ? K.planPts * .95 : T ? K.planPts * f * f * Math.min(1, T / 5) * .7 : 0; }).concat(0)); };
const standing = (S, i) => { const c = S.cells[i], r = danger(S, i), f = future(S, c, r), pts = c.hall ? 3 : 1; return pts * f.alive + f.got * worth(S) * .85; };
const fear = (S, p) => Math.max(0, Math.min(.9, (crScore(S) - Math.max(score(S, 'A'), score(S, 'B')) + 5) / 8)); // how much a point for CR matters now

// Everything p could build or send, what it costs and what it is worth beyond the goods.
export function projects(S0, p, st, plans) {
  const S = clone(S0), base = planWorth(S, p, plans), out = [], add = (a, cost, gain) => { if (gain > 0) out.push({ a, cost, gain }); };
  const spots = hutSpots(S, p), near = i => geo(S.seed).cells[i].near;
  for (const k in spots) { const i = +k, c = S.cells[i]; c.b = p; const g = standing(S, i), pl = planWorth(S, p, plans) - base, room = near(i).filter(j => S.cells[j].h && !S.cells[j].b).length; c.b = null; add({ do: 'hut', i }, hutCost(S, p, spots[k] === 'boat'), (g + room * .05) * st.hut + pl * st.plan); }
  S.cells.forEach((c, i) => { if (c.b !== p) return; const now = standing(S, i);
    if (!c.hall) { c.hall = true; add({ do: 'hall', i }, COST.hall, (standing(S, i) - now) * st.hall + (planWorth(S, p, plans) - base) * st.plan); c.hall = false; }
    if (!c.wall && c.h === 1) { const pl = (() => { const d = danger(S, i); if (!d) return 0; const h = c.h, b = c.b; c.h = 0; c.b = null; const w = planWorth(S, p, plans); c.h = h; c.b = b; return (base - w) * d; })(); c.wall = true; add({ do: 'wall', i }, COST.wall, (standing(S, i) - now) * st.wall + pl * st.plan); c.wall = false; } });
  if (S.ship) { S.ships[p]++; const pl = planWorth(S, p, plans) - base; S.ships[p]--; add({ do: 'ship' }, S.ship, (K.ship + K.crShip * fear(S, p)) * st.ship + pl * st.plan); }
  const u = worth(S); return out.map(x => (x.net = x.gain - sum(x.cost) * u * .8, x)).sort((a, b) => b.net - a.net);
}

const loose = (S, h, u) => { let v = 0, n = 0; for (const x of h) { n += x; v += u * (x > 3 ? 3 + (x - 3) * .5 : x); } return v - Math.max(0, n - K.hold) * u * .8; };
function payWith(S, hand, price, cost) { // the cheapest swaps with CR that make this affordable, or null
  const h = hand.slice(), pr = price.slice(), swaps = [], view = { price: pr };
  for (let to = 0; to < 5; to++) while (h[to] < cost[to]) { let best = -1, bk = 99; for (let g = 0; g < 5; g++) if (g !== to) { const k = swapCost(view, g, to); if (h[g] - cost[g] >= k && (k < bk || k === bk && h[g] - cost[g] > h[best] - cost[best])) { bk = k; best = g; } }
    if (best < 0 || swaps.length > 3) return null; h[best] -= bk; h[to]++; pr[best] = Math.max(1, pr[best] - 1); pr[to] = Math.min(4, pr[to] + 1); swaps.push({ do: 'swap', g: best, h: to }); }
  for (let g = 0; g < 5; g++) h[g] -= cost[g]; return { h, pr, swaps };
}
// The best this hand can do this turn: { v, first } where first is the list of actions for the first project in the plan.
function best(S, list, hand, depth, u, cw, price = S.price, used = 0) {
  let top = { v: loose(S, hand, u), first: null }; if (!depth) return top;
  for (let k = 0; k < list.length; k++) { if (used >> k & 1) continue; const q = list[k]; if (q.net <= -.6) continue; const w = payWith(S, hand, price, q.cost); if (!w) continue;
    let u2 = used | 1 << k; if (q.a.do === 'hut') list.forEach((z, m) => { if (z.a.i === q.a.i) u2 |= 1 << m; });
    const r = best(S, list, w.h, depth - 1, u, cw, w.pr, u2), v = q.gain - w.swaps.length * cw / K.coins + r.v; if (v > top.v + .01) top = { v, first: [...w.swaps, q.a] }; }
  return top;
}
const handValue = (S, p, list, hand, cw) => best(S, list, hand, 2, worth(S), cw).v;

function weigh(S, me, style, plans, give, want, memo) { // what a deal does for me and for the other side, seen from my chair
  const st = STYLES[style], you = other(me), cw = fear(S, me);
  memo.m ||= projects(S, me, st, plans).slice(0, 5); memo.y ||= projects(S, you, STYLES.even, []).slice(0, 5); memo.mv ??= handValue(S, me, memo.m, S.hands[me], cw); memo.yv ??= handValue(S, you, memo.y, S.hands[you], cw);
  const d = sum(give) - sum(want), cr = S.credited ? 0 : K.credit, mh = S.hands[me].map((n, i) => n - give[i] + want[i]), yh = S.hands[you].map((n, i) => n + give[i] - want[i]);
  const kind = plans?.includes('kind') && d > 0 && cr && S.credit[me] < 4 ? .8 : 0;
  return { mine: handValue(S, me, memo.m, mh, cw) - memo.mv + (d > 0 ? cr : 0) + kind, yours: handValue(S, you, memo.y, yh, cw) - memo.yv + (d < 0 ? cr : 0) };
}
// Yes, no, or a counter-offer, to what the other side has put on the table.
export function answer(S, me, style, plans) {
  const o = S.offers[other(me)], st = STYLES[style]; if (!o) return null; if (!st.trade || !has(S.hands[me], o.want) || !has(S.hands[other(me)], o.give)) return { do: 'refuse' };
  const w = weigh(S, me, style, plans, o.want, o.give, {}); return w.mine - st.envy * w.yours > st.margin ? { do: 'accept' } : { do: 'refuse' };
}
export function propose(S, me, style, plans, tried = []) {
  const st = STYLES[style]; if (!st.trade || S.offers[me]) return null; const H = S.hands[me], Y = S.hands[other(me)], memo = {}, sides = h => { const r = []; for (let a = 0; a < 5; a++) if (h[a]) { const x = [0, 0, 0, 0, 0]; x[a] = 1; r.push(x); for (let b = a; b < 5; b++) if (h[b] >= (a === b ? 2 : 1)) { const y = x.slice(); y[b]++; r.push(y); } } return r; };
  const gs = sides(H), ws = sides(Y); let top = null, tv = st.margin;
  for (const give of gs) for (const want of ws) { if (sum(give) + sum(want) > 3 || give.some((n, i) => n && want[i]) || tried.includes(give.join('') + want.join(''))) continue;
    const w = weigh(S, me, style, plans, give, want, memo); if (w.yours - .5 * w.mine < .12) continue; const v = w.mine - st.envy * w.yours; if (v > tv) { tv = v; top = { do: 'offer', give, want }; } }
  return top;
}
// The next action on my own turn. Call it again after each one until it says end. tried: offers already refused this turn.
export function move(S, me, style, plans, tried = []) {
  const st = STYLES[style], cells = geo(S.seed).cells, u = worth(S);
  if (S.phase === 'setup') { let top = -1, tv = -9; const mineG = new Set(S.cells.filter(c => c.b === me).map(c => c.g)); S.cells.forEach((c, i) => { if (!c.h || c.b) return; const near = cells[i].near.filter(j => S.cells[j].h && !S.cells[j].b), y = (harvestOf({ ...c, b: me }, 0) * 4 + harvestOf({ ...c, b: me }, 1) * 3 + harvestOf({ ...c, b: me }, 2) * 4) / 11;
      const v = y * 3 + (shore(S, i) && c.h === 1 ? -1.4 : 0) + near.reduce((n, j) => n + (S.cells[j].h === 2 ? .35 : .2), 0) + (mineG.has(c.g) ? 0 : .5) + [0, .35, .25, 0, .1][c.g]; if (v > tv) { tv = v; top = i; } }); return { do: 'place', i: top }; }
  if (S.phase === 'rise') { let top = -1, tv = -99; for (const i of riseSpots(S)) { const n = cells[i].near, v = n.filter(j => S.cells[j].b === me).length - n.filter(j => S.cells[j].b === other(me)).length + n.filter(j => S.cells[j].h).length * .1; if (v > tv) { tv = v; top = i; } } return { do: 'rise', i: top }; }
  const cw = fear(S, me), list = projects(S, me, st, plans).slice(0, 8), b = best(S, list, S.hands[me], 3, u, cw);
  if (tried.length < 2) { const o = propose(S, me, style, plans, tried); if (o) return o; }
  if (b.first) return b.first[0];
  return { do: 'end', plans: lastRound(S) ? plans : undefined };
}
