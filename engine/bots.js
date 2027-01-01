// Computer players for testing, and deputy() for quiet months. They see only what a player sees: their own books, prices and
// quality on the shelves, published statistics, and market research they have paid for. They keep notes in `m`, outside the town.
import { CATS, CK, matQ, hrsQ, HOURS, WAGE, NEIGH } from './data.js';
import { bal, debt } from './money.js'; import { worth } from './books.js'; import { staffOf, clamp } from './state.js';
import { rnd, pick, range } from './rng.js';
import { capacity, unitCost, hoursEach } from './firms.js'; import * as firms from './firms.js'; import * as trade from './trade.js'; import * as council from './council.js'; import * as bank from './bank.js';
const R = Math.round, last = a => a[a.length - 1], sum = o => Object.values(o || {}).reduce((x, y) => x + (+y || 0), 0);
// Monthly sales history of a product, whatever shape the shop module keeps it in.
export const hist = (p, n) => (p.hist || []).slice(-n).map(h => typeof h === 'number' ? { sold: h, lost: 0, sent: 0, to: {} } : { sold: h.sold || 0, lost: h.lost || 0, sent: typeof h.sent === 'number' ? h.sent : sum(h.sent), to: typeof h.sent === 'object' && h.sent || {} });
// What the product screen shows a player: hours and materials for one, and the full cost.
const sheet = (S, f) => { const cap = capacity(S, f); return { cap, of: p => { const u = unitCost(S, f, p, cap); return { mat: u.mat, hrs: hoursEach.length > 2 ? hoursEach(S, f, p) : hoursEach(f, p), all: u.total }; } }; };

export function view(S, k) {
  const f = S.firms[k], shelf = {}; for (const c of CK) shelf[c] = [];
  for (const id in S.products) { const p = S.products[id]; if (p.firm !== k && shelf[p.cat] && (S.firms[p.firm]?.alive || p.firm.startsWith('w:'))) shelf[p.cat].push({ price: p.price, q: p.q, style: p.style, firm: p.firm }); }
  return { f, cash: bal(S, k), owed: debt(S, k), staff: staffOf(S, k), mine: f.products.map(i => S.products[i]).filter(Boolean), shelf, pub: last(S.stats) || {}, hh: S.hh.length, was: last(f.hist) || null, wallet: bal(S, 'p' + k) };
}
// How good a category looks from outside: spending per month, crowding, and margin after materials.
export function appeal(S, v, c) { const C = CATS[c], size = v.hh * 300000 * C.share, room = size / (v.shelf[c].length + 1.5), mine = HOURS * C.base / C.hrs; return Math.min(room, mine * 2) * (1 - C.mat / C.base); }

// The everyday running of a company, shared by every style. st = the style's settings, m = this player's notes.
export function manage(S, k, m, st) {
  const v = view(S, k), f = v.f, D = { products: {} }, sh = sheet(S, f), till = 1 + (S.council.tax.sales || 0); m.p ||= {}; m.t = (m.t || 0) + 1;
  const reach = st.cash ?? 1.2, payroll = v.staff.reduce((a, x) => a + x.p.wage, 0);

  // 1. Price and demand for each line
  let need = 0; const lines = [];
  for (const p of v.mine) {
    const n = m.p[p.id] ||= { price: p.price, age: 0, guess: Math.max(8, p.make) }; n.age++;
    const x = last(hist(p, 3)), u = sh.of(p), c = u.all * till;
    if (x) {
      const w = x.sold + .6 * x.lost; n.guess = n.age <= 2 ? Math.max(w * 1.15, 4) : .6 * w * 1.04 + .4 * n.guess;
      if (st.reprice !== false) { const step = st.step ?? .03; if (x.lost > .08 * (x.sold + 1)) n.price *= 1 + step; else if (p.stock > 1.2 * (x.sold + 2)) n.price *= 1 - step; }
    }
    n.price = clamp(n.price, c * (st.floor ?? 1.08), c * (st.markup ?? 1.5) * 1.5);
    let out = 0; const ex = {};
    // Selling to the other towns: every quarter, try a few prices in each and keep the best one that pays. Most styles do this.
    if (!st.exports && st.abroad !== false && n.age > 2 && v.cash > 1500000) { const t0 = n.ex ||= {}, q = n.quote ||= {};
      for (const t in NEIGH) { if (!q[t] || (m.t + n.age) % 3 === 0) { let best = null; for (const mu of [1.15, 1.28, 1.42, 1.6]) { const price = R(u.all * mu), z = trade.quoteExport(S, p, t, price, { unitCost: u.all }); if (!z) continue; const g = (z.profitLater[0] + z.profitLater[1]) / 2; if (g > 3000 && (!best || g > best.g)) best = { g, price, next: z.units[1] }; } q[t] = best || { price: 0, next: 0 }; }
        if (q[t].price) { const sent = x?.to[t] || 0; ex[t] = q[t].price; t0[t] = sent ? sent * 1.15 + 1 : Math.max(2, q[t].next); out += t0[t]; } else if (p.export?.[t]) ex[t] = 0; } }
    if (st.exports) { const t0 = n.ex ||= {}; for (const t of st.exports(S, v, p)) { const sent = x?.to[t] || 0; ex[t] = R(n.price * (st.expMark ?? 1.05)); t0[t] = sent ? sent * 1.12 + 2 : (t0[t] ?? 12) * .9; out += t0[t]; } for (const t in p.export) if (!(t in ex)) ex[t] = 0; }
    const make = Math.max(0, n.guess * 1.12 + out - Math.max(0, p.stock - .15 * n.guess));
    lines.push({ p, n, u, make, gain: (n.price / till - u.mat) / u.hrs, ex }); need += make * u.hrs;
  }

  // 2. People: hire while an extra pair of hands earns more than it costs, and only as fast as the cash allows
  const have = v.staff.length, skill = have ? v.staff.reduce((a, x) => a + x.p.skill, 0) / have : 1, each = HOURS * skill * (sh.cap.factor || 1);
  const wage = R(clamp(st.wage ?? 1, .7, 1.6) * (v.pub.wage > 50000 ? v.pub.wage : WAGE)), best = Math.max(0, ...lines.map(l => l.gain));
  let jobs = clamp(Math.ceil(have + (need - sh.cap.hours) / each + .1), 0, st.staff ?? 40); jobs = clamp(jobs, have - Math.max(1, Math.ceil(have * .2)), have + Math.max(1, Math.ceil(have * .35)));
  if (best * each < wage * 1.05) jobs = Math.min(jobs, Math.max(0, have - 1));
  while (jobs > have && v.cash < (payroll + (jobs - have) * wage) * reach) jobs--;
  while (jobs > 0 && v.cash < jobs * wage * .6) jobs--;
  D.jobs = Math.max(0, jobs); D.wage = wage;

  // 3. Share the hours out, best line first, and never spend more than the spare cash on materials
  let hours = sh.cap.hours + Math.max(0, jobs - have) * each * .7, purse = Math.max(0, v.cash - Math.max(payroll, jobs * wage)) * .85;
  for (const l of lines.sort((a, b) => b.gain - a.gain)) {
    const sold = last(hist(l.p, 1))?.sold ?? 0, n = Math.max(0, Math.floor(Math.min(l.make, hours / l.u.hrs, purse / Math.max(1, l.u.mat))));
    hours -= n * l.u.hrs; purse -= n * l.u.mat;
    D.products[l.p.id] = { price: R(l.n.price), make: n, ads: R(clamp(sold * l.n.price * (st.ads ?? .02), st.ads ? 3000 : 0, v.cash * .05)) };
    if (Object.keys(l.ex).length) D.products[l.p.id].export = l.ex;
  }

  // 4. Lines: drop losers, add new ones when there is time and money
  for (const l of lines) if (l.n.age > 5 && v.mine.length > 1 && l.n.guess * l.n.price < 60000) { D.drop = [l.p.id]; break; }
  const room = v.mine.length < (st.lines ?? 3) && m.t - (m.new || 0) >= (st.gap ?? 2) && v.cash > payroll * reach + 600000 && hours > 15;
  if (!v.mine.length || room) {
    const o = st.design(S, v, m);
    if (o) {
      m.new = m.t; const C = CATS[o.cat], u = sh.of(o), mat = u.mat, hr = u.hrs;
      o.price = R(o.price ?? u.all * till * (st.markup ?? 1.5));
      const h = Math.max(20, Math.min(hours, HOURS * .7)), share = v.hh * 300000 * C.share / (v.shelf[o.cat].length + 2) / o.price;
      o.make = Math.max(3, Math.floor(Math.min(h / hr, purse * .5 / mat, share))); D.new = [o];
    }
  }

  // 5. Money
  const eq = worth(S, f), gain = v.was?.profit ?? 0, spare = v.cash - payroll * 2 - 1500000;
  if (st.borrow && v.owed < eq * st.borrow && v.cash < payroll * 3 + 4000000) D.borrow = R(Math.max(0, eq * st.borrow - v.owed) * .5);
  else if (v.owed > 0 && spare > 0) D.repay = R(Math.min(v.owed, spare * (st.borrow ? .1 : .6)));
  if (st.plant && gain > 0 && spare > 0) D.plant = R(Math.min(gain * st.plant, v.cash * .2));
  if (gain > 0 && v.cash > payroll * 3 + 2500000) D.dividend = R(gain * (st.dividend ?? .2));
  if (m.t > 3 && gain > 300000) D.founderPay = R(Math.min(gain * .25, 400000));
  if (st.research && v.cash > 2000000 + payroll) { D.research = R(st.research); D.researchOn = st.researchOn || 'quality'; }
  if (D.new || m.t < 4) D.pitch = Object.fromEntries(v.mine.map(p => [p.id, 2]));
  // A branch in the biggest part of town we are not in yet, once there is money for it.
  if (st.branches !== false && S.hh.length >= 90 && (f.branches?.length || 0) < S.hh.length / 110 && v.cash > payroll * 3 + 4500000 && S.t - (m.branched || -9) > 3) { const o = S.map.districts.map(d => ({ d, q: firms.branchQuote(S, f, d.id) })).filter(z => z.q.ok && z.q.homes >= 12 && Math.hypot(z.d.x - f.x, z.d.y - f.y) > 10).sort((a, b) => b.q.homes - a.q.homes)[0]; if (o) { D.branch = o.d.id; m.branched = S.t; } }
  st.extra?.(S, v, m, D); return D;
}

const fresh = (S, v, m, n = 3) => { const own = v.mine.map(p => p.cat), a = CK.filter(c => !own.includes(c)).sort((x, y) => appeal(S, v, y) - appeal(S, v, x)).slice(0, n); return pick(m.Z, a.length ? a : CK, 'd'); };
const thing = (m, cat, q, style, local = .2) => ({ cat, kind: pick(m.Z, CATS[cat].kinds, 'd'), name: 'Line ' + m.t, q, style, local });
const rival = k => k === 'A' ? 'B' : 'A';
// Uses the paid survey (f.mem.survey: three purse groups, their style, fussiness and spending). Picks the group and design least well served.
function gap(S, v, m) {
  const sv = v.f.mem.survey, own = v.mine.map(p => p.cat); if (!sv || S.t - sv.t > 4 || own.includes(sv.cat)) return m.t < 3 ? thing(m, fresh(S, v, m), 5, [0, 0, 0]) : null; let best = null;
  for (const g of sv.groups) { const near = Math.min(1.5, ...v.shelf[sv.cat].map(p => Math.hypot(...p.style.map((y, i) => y - g.style[i])))), sc = g.spend * Math.sqrt(g.asked / sv.asked) * (.5 + near); if (!best || sc > best.sc) best = { sc, g }; }
  return best && { ...thing(m, sv.cat, Math.min(v.f.mem.top || 7, 4 + R(best.g.fussy * 4)), best.g.style.slice(), R(best.g.local * 10) / 10) };
}
const EASY = ['cafe', 'treats', 'home', 'clothes', 'care', 'play', 'books'];

export const STYLES = {
  cheap: { lines: 5, markup: 1.28, floor: 1.04, staff: 60, ads: .01, wage: .95, plant: .5, design: (S, v, m) => thing(m, fresh(S, v, m), 3, [0, 0, 0]) },
  premium: { lines: 3, markup: 2, floor: 1.3, staff: 25, ads: .06, wage: 1.12, plant: .3, design: (S, v, m) => thing(m, fresh(S, v, m), 8, [.1, .4, 0], .5) },
  trend: { lines: 4, gap: 1, markup: 1.6, floor: 1.12, staff: 30, ads: .03, research: 60000, plant: .3, design: gap, extra: (S, v, m, D) => { if (v.mine.length < 4 && v.cash > 1000000) D.survey = { cat: fresh(S, v, m), cents: 60000 }; } },
  exporter: { lines: 4, markup: 1.5, floor: 1.1, staff: 60, ads: .015, plant: .5, expMark: 1.08, exports: (S, v, p) => Object.keys(NEIGH).filter(t => !NEIGH[t].good.includes(p.cat)),
    design: (S, v, m) => { const c = pick(m.Z, ['treats', 'books', 'clothes', 'home', 'care', 'play'].filter(c => !v.mine.some(p => p.cat === c)), 'd') || 'treats', t = Object.values(NEIGH).find(n => n.bad.includes(c)); return thing(m, c, 5, t ? t.like.slice() : [0, 0, 0]); } },
  banker: { lines: 3, markup: 1.5, floor: 1.15, staff: 14, cash: 2.5, ads: .015, dividend: .5, step: .02, design: (S, v, m) => thing(m, fresh(S, v, m), 5, [0, 0, 0], .3) },
  leverage: { lines: 6, gap: 1, markup: 1.45, floor: 1.06, staff: 90, cash: .8, ads: .04, borrow: 2.5, plant: .9, dividend: 0, design: (S, v, m) => thing(m, fresh(S, v, m, 4), 5, [0, 0, 0]) },
  saboteur: { lines: 4, markup: 1.15, floor: .85, staff: 30, ads: .03, wage: 1.25,
    design: (S, v, m) => { const r = S.firms[rival(v.f.id)].products.map(i => S.products[i]).filter(Boolean), t = r.length ? pick(m.Z, r, 'd') : null; return t ? { ...thing(m, t.cat, t.q, t.style.slice()), price: R(t.price * .85) } : thing(m, fresh(S, v, m), 4, [0, 0, 0]); },
    extra: (S, v, m, D) => { const o = staffOf(S, rival(v.f.id)); if (o.length && v.cash > 2000000) { const x = o.slice().sort((a, b) => b.p.skill - a.p.skill)[0]; D.poach = { person: x.p.id, wage: R(x.p.wage * 1.3) }; } } },
  beginner: { abroad: false, branches: false, lines: 1, markup: 1.5, floor: 1, staff: 3, ads: 0, step: .02, design: (S, v, m) => thing(m, pick(m.Z, EASY, 'd'), 5, [0, 0, 0]) },
  // Learns by trying: nudges each price a little and keeps going while profit rises.
  climber: { lines: 5, markup: 1.55, floor: 1.02, staff: 60, ads: .02, plant: .5, reprice: false, design: (S, v, m) => thing(m, fresh(S, v, m), 4 + Math.floor(rnd(m.Z, 'd') * 4), [range(m.Z, -.4, .4, 'd'), range(m.Z, -.4, .4, 'd'), range(m.Z, -.4, .4, 'd')]),
    extra: (S, v, m, D) => { for (const p of v.mine) {
      const n = m.p[p.id], x = last(hist(p, 1)); if (!n || !x) continue; const c = sheet(S, v.f).of(p).all * 1.06, g = (x.sold + x.sent) * (n.price - c);
      if (n.age > 2) { if (n.g !== undefined && g < n.g * .995) n.dir = -(n.dir || 1); n.price = clamp(n.price * (1 + .045 * (n.dir || 1)), c * .97, c * 4); if (D.products[p.id]) D.products[p.id].price = R(n.price); } n.g = g; } } },
  nobody: null,
};
// A player: give it the town each month and it answers with a Plan. tweak changes a style's settings.
export function player(name, k, seed = 1, tweak = {}) { const st = STYLES[name] && { ...STYLES[name], ...tweak }, m = { Z: { seed: seed * 977 + (k === 'A' ? 1 : 2), rs: {} } }; return { name, k, m, plan: S => st && S.firms[k]?.alive ? manage(S, k, m, st) : {} }; }

// Quiet month: keep what exists running. No new lines, no loans, no dividends, no share dealing, small careful price moves.
export function deputy(S, k) {
  const f = S.firms[k]; if (!f) return {}; const v = view(S, k), D = { products: {} }, sh = sheet(S, f), till = 1 + (S.council.tax.sales || 0), pay = v.staff.reduce((a, x) => a + x.p.wage, 0);
  let hours = sh.cap.hours, purse = Math.max(0, v.cash - pay * 1.2) * .8;
  const ls = v.mine.map(p => {
    const h = hist(p, 3), w = h.length ? h.reduce((a, x) => a + x.sold + x.sent + .4 * x.lost, 0) / h.length : p.make, x = last(h), u = sh.of(p); let price = p.price;
    if (x && x.lost > .1 * (x.sold + 1)) price *= 1.01; else if (x && p.stock > 1.5 * (x.sold + 2)) price *= .985;
    price = Math.max(price, Math.min(p.price, u.all * till * 1.05)); return { p, u, price, make: Math.max(0, w * 1.2 - p.stock), gain: (price / till - u.mat) / u.hrs };
  }).sort((a, b) => b.gain - a.gain);
  for (const l of ls) { const n = Math.max(0, Math.floor(Math.min(l.make, hours / l.u.hrs, purse / Math.max(1, l.u.mat)))); hours -= n * l.u.hrs; purse -= n * l.u.mat; D.products[l.p.id] = { price: R(l.price), make: n, ads: l.p.ads || 0 }; }
  D.jobs = v.staff.length; D.wage = f.wage; return D;
}

// Council policies for tests. Each returns this month's council decisions, already agreed. They look only at the published accounts.
const WISH = ['works', 'site', 'school', 'siding', 'clinic', 'library', 'market', 'branch', 'theatre', 'highstreet', 'school2', 'bus', 'hospital', 'university', 'park'];
function builder(S, o) {
  const P = council.PROJECTS || {}, c = S.council, built = k => (c.built[k] || 0) + c.projects.filter(p => p.kind === k).length, cash = bal(S, 'town'), month = Math.max(1, c.x?.costMonth || 3600000), D = {}, want = []; let purse = cash - month * o.keep;
  const cost = k => P[k].cost * (1 - (P[k].grant || 0)) * (S.world.level || 1), lots = council.freeLots?.(S) ?? 20, coming = c.projects.filter(p => P[p.kind]?.lots).reduce((a, p) => a + P[p.kind].lots, 0), need = S.homes.length * o.room;
  if (P.street && lots + coming < need) for (let n = 0; n < 2 && lots + coming + n * P.street.lots < need; n++) want.push('street');
  const jobs = ['works', 'site', 'factory'].find(k => P[k]); if (jobs && S.hh.length >= P[jobs].at && c.projects.filter(p => p.kind === jobs).length < (o.yards ? 2 : 1) && (S.people?.u > .055 || built(jobs) < S.hh.length / (o.yards || 70))) want.push(jobs);
  for (const k of WISH) if (k !== jobs && P[k] && S.hh.length >= P[k].at && (P[k].many && P[k].many !== 1 ? built(k) < Math.min(P[k].many, S.hh.length / 150) : !built(k))) want.push(k);
  const owed = council.townDebt?.(S) || 0, year = Math.max(1, c.x?.revYear || 48000000); let room = Math.max(0, year * o.debt - owed), bonds = 0; D.projects = [];
  for (const k of want.slice(0, 3)) { const x = cost(k); if (purse >= x) purse -= x; else if (purse + room >= x) { const b = x - Math.max(0, purse); bonds += b; room -= b; purse = 0; } else continue; D.projects.push({ kind: k }); } if (bonds > 100000) D.bonds = R(bonds); return D;
}
// Hold the town's savings between lo and hi months of spending by nudging taxes.
function purse(S, D, lo, hi) { const c = S.council, m = bal(S, 'town') / Math.max(1, c.x?.costMonth || 3600000), t = c.tax; if (S.t % 2) return D; if (m < lo) D.tax = { income: t.income + .01, property: t.property + .0005 }; else if (m > hi) D.tax = { income: Math.max(.04, t.income - .01), sales: Math.max(.02, t.sales - .005) }; return D; }
const all = x => Object.fromEntries(['school', 'clinic', 'safety', 'streets', 'parks'].map(k => [k, x]));
export const POLICIES = {
  none: () => ({}),
  balanced: S => purse(S, builder(S, { keep: 2, room: .12, debt: .8 }), 2, 7),
  // A town that wants to grow: plots and yards built ahead of need, paid for with bonds while the income is rising.
  grow: S => purse(S, builder(S, { keep: 1, room: .4, debt: 2.2, yards: 18 }), 1, 5),
  lowtax: S => { const D = builder(S, { keep: 1, room: .1, debt: .5 }), t = S.council.tax; D.tax = { income: Math.max(.06, t.income - .02), sales: Math.max(.03, t.sales - .01), profit: Math.max(.05, t.profit - .03) }; D.services = all(.8); return D; },
  spender: S => { const D = builder(S, { keep: 0, room: .25, debt: 3 }); D.services = all(1.3); D.benefit = .6; return D; },
  protect: S => { const D = purse(S, builder(S, { keep: 2, room: .1, debt: .6 }), 2, 7); D.tariff = { all: .25 }; return D; },
  neglect: S => ({ services: all(.5), tax: { income: .1 } }),
};
