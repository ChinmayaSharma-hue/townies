// node build/cafe/sim.mjs GAMES [key=value ...]   Plays Low Water against itself. K constants can be overridden: target=20 or cost.hall=0,2,1,0,1
import * as I from '../../web/cafe/isle.js'; import * as B from '../../web/cafe/isle-bot.js';
const N = +process.argv[2] || 300; let only = null, seed0 = 1;
for (const x of process.argv.slice(3)) { const [k, v] = x.split('='); if (k === 'style') only = v.split(','); else if (k === 'seed') seed0 = +v; else if (k.startsWith('cost.')) I.COST[k.slice(5)] = v.split(',').map(Number); else { if (!(k in I.K)) throw k; I.K[k] = +v; } }
export function play(seed, sty, first) {
  const r = (() => { let x = seed * 2654435761 | 0; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; })(); for (let i = 0; i < 9; i++) r();
  const plans = { A: pick(I.dealPlans(r)), B: pick(I.dealPlans(r)) }; function pick(a) { const ease = { kind: 3, five: 5, high: 3, mason: 4, walk: 3, two: 4, same: 3, quay: 4, sand: 2 }; return a.sort((x, y) => ease[y] - ease[x]).slice(0, 2); }
  let S = I.newGame({ seed, first }), steps = 0, turns = 0, stuck = 0, leads = [], tried = [], key = '', stat = { A: {}, B: {} }, offers = 0;
  const go = (p, a) => { const T = I.act(S, p, a); if (T === S) { stuck++; console.log('REFUSED', seed, p, S.phase, JSON.stringify(a), JSON.stringify(S.hands[p])); return false; } S = T; steps++; stat[p][a.do] = (stat[p][a.do] || 0) + 1; return true; };
  while (!S.over && steps < 900) { const p = S.turn, q = p === 'A' ? 'B' : 'A', k = S.round + p; if (k !== key) { key = k; tried = []; turns++; } const rd = S.round; const a = B.move(S, p, sty[p], plans[p], tried);
    if (!go(p, a)) { if (!go(p, { do: 'end', plans: plans[p] })) break; }
    if (a.do === 'offer') { offers++; const w = B.answer(S, q, sty[q], plans[q]); if (w.do === 'refuse') tried.push(a.give.join('') + a.want.join('')); go(q, w); }
    if (S.round !== rd && rd) leads[rd] = [I.score(S, 'A'), I.score(S, 'B'), I.crScore(S)]; }
  return { S, steps, turns, stuck, leads, stat, offers, plans };
}
const names = Object.keys(B.STYLES).filter(s => s !== 'loner');
function run(label, styleOf) {
  const t0 = Date.now(), o = { A1: 0, W1: 0, CR: 0, both: 0, come: 0, half: 0, rounds: {}, steps: 0, deals: 0, pts: 0, gap: 0, cr: 0, swaps: 0, ships: 0, huts: 0, halls: 0, walls: 0, plansHit: 0, plan: {}, stuck: 0, close: 0, seat: 0, lastLead: 0, offers: 0 }, win = {}, met = {};
  for (let g = 0; g < N; g++) { const sty = styleOf(g), first = g % 2 ? 'B' : 'A', R = play(seed0 * 100000 + (g >> 1), sty, first), S = R.S, w = S.over?.win || 'both'; o.stuck += R.stuck;
    if (w === 'CR') o.CR++; else if (w === 'both') o.both++; else { if (w === first) o.W1++; else o.A1++; const h = R.leads[5]; if (h && h[0] !== h[1]) { o.half++; if ((h[0] > h[1] ? 'A' : 'B') !== w) o.come++; } const l = R.leads[S.round - 1]; if (l && (l[0] === l[1] || (l[0] > l[1] ? 'A' : 'B') !== w)) o.lastLead++; }
    if (sty.A !== sty.B) for (const p of 'AB') { met[sty[p]] = (met[sty[p]] || 0) + (w === 'A' || w === 'B' ? 1 : 0); win[sty[p]] = (win[sty[p]] || 0) + (w === p ? 1 : 0); }
    o.rounds[S.round] = (o.rounds[S.round] || 0) + 1; o.steps += R.steps; o.deals += S.deals; o.offers += R.offers; o.pts += S.over.A + S.over.B; o.gap += Math.abs(S.over.A - S.over.B); if (Math.abs(S.over.A - S.over.B) <= 3) o.close++; o.cr += S.over.CR;
    for (const p of 'AB') { for (const k of ['swap', 'ship', 'hut', 'hall', 'wall']) o[k + 's'] += R.stat[p][k] || 0; for (const k of R.plans[p]) { const c = o.plan[k] ||= [0, 0]; c[1]++; if (I.PLANS[k].f(S, p) >= 1) { c[0]++; o.plansHit++; } } } }
  const pc = (a, b) => (100 * a / b).toFixed(1) + '%', dec = o.A1 + o.W1;
  console.log(`== ${label}: ${N} games in ${((Date.now() - t0) / 1000).toFixed(1)}s, refused moves ${o.stuck}`);
  console.log(`first player ${pc(o.W1, dec)} of ${dec} won by a player | CR ${pc(o.CR, N)} | level ${pc(o.both, N)} | behind at half and won ${pc(o.come, o.half)} | not leading before last round and won ${pc(o.lastLead, dec)}`);
  const f = x => (x / N).toFixed(1); console.log(`rounds ${JSON.stringify(o.rounds)} actions ${f(o.steps)} score ${f(o.pts / 2)} gap ${f(o.gap)} within3 ${pc(o.close, N)} cr ${f(o.cr)} | both players per game: deals ${f(o.deals)} of ${f(o.offers)} offers, swaps ${f(o.swaps)} ships ${f(o.ships)} huts ${f(o.huts)} halls ${f(o.halls)} walls ${f(o.walls)} plans ${f(o.plansHit)}`);
  if (Object.keys(met).length) console.log('win share by style', Object.keys(met).map(k => `${k} ${pc(win[k], met[k])} (${met[k]})`).join(', '));
  console.log('plans kept', Object.entries(o.plan).map(([k, [a, b]]) => `${k} ${pc(a, b)}`).join(', '));
}
if (only) run(only.join(' v '), g => (g >> 1) % 2 ? { A: only[0], B: only[1] || only[0] } : { A: only[1] || only[0], B: only[0] });
else { run('even v even', () => ({ A: 'even', B: 'even' })); run('no trading', () => ({ A: 'loner', B: 'loner' })); const pairs = []; for (const a of names) for (const b of names) if (a !== b) pairs.push([a, b]); run('all styles', g => { const [a, b] = pairs[(g >> 1) % pairs.length]; return { A: a, B: b }; }); }
