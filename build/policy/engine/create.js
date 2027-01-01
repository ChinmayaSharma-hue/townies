import { newFirm, newHousehold, newHome, newProduct, newPerson, settle, touch, canWork, say, clamp } from './state.js';
import { pay, lend, open, bal } from './money.js';
import { raise, buyPlant, addValue } from './books.js';
import { CATS, WAGE, NEIGH } from './data.js';
import { range, rnd, shuffle, int } from './rng.js';
import * as trade from './trade.js'; import * as exchange from './exchange.js'; import * as council from './council.js'; import * as bank from './bank.js'; import * as world from './world.js'; import * as homes from './homes.js'; import * as firms from './firms.js'; import * as people from './people.js';

// A new town: about 60 households, a mill, a farm, a few shops, and two people with an idea each.
// o.households builds a bigger, settled town for tests (say 500): the same mix, more shops and several mills, firms of all ages.
export function create(seed = 1, o = {}) {
  const H = Math.max(20, Math.round(o.households || 60)), k = H / 60, big = H > 90, N = x => Math.round(x * k);
  const S = { v: 1, seed: seed | 0, rs: {}, n: 1, t: 0, ver: 0, speed: o.speed ?? 1, acc: {}, bank: { reserves: 0, equity: 0, loans: [], rate: .04, jobs: N(2), wage: WAGE }, flow: {}, hh: [], firms: {}, products: {}, homes: [], map: { districts: [{ id: 0, name: 'Station Side', x: 50, y: 50, zone: 'mixed', lots: N(90) }] },
    council: { tax: { income: .05, sales: .05, property: .008, profit: .12 }, national: .1, tariff: {}, benefit: .45, minWage: 120000, services: { school: 1, clinic: 1, safety: 1, streets: 1, parks: 1 }, jobs: N(5), wage: WAGE, built: {}, projects: [], laws: [], bonds: [], seats: [], approval: 60, hist: [] },
    world: { cycle: 0, infl: .02, neigh: {}, price: {}, shocks: [], bop: {} }, ex: { hold: {}, px: {}, books: {}, hist: {} }, people: {}, news: [], stats: [], last: {} };
  for (const a of ['town', 'pA', 'pB']) open(S, a);
  pay(S, 'w:away', 'town', N(9000000), 'start');
  const F = (id, name, kind, plant, cash, e) => { const f = newFirm(S, { id, name, kind, ...e }); f.shares = 10000; raise(S, f, 'w:away', plant + cash, 'start'); buyPlant(S, f, 'w:away', plant, 'start'); return f; };
  // many(...): one firm in a small town; in a big one the same jobs are spread over several firms of mixed size
  const many = (id, name, kind, plant, cash, e, each) => { const all = N(e.jobs), n = big ? Math.max(1, Math.round(all / each)) : 1, w = Array.from({ length: n }, () => big ? .4 + 1.2 * rnd(S, 'firms') : 1), t = w.reduce((a, b) => a + b, 0), fs = [];
    for (let i = 0; i < n; i++) { const g = w[i] / t; fs.push(F(i ? id + (i + 1) : id, i ? name + ' ' + (i + 1) : name, kind, N(plant) * g | 0, N(cash) * g | 0, { ...e, jobs: Math.max(1, Math.round(all * g)), ...(i ? { x: undefined, y: undefined } : {}) })); } return fs; };
  many('mill', 'The Cloth Mill', 'anchor', 51000000, 17000000, { jobs: 22, good: 'cloth', x: 78, y: 40 }, 40);
  many('farm', 'Long Acre Farm', 'anchor', 31000000, 10000000, { jobs: 12, good: 'crops', x: 20, y: 72 }, 25);
  F('rail', 'The Night Line', 'rail', N(30000000), N(6000000), { jobs: N(6), x: 50, y: 54 });
  F('power', 'Grumbold Heat and Light', 'power', N(24000000), N(5000000), { jobs: N(3), x: 72, y: 52 });
  F('build', 'Plumb and Daughters', 'build', N(6000000), N(7000000), { jobs: N(4), x: 62, y: 62 });
  F('land', 'Station Land and Homes', 'land', 0, N(12000000), { jobs: N(1), x: 48, y: 46 });
  const shops = [['grocer', 'Abara Grocers', ['food'], 3, 3500000], ['store', 'The General Store', ['clothes', 'home', 'care', 'play'], 4, 5000000], ['tea', 'Platform Tea Rooms', ['cafe', 'treats'], 3, 2500000], ['paper', 'The Paper Shop', ['books', 'gadget'], 1, 2500000]];
  for (const [id, name, cats, jobs, plant] of shops) for (const f of many(id, name, 'shop', plant, 3500000, { cats, jobs, brand: .5 }, 3.5)) for (const c of cats) newProduct(S, f, { cat: c, name: CATS[c].name, q: 4 + rnd(S, 'firms') * 2, style: [range(S, -.5, .3, 'firms'), range(S, -.5, .3, 'firms'), range(S, -.4, .4, 'firms')], price: CATS[c].base * range(S, .97, 1.08, 'firms'), known: .9, local: c === 'food' || c === 'cafe' ? .4 : .1 });
  if (big) for (const id in S.firms) S.firms[id].born = -int(S, 6, 180, 'firms');
  // The two companies and CR. Founders put in $30,000 each and work for nothing until they can pay themselves.
  for (const k of ['A', 'B']) { pay(S, 'w:away', 'p' + k, 5000000, 'start'); const f = newFirm(S, { id: k, name: 'Company ' + k, kind: 'player', brand: .15, x: k === 'A' ? 44 : 56, y: 50 }); f.shares = 10000; f.founder = 1; raise(S, f, 'p' + k, 3000000, 'start'); S.ex.hold['p' + k] = { [k]: 10000 }; }
  F('CR', 'CR Holdings', 'rival', 2000000, 3000000, { cats: ['treats', 'play'], jobs: 2, brand: .25, x: 52, y: 44 });
  // Homes and people
  for (let i = 0; i < Math.round(H * 1.13); i++) newHome(S, { x: +clamp(50 + range(S, -26, 26, 'map'), 5, 95).toFixed(1), y: +clamp(50 + range(S, -22, 22, 'map'), 5, 95).toFixed(1) });
  { const v = S.homes.reduce((a, k) => a + k.value, 0); raise(S, S.firms.land, 'w:away', Math.round(v * .55), 'start'); lend(S, 'land', Math.round(v * .45), { kind: 'firm', spread: .015, months: 300 }); buyPlant(S, S.firms.land, 'w:away', v, 'start'); }
  const hs = shuffle(S, S.homes, 'map'); for (let i = 0; i < H; i++) settle(S, newHousehold(S), hs[i]);
  const adults = shuffle(S, S.hh.flatMap(h => h.people.filter(canWork)), 'people'); const want = []; for (const id in S.firms) for (let i = 0; i < S.firms[id].jobs; i++) want.push(id); for (let i = 0; i < S.council.jobs; i++) want.push('town'); for (let i = 0; i < S.bank.jobs; i++) want.push('bank');
  shuffle(S, want, 'people').forEach((j, i) => { const p = adults[i]; if (p) { p.job = j; p.wage = Math.round(WAGE * p.skill / 100) * 100; p.since = -int(S, 1, 60, 'people'); } });
  adults.slice(want.length).forEach((p, i, a) => { if (i < a.length - Math.round(4 * k)) { p.job = 'away'; p.wage = Math.round(WAGE * .95 * p.skill / 100) * 100; } }); touch(S);
  for (const h of S.hh) { h.inc = h.incAvg = Math.round(h.people.reduce((a, p) => a + p.wage, 0) * .86); h.came = -12; }
  // The bank starts with capital equal to about a tenth of what it has lent.
  { const c = Math.round(S.bank.loans.reduce((a, l) => a + l.bal, 0) * .12); S.bank.reserves += c; S.bank.equity += c; }
  for (const m of [world, trade, bank, council, homes, firms, people, exchange]) m.init?.(S);
  S.flow = {}; S.world.bop = {}; say(S, 'town', 'Two people got off the night train with an idea each.');
  return S;
}
