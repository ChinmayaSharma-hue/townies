// Computer players for testing, and deputy() for quiet months. They see only what a player sees: their own books, prices and
// quality on the shelves, published statistics, and market research they have paid for. They keep notes in `m`, outside the town.
import { CATS, CK, matQ, hrsQ, HOURS, WAGE, NEIGH } from './data.js';
import { bal, debt } from './money.js'; import { worth } from './books.js'; import { staffOf, clamp } from './state.js';
import { rnd, pick, range } from './rng.js';
const R = Math.round, last = a => a[a.length - 1], sum = o => Object.values(o || {}).reduce((x, y) => x + (+y || 0), 0);
// Monthly sales history of a product, whatever shape the shop module keeps it in.
export const hist = (p, n) => (p.hist || []).slice(-n).map(h => typeof h === 'number' ? { sold: h, lost: 0, sent: 0, to: {} } : { sold: h.sold || 0, lost: h.lost || 0, sent: typeof h.sent === 'number' ? h.sent : sum(h.sent), to: typeof h.sent === 'object' && h.sent || {} });
export const hoursFor = p => CATS[p.cat].hrs * hrsQ(p.q);
export const matFor = (S, p) => p.stock > 1 && p.val > 0 ? p.val / p.stock : CATS[p.cat].mat * matQ(p.q) * (S.world.price?.[p.cat] || 1);
const unit = (S, f, p) => matFor(S, p) + hoursFor(p) * (f.wage || WAGE) / HOURS;

export function view(S, k) {
  const f = S.firms[k], shelf = {}; for (const c of CK) shelf[c] = [];
  for (const id in S.products) { const p = S.products[id]; if (p.firm !== k && shelf[p.cat] && (S.firms[p.firm]?.alive || p.firm.startsWith('w:'))) shelf[p.cat].push({ price: p.price, q: p.q, style: p.style, firm: p.firm }); }
  return { f, cash: bal(S, k), owed: debt(S, k), staff: staffOf(S, k), mine: f.products.map(i => S.products[i]).filter(Boolean), shelf, pub: last(S.stats) || {}, hh: S.hh.length, was: last(f.hist) || null, wallet: bal(S, 'p' + k) };
}
// How good a category looks from outside: spending per month, crowding, and margin after materials.
export function appeal(S, v, c) { const C = CATS[c], size = v.hh * 300000 * C.share, room = size / (v.shelf[c].length + 1.5), mine = HOURS * C.base / C.hrs; return Math.min(room, mine * 2) * (1 - C.mat / C.base); }

// The everyday running of a company, shared by every style. st = the style's settings, m = this player's notes.
export function manage(S, k, m, st) {
  const v = view(S, k), f = v.f, D = { products: {} }; m.p ||= {}; m.t = (m.t || 0) + 1;
  const reach = st.cash ?? 1.2, payroll = v.staff.reduce((a, x) => a + x.p.wage, 0);

  // 1. Price and demand for each line
  let need = 0; const lines = [];
  for (const p of v.mine) {
    const n = m.p[p.id] ||= { price: p.price, age: 0, guess: Math.max(8, p.make) }; n.age++;
    const x = last(hist(p, 3)), c = unit(S, f, p);
    if (x) {
      const w = x.sold + .6 * x.lost; n.guess = n.age <= 2 ? Math.max(w * 1.15, 4) : .6 * w * 1.04 + .4 * n.guess;
      if (st.reprice !== false) { const step = st.step ?? .03; if (x.lost > .08 * (x.sold + 1)) n.price *= 1 + step; else if (p.stock > 1.2 * (x.sold + 2)) n.price *= 1 - step; }
    }
    n.price = clamp(n.price, c * (st.floor ?? 1.08), c * (st.markup ?? 1.5) * 1.5);
    let out = 0; const ex = {};
    if (st.exports) { const t0 = n.ex ||= {}; for (const t of st.exports(S, v, p)) { const sent = x?.to[t] || 0; ex[t] = R(n.price * (st.expMark ?? 1.05)); t0[t] = sent ? sent * 1.12 + 2 : (t0[t] ?? 12) * .9; out += t0[t]; } for (const t in p.export) if (!(t in ex)) ex[t] = 0; }
    const make = Math.max(0, n.guess * 1.12 + out - Math.max(0, p.stock - .15 * n.guess));
    lines.push({ p, n, make, gain: (n.price * .94 - matFor(S, p)) / hoursFor(p), ex }); need += make * hoursFor(p);
  }

  // 2. People: hire while an extra pair of hands earns more than it costs, and only as fast as the cash allows
  const have = v.staff.length, skill = have ? v.staff.reduce((a, x) => a + x.p.skill, 0) / have : 1;
  const wage = R(clamp(st.wage ?? 1, .7, 1.6) * (v.pub.wage > 50000 ? v.pub.wage : WAGE)), best = Math.max(0, ...lines.map(l => l.gain));
  let jobs = clamp(Math.ceil(need / (HOURS * skill) - 1 + .15), 0, st.staff ?? 40); jobs = Math.min(jobs, have + Math.max(1, Math.ceil(have * .35)));
  if (best * HOURS * skill < wage * 1.05) jobs = Math.min(jobs, Math.max(0, have - 1));
  while (jobs > have && v.cash < (payroll + (jobs - have) * wage) * reach) jobs--;
  while (jobs > 0 && v.cash < jobs * wage * .6) jobs--;
  D.jobs = jobs; D.wage = wage;

  // 3. Share the hours out, best line first, and never spend more than the spare cash on materials
  let hours = (1 + Math.min(jobs, have + 1) * skill) * HOURS, purse = Math.max(0, v.cash - payroll * .9) * .8;
  for (const l of lines.sort((a, b) => b.gain - a.gain)) {
    const mat = matFor(S, l.p), sold = last(hist(l.p, 1))?.sold ?? 0, n = Math.max(0, Math.floor(Math.min(l.make, hours / hoursFor(l.p), purse / Math.max(1, mat))));
    hours -= n * hoursFor(l.p); purse -= n * mat;
    D.products[l.p.id] = { price: R(l.n.price), make: n, ads: R(clamp(sold * l.n.price * (st.ads ?? .02), st.ads ? 3000 : 0, v.cash * .05)) };
    if (Object.keys(l.ex).length) D.products[l.p.id].export = l.ex;
  }

  // 4. Lines: drop losers, add new ones when there is time and money
  for (const l of lines) if (l.n.age > 5 && v.mine.length > 1 && l.n.guess * l.n.price < 60000) { D.drop = [l.p.id]; break; }
  const room = v.mine.length < (st.lines ?? 3) && m.t - (m.new || 0) >= (st.gap ?? 2) && v.cash > payroll * reach + 600000 && hours > 15;
  if (!v.mine.length || room) {
    const o = st.design(S, v, m);
    if (o) {
      m.new = m.t; const C = CATS[o.cat], mat = C.mat * matQ(o.q) * (S.world.price?.[o.cat] || 1), hr = C.hrs * hrsQ(o.q);
      o.price = R(o.price ?? (mat + hr * WAGE / HOURS) * (st.markup ?? 1.5));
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
  if (st.research && v.cash > 1500000) D.research = R(st.research);
  if (D.new || m.t < 4) D.pitch = Object.fromEntries(v.mine.map(p => [p.id, 2]));
  st.extra?.(S, v, m, D); return D;
}

// Market research: ask n residents what they like. A noisy picture, as a paid survey would give, never the truth.
export function survey(S, Z, n = 30) { const out = []; for (let i = 0; i < n && S.hh.length; i++) { const h = S.hh[Math.floor(rnd(Z, 's') * S.hh.length)]; out.push({ taste: h.taste.map(x => clamp(x + range(Z, -.25, .25, 's'), -1, 1)), fuss: clamp(h.fuss + range(Z, -.2, .2, 's'), 0, 1) }); } return out; }
const fresh = (S, v, m, n = 3) => { const own = v.mine.map(p => p.cat), a = CK.filter(c => !own.includes(c)).sort((x, y) => appeal(S, v, y) - appeal(S, v, x)).slice(0, n); return pick(m.Z, a.length ? a : CK, 'd'); };
const thing = (m, cat, q, style, local = .2) => ({ cat, kind: pick(m.Z, CATS[cat].kinds, 'd'), name: 'Line ' + m.t, q, style, local });
const mid = a => [0, 1, 2].map(i => a.reduce((x, y) => x + y.taste[i], 0) / Math.max(1, a.length));
const rival = k => k === 'A' ? 'B' : 'A';
// Studies groups of residents and designs for a group that nobody on the shelf suits well.
function gap(S, v, m) {
  const s = survey(S, m.Z, 40), own = v.mine.map(p => p.cat); let best = null;
  const groups = [s, ...[[2, 1], [2, -1], [0, 1], [0, -1], [1, 1], [1, -1]].map(([i, d]) => s.filter(x => x.taste[i] * d > .18))].filter(g => g.length > 5);
  for (const c of CK) {
    const pool = v.shelf[c].concat(v.mine.filter(p => p.cat === c));
    for (const g of groups) { const t = mid(g), near = Math.min(1.5, ...pool.map(p => Math.hypot(...p.style.map((y, i) => y - t[i])))), sc = appeal(S, v, c) * Math.sqrt(g.length / s.length) * (.5 + near) * (own.includes(c) ? .5 : 1); if (!best || sc > best.sc) best = { sc, c, t, f: g.reduce((a, x) => a + x.fuss, 0) / g.length }; }
  }
  return best && thing(m, best.c, 4 + R(best.f * 4), best.t.map(x => clamp(x * 1.2, -1, 1)));
}
const EASY = ['cafe', 'treats', 'home', 'clothes', 'care', 'play', 'books'];

export const STYLES = {
  cheap: { lines: 5, markup: 1.28, floor: 1.04, staff: 60, ads: .01, wage: .95, plant: .5, design: (S, v, m) => thing(m, fresh(S, v, m), 3, [0, 0, 0]) },
  premium: { lines: 3, markup: 2, floor: 1.3, staff: 25, ads: .06, wage: 1.12, plant: .3, design: (S, v, m) => thing(m, fresh(S, v, m), 8, [.1, .4, 0], .5) },
  trend: { lines: 4, markup: 1.6, floor: 1.12, staff: 30, ads: .03, research: 60000, plant: .3, design: gap },
  exporter: { lines: 4, markup: 1.5, floor: 1.1, staff: 60, ads: .015, plant: .5, expMark: 1.08, exports: (S, v, p) => Object.keys(NEIGH).filter(t => !NEIGH[t].good.includes(p.cat)),
    design: (S, v, m) => { const c = pick(m.Z, ['treats', 'books', 'clothes', 'home', 'care', 'play'].filter(c => !v.mine.some(p => p.cat === c)), 'd') || 'treats', t = Object.values(NEIGH).find(n => n.bad.includes(c)); return thing(m, c, 5, t ? t.like.slice() : [0, 0, 0]); } },
  banker: { lines: 3, markup: 1.5, floor: 1.15, staff: 14, cash: 2.5, ads: .015, dividend: .5, step: .02, design: (S, v, m) => thing(m, fresh(S, v, m), 5, [0, 0, 0], .3) },
  leverage: { lines: 6, gap: 1, markup: 1.45, floor: 1.06, staff: 90, cash: .8, ads: .04, borrow: 2.5, plant: .9, dividend: 0, design: (S, v, m) => thing(m, fresh(S, v, m, 4), 5, [0, 0, 0]) },
  saboteur: { lines: 4, markup: 1.15, floor: .85, staff: 30, ads: .03, wage: 1.25,
    design: (S, v, m) => { const r = S.firms[rival(v.f.id)].products.map(i => S.products[i]).filter(Boolean), t = r.length ? pick(m.Z, r, 'd') : null; return t ? { ...thing(m, t.cat, t.q, t.style.slice()), price: R(t.price * .85) } : thing(m, fresh(S, v, m), 4, [0, 0, 0]); },
    extra: (S, v, m, D) => { const o = staffOf(S, rival(v.f.id)); if (o.length && v.cash > 2000000) { const x = o.slice().sort((a, b) => b.p.skill - a.p.skill)[0]; D.poach = { person: x.p.id, wage: R(x.p.wage * 1.3) }; } } },
  beginner: { lines: 1, markup: 1.5, floor: 1, staff: 3, ads: 0, step: .02, design: (S, v, m) => thing(m, pick(m.Z, EASY, 'd'), 5, [0, 0, 0]) },
  // Learns by trying: nudges each price a little and keeps going while profit rises.
  climber: { lines: 5, markup: 1.55, floor: 1.02, staff: 60, ads: .02, plant: .5, reprice: false, design: (S, v, m) => thing(m, fresh(S, v, m), 4 + Math.floor(rnd(m.Z, 'd') * 4), mid(survey(S, m.Z, 25))),
    extra: (S, v, m, D) => { for (const p of v.mine) {
      const n = m.p[p.id], x = last(hist(p, 1)); if (!n || !x) continue; const g = (x.sold + x.sent) * (n.price * .94 - matFor(S, p) - hoursFor(p) * WAGE / HOURS * .6);
      if (n.age > 2) { if (n.g !== undefined && g < n.g * .995) n.dir = -(n.dir || 1); n.price = clamp(n.price * (1 + .045 * (n.dir || 1)), unit(S, v.f, p) * .95, unit(S, v.f, p) * 4); if (D.products[p.id]) D.products[p.id].price = R(n.price); } n.g = g; } } },
  nobody: null,
};
// A player: give it the town each month and it answers with a Plan. tweak changes a style's settings.
export function player(name, k, seed = 1, tweak = {}) { const st = STYLES[name] && { ...STYLES[name], ...tweak }, m = { Z: { seed: seed * 977 + (k === 'A' ? 1 : 2), rs: {} } }; return { name, k, m, plan: S => st && S.firms[k]?.alive ? manage(S, k, m, st) : {} }; }

// Quiet month: keep what exists running. No new lines, no loans, no dividends, no share dealing, small careful price moves.
export function deputy(S, k) {
  const f = S.firms[k]; if (!f) return {}; const v = view(S, k), D = { products: {} }, have = v.staff.length, pay = v.staff.reduce((a, x) => a + x.p.wage, 0), skill = have ? v.staff.reduce((a, x) => a + x.p.skill, 0) / have : 1;
  let hours = (1 + have * skill) * HOURS, purse = Math.max(0, v.cash - pay * 1.1) * .7;
  const ls = v.mine.map(p => {
    const h = hist(p, 3), w = h.length ? h.reduce((a, x) => a + x.sold + x.sent + .4 * x.lost, 0) / h.length : p.make, x = last(h), c = unit(S, f, p); let price = p.price;
    if (x && x.lost > .1 * (x.sold + 1)) price *= 1.01; else if (x && p.stock > 1.5 * (x.sold + 2)) price *= .985;
    price = Math.max(price, Math.min(p.price, c * 1.05)); return { p, price, make: Math.max(0, w * 1.2 - p.stock), gain: (price * .94 - matFor(S, p)) / hoursFor(p) };
  }).sort((a, b) => b.gain - a.gain);
  for (const l of ls) { const mat = matFor(S, l.p), n = Math.max(0, Math.floor(Math.min(l.make, hours / hoursFor(l.p), purse / Math.max(1, mat)))); hours -= n * hoursFor(l.p); purse -= n * mat; D.products[l.p.id] = { price: R(l.price), make: n, ads: l.p.ads || 0 }; }
  D.jobs = have; D.wage = f.wage; return D;
}

// Council policies for tests. Each returns the council's decisions for this month.
export const POLICIES = { none: () => ({}) };
