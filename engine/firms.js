// How companies make things, and how every computer-run firm decides. (Ranges quoted as "row n" are in docs/REAL.md.)
// Making: hours come from staff (and founders), stretched by machines with diminishing returns. Materials are bought through trade.js.
// Pricing: unit cost plus a markup. The markup creeps up when goods run short, down when they pile up, and otherwise feels its way
//   towards more profit. Prices are looked at about once in eight months, because changing them is a nuisance (row 20).
// Hiring: enough people for expected sales. Quick to hire, slow to fire; wages go up when jobs stay empty and do not go down.
import { bal, repay, pay } from './money.js';
import { earn, spend, stockIn, stockOut, buyPlant, sellPlant, wear, raise, payout, forgive, loseShares, worth, profit } from './books.js';
import { newFirm, newProduct, staffOf, hhOf, touch, clamp, say } from './state.js';
import { rnd, range, chance, norm, pick, weighted } from './rng.js';
import { CATS, CK, HOURS, WAGE, matQ, hrsQ, SURNAMES } from './data.js';
import { law, mk, expect, survey, noOne, effect } from './shop.js';
import * as trade from './trade.js'; import * as bank from './bank.js'; import * as exchange from './exchange.js';

export const K = {
  bare: .68, gain: .6, half: 1200000,      // output per hour: .68 with bare hands, about 1 in an ordinary shop ($9,000 of fittings a head), at most 1.28
  bulk: [.7, .9],                          // the same for the mill, the farm and other big employers, whose machines do more
  line: 12, lineShop: 3,                   // and hours a month each product line takes to design for, stock, label and explain. Selling twelve things is not free
  mind: 40,                                // hours a month that go on keeping the place running
  keeper: .6, draw: .5,                   // a shopkeeper puts in 60% of full hours on top of the staff, and takes home 50% of a usual wage if the till allows
  wear: .011, wearHomes: .0012,            // machines lose 1.1% a month, houses 1.4% a year
  spoil: { food: .35, cafe: .75, treats: .4, clothes: .03, home: .008, care: .01, play: .01, gadget: .02, books: .02 },
  reprice: .115, step: .075, mark: [.1, 1.3], start: .36,
  rent: 30000, rentShare: .03,             // a shopfront: $300 a month plus 3% of sales, paid to the landlord
  hold: { food: .12, cafe: .15, treats: .15 }, holdElse: .25, lumpy: .9,        // spare stock, as a share of expected monthly sales
  adHead: 600,                             // advertising per household that reaches 63% of those who have not heard of you
  learn: .055, design: 20000, maxProducts: 12, newAMonth: 3, top: 7, // new firms can make up to quality 7 until they do research
  rd: 300000, rdCut: .05, rdTop: .5,       // about $3,000 of research per step: 5% off labour, or half a point of quality
  giveUp: .55,                             // owners who keep taking home under 55% of what they hoped for shut up shop
  knack: [1.15, .27], miss: .45,            // how much slower than planned newcomers work (average, spread), and how far their goods miss what they had in mind
  hope: [.7, 2.2], purse: [1100000, 2800000], each: 7,   // how wrong would-be shopkeepers are about their sales, what they start with, and households per shop before landlords run out of shopfronts
  keen: .5, newJobs: [.14, .3], ramp: .12, // chance a month that an empty works yard finds an employer; its size as a share of everybody in work; how fast it fills its posts
  bench: 2300000,                          // machines a big employer wants for each person, in cents
  slackU: .09,                             // once 9% are out of work nobody raises an offer: there are people enough
  bid: .004, bidTop: 1.1,                  // a month with an empty post adds 0.4% to the offer, up to 1.2%, and never more than 10% above the going rate
  safe: 1.25,                              // a shop keeps this many months of wages and materials before it spends on anything else
  branch: { cost: 1800000, rent: .8, hours: 55, max: 12 },      // opening a branch: fitting-out, rent against the main shop's, hours a month behind its counter
  margin: .05, anchorGrow: .03, open: .13, sinkMonths: 2,
};
const num = (v, lo, hi, or) => { v = typeof v === 'number' ? v : NaN; return Number.isFinite(v) ? clamp(v, lo, hi) : or; };
const isCat = c => typeof c === 'string' && Object.hasOwn(CATS, c);      // names from a browser can be anything, even 'constructor'
const P = S => mk(S).P, fresh = c => K.hold[c] !== undefined, last = (f, n = 1) => f.hist.slice(-n), mean = (a, g) => a.length ? a.reduce((x, y) => x + g(y), 0) / a.length : 0;
const sale = h => (h.sales || 0) + (h.export || 0);
const wageBill = (S, f) => { let t = 0; for (const s of staffOf(S, f.id)) t += s.p.wage; return t; };
// Money a shop must have in the till before the first customer comes in: this month's wages and this month's materials.
const float = (S, f) => wageBill(S, f) + (f.mem.mats || 0);
const paper = S => S.firms.paper && S.firms.paper.alive ? 'paper' : 'w:away';

// ---- Branches ----
// A second shop in another part of town. People buy more from a place on their own street (shop.js measures from the nearest one). It costs money
// to fit out, rent every month, and somebody has to stand behind the counter. d = the district's id.
export function branchQuote(S, f, d) { const at = S.map.districts.find(q => q.id === d), homes = at ? S.homes.filter(k => k.d === d && k.hh).length : 0, have = f.branches || []; const why = !at ? 'There is no such part of town.' : at.zone === 'works' ? 'Nobody lives there.' : have.some(b => b.d === d) ? 'You are there already.' : have.length >= K.branch.max ? 'That is as many as one company can look after.' : null; return { ok: !why, why, cost: Math.round(K.branch.cost * P(S)), rent: Math.round(K.rent * K.branch.rent * P(S)), hours: K.branch.hours, homes, name: at?.name }; }
export function openBranch(S, f, d) { const q = branchQuote(S, f, d); if (!q.ok || bal(S, f.id) < q.cost) return false; const at = S.map.districts.find(x => x.id === d); buyPlant(S, f, 'w:sootley', Math.round(q.cost * .5)); spend(S, f, 'w:away', Math.round(q.cost * .5), 'fees', 'branch-opening'); (f.branches ||= []).push({ d, x: at.x, y: at.y, since: S.t }); say(S, 'open', `${f.name} opened a branch in ${at.name}.`, { firm: f.id }); return true; }
export function closeBranch(S, f, d) { const n = f.branches?.length || 0; if (!n) return false; f.branches = f.branches.filter(b => b.d !== d); return f.branches.length < n; }

// ---- What a firm can make, and what a thing costs ----
export function capacity(S, f) {
  const st = staffOf(S, f.id); const boss = f.founder ? 1.1 : f.kind === 'shop' ? K.keeper : 0; let raw = HOURS * boss; for (const s of st) raw += HOURS * s.p.skill; const heads = st.length + (boss ? 1 : 0);
  const k = heads ? f.plant / heads : 0, [lo, up] = f.kind === 'anchor' ? K.bulk : [K.bare, K.gain], factor = (lo + up * (1 - Math.exp(-k / (K.half * P(S))))) / (f.mem.slow || 1);
  const mind = K.branch.hours * (f.branches?.length || 0) + (f.products.length && f.kind !== 'shop' ? Math.min(raw * .5, (f.founder && !st.length ? 15 : K.mind) + K.line * (f.products.length - 1)) : f.kind === 'shop' ? Math.min(raw * .3, K.lineShop * Math.max(0, f.products.length - 1)) : 0);
  return { raw, heads, factor, hours: Math.max(raw * .25, raw - mind) * factor, used: f.mem.used || 0 };
}
// hoursEach(S, f, p). The older hoursEach(f, p) still works, but then leaves out any law on opening hours.
export const hoursEach = (S, f, p) => { if (!p) { p = f; f = S; S = null; } return CATS[p.cat].hrs * hrsQ(p.q) * (f.mem.lean || 1) / (S ? 1 - clamp(law(S, 'hours', p.cat), 0, .6) : 1); };      // shorter opening hours: less gets sold per person
const matCost = (S, p) => trade.materialCost?.(S, p.cat, p.q, p.local) ?? CATS[p.cat].mat * matQ(p.q) * P(S);
export function unitCost(S, f, p, cap = capacity(S, f)) {
  const st = staffOf(S, f.id), sk = st.length ? mean(st, s => s.p.skill) : 1, w = (st.length ? mean(st, s => s.p.wage) : f.wage) / (HOURS * sk), hours = hoursEach(S, f, p), mat = matCost(S, p), labour = hours / (cap.factor || K.bare) * w;
  return { mat: Math.round(mat), hours: +hours.toFixed(4), labour: Math.round(labour), total: Math.round(mat + labour) };
}

// ---- Starting state ----
export function init(S) {
  const m = mk(S); m.base = 0; for (const id in S.firms) { const f = S.firms[id]; ready(S, f); if (f.kind === 'anchor') m.base += f.jobs; for (const q of f.products) { S.products[q].who = noOne(); S.products[q].top = 1; } }
  for (const id in S.firms) if (S.firms[id].kind === 'shop') keeper(S, S.firms[id]);
  const cr = S.firms.CR; if (cr && !cr.products.length) { const p = newProduct(S, cr, { cat: 'home', kind: 'clock', name: 'CR Clock, Almost Accurate', q: 3.4, style: [.1, -.2, .2], local: 0, price: CATS.home.base * .8, known: .7 }); p.who = noOne(); }
}
function ready(S, f) { const M = f.mem; M.slow ??= f.kind === 'shop' ? +clamp(norm(S, 1, .1, 'firms'), .8, 1.25).toFixed(3) : 1; M.lean ??= 1; M.top ??= f.kind === 'player' ? K.top : 6.5; M.rd ??= 0; M.slack ??= 0; M.short ??= 0; M.sink ??= 0; M.used ??= 0; }

// ---- Planning ----
export function plan(S, D) {
  for (const id in S.firms) { const f = S.firms[id]; if (!f.alive) continue; ready(S, f); for (const q of f.products) { const p = S.products[q]; p.sold = 0; p.lost = 0; p.sent = {}; p.made = 0; p.whoLast = p.who; p.who = noOne(); } }
  for (const id of Object.keys(S.firms)) { const f = S.firms[id]; if (!f || !f.alive) continue; const B = { player: () => player(S, f, (D && D[f.id]) || {}), shop: () => shopkeeper(S, f), rival: () => rival(S, f), anchor: () => anchor(S, f) }[f.kind]; if (B) B(); else service(S, f); advertise(S, f); }
}
// Adverts tell people a product exists. The first dollars reach the most.
function advertise(S, f) {
  let t = 0;
  for (const id of f.products) { const p = S.products[id], may = 1 - clamp(law(S, 'adverts', p.cat), 0, 1); if (!(p.ads > 0) || may <= 0) continue; const c = Math.min(p.ads * may, Math.max(0, bal(S, f.id) - wageBill(S, f))); if (c <= 0) continue; const loc = Math.round(c / 2); t = f.id === 'paper' ? 0 : spend(S, f, paper(S), loc, 'ads', 'adverts'); t += spend(S, f, 'w:away', c - loc, 'ads', 'adverts'); p.known = clamp(p.known + (1 - p.known) * (1 - Math.exp(-t / (K.adHead * P(S) * S.hh.length))), 0, .98); f.ads += t; }
}

// A player's plan. Everything from the browser is checked; anything odd is ignored.
function player(S, f, d) {
  if (!d || typeof d !== 'object') d = {}; const own = id => typeof id === 'string' && f.products.includes(id) ? S.products[id] : null, M = f.mem;
  const put = num(d.invest, 0, 1e12, 0); if (put) raise(S, f, 'p' + f.id, put, 'owner-in');
  const b = num(d.borrow, 0, 1e12, 0); if (b && bank.borrow) bank.borrow(S, f, Math.round(b));
  for (const id of Array.isArray(d.drop) ? d.drop.slice(0, 20) : []) { const p = own(id); if (p) dropProduct(S, f, p); }
  const pr = d.products && typeof d.products === 'object' ? d.products : {};
  for (const id of Object.keys(pr).slice(0, 40)) { const p = own(id), x = pr[id]; if (!p || !x || typeof x !== 'object') continue; const base = CATS[p.cat].base * P(S); p.price = Math.round(num(x.price, 1, base * 40, p.price)); if (x.make === 'auto') p.auto = 1; else if (num(x.make, 0, 1e6, -1) >= 0) { p.make = Math.floor(num(x.make, 0, 1e6, 0)); p.auto = 0; } p.ads = Math.round(num(x.ads, 0, 1e9, p.ads)); if (num(x.q, 1, 10, 0)) p.goal = num(x.q, 1, 10, p.q);
    if (x.export && typeof x.export === 'object') { p.export = {}; for (const t in S.world.neigh) { const e = num(x.export[t], 0, base * 40, 0); if (e) p.export[t] = Math.round(e); } } }
  for (const o of Array.isArray(d.new) ? d.new.slice(0, K.newAMonth) : []) launch(S, f, o);
  for (const id of [].concat(d.branch ?? []).slice(0, 3)) openBranch(S, f, id); for (const id of [].concat(d.closeBranch ?? []).slice(0, 12)) closeBranch(S, f, id);
  let left = 3; const pi = d.pitch && typeof d.pitch === 'object' ? d.pitch : {}; for (const id of Object.keys(pi).slice(0, 20)) { const p = own(id) || S.products[f.products.find(q => S.products[q].born === S.t && S.products[q].name === id)], v = Math.min(left, num(pi[id], 0, 3, 0)); if (p && v) { p.buzz = Math.max(p.buzz, v); left -= v; } }
  f.jobs = Math.round(num(d.jobs, 0, 500, f.jobs)); f.wage = Math.round(num(d.wage, S.council.minWage || 0, WAGE * 6 * P(S), Math.max(f.wage, S.council.minWage || 0)));
  const mach = num(d.plant, 0, 1e12, 0); if (mach) buyPlant(S, f, 'w:sootley', mach);
  const rs = num(d.research, 0, 1e12, 0); if (rs) research(S, f, rs, d.researchOn === 'cost' ? 'cost' : d.researchOn === 'quality' ? 'quality' : M.rdOn === 'quality' ? 'cost' : 'quality');
  if (d.survey && typeof d.survey === 'object' && isCat(d.survey.cat)) { const c = spend(S, f, 'w:away', num(d.survey.cents, 7500, 1e7, 7500), 'design', 'survey'); if (c >= 7500) M.survey = survey(S, d.survey.cat, c); }
  const rp = num(d.repay, 0, 1e12, 0); if (rp) { let r = rp; for (const L of S.bank.loans.filter(l => l.who === f.id).sort((a, c) => c.spread - a.spread)) { if (r <= 0) break; r -= repay(S, L, r); } }
  for (const id of f.products) { const p = S.products[id]; if (p.goal && p.goal !== p.q) p.q = +(p.q + clamp(Math.min(p.goal, M.top) - p.q, -1, .5)).toFixed(2); if (p.auto) p.make = wantMade(S, f, p); }
}
export const designFee = (S, c, q) => Math.round((K.design + CATS[c].base * 3) * (.6 + q * .08) * P(S));
function launch(S, f, o) {
  if (!o || typeof o !== 'object' || !isCat(o.cat) || f.products.length >= K.maxProducts) return null; const c = CATS[o.cat], q = clamp(num(o.q, 1, 10, 5), 1, f.mem.top), fee = designFee(S, o.cat, q); if (bal(S, f.id) < fee) return null;
  spend(S, f, 'w:away', fee, 'design', 'design'); const txt = (v, or) => (typeof v === 'string' ? v.replace(/[<>&"'`]/g, '').slice(0, 40).trim() : '') || or, kind = c.kinds.includes(o.kind) ? o.kind : c.kinds[0];
  const p = newProduct(S, f, { cat: o.cat, kind, name: txt(o.name, kind), q, style: [0, 1, 2].map(i => num(Array.isArray(o.style) ? o.style[i] : 0, -1, 1, 0)), local: num(o.local, 0, 1, .2), price: num(o.price, 1, c.base * 40 * P(S), c.base * P(S)), make: Math.floor(num(o.make, 0, 1e6, 0)), ads: Math.round(num(o.ads, 0, 1e9, 0)), known: clamp(.22 + .5 * f.brand, .1, .7) }); if (o.make === 'auto' || o.make === undefined) p.auto = 1;
  if (o.export && typeof o.export === 'object') for (const t in S.world.neigh) { const e = num(o.export[t], 0, c.base * 40 * P(S), 0); if (e) p.export[t] = Math.round(e); }
  p.who = noOne(); p.d = 0; return p;
}
export function dropProduct(S, f, p) { clearStock(S, f, p, p.stock, .4); f.products = f.products.filter(x => x !== p.id); delete S.products[p.id]; }
function clearStock(S, f, p, n, share) { const v = stockOut(S, f, p, n); if (v > 0 && share) earn(S, f, 'w:away', v * share, 'other', 'clearance'); }
// Research is steady work with an uncertain finish: money buys progress, the dice only move the date a little.
function research(S, f, cents, on) { const M = f.mem, c = spend(S, f, 'w:away', cents, 'design', 'research'); if (!c) return; M.rdOn = on; M.rd = +(M.rd + Math.pow(c / (K.rd * P(S)), .8) * effect(S, 'research*') * range(S, .65, 1.35, 'firms')).toFixed(3); const need = 1 + .35 * (M.rdN || 0); if (M.rd >= need) { M.rd = +(M.rd - need).toFixed(3); M.rdN = (M.rdN || 0) + 1; if (on === 'cost' || M.top >= 10) M.lean = +Math.max(.6, M.lean * (1 - K.rdCut)).toFixed(4); else M.top = Math.min(10, M.top + K.rdTop); say(S, 'firm', `${f.name} has worked out how to make things ${on === 'cost' || M.top >= 10 ? 'faster' : 'better'}.`, { firm: f.id }); } }

// How many to make: expected sales plus a little spare, less what is on the shelf.
// Few customers means lumpy sales, so small sellers need proportionally more on the shelf.
const buffer = (S, p) => (K.hold[p.cat] ?? K.holdElse) + K.lumpy / Math.sqrt(Math.max(1, (p.d || 0) * p.price / (3000 * P(S))));
function wantMade(S, f, p) { if (!(p.d > 0)) { const e = expect(S, p, { known: Math.max(p.known, .3) }); p.d = e.units * (f.mem.hope || 1); } const out = Object.values(p.export || {}).some(x => x) ? p.dx ?? p.d * .4 : 0; return Math.max(0, Math.round((p.d + out) * (1 + buffer(S, p)) - p.stock)); }

function shopkeeper(S, f) {
  const cap = capacity(S, f), tax = 1 + (S.council.tax.sales || 0); let need = 0, mats = 0;
  for (const id of f.products) {
    const p = S.products[id], u = unitCost(S, f, p, cap), h = p.hist[p.hist.length - 1]; p.mu ??= clamp(p.price / tax / u.total - 1, .05, 1); p.seen ??= u.total;
    p.make = wantMade(S, f, p); const moved = u.total / p.seen - 1;
    if (S.t > 1 && chance(S, K.reprice * (Math.abs(moved) > .1 ? 3 : 1), 'firms')) {
      const was = p.price, lostShare = h ? h.lost / (h.sold + h.lost + 1) : 0, pile = h ? h.stock / (p.d + 1) : 0, got = mean(p.hist.slice(-3), x => x.gain);
      if (lostShare > .07) p.dir = 1; else if (pile > buffer(S, p) * 1.7 + .15) p.dir = -1; else if (p.was !== undefined && got < p.was) p.dir = -(p.dir || 1); else p.dir ||= chance(S, .5, 'firms') ? 1 : -1;
      p.was = got; p.mu = clamp((1 + p.mu) * (1 + p.dir * K.step * range(S, .5, 1.5, 'firms')) - 1, K.mark[0], K.mark[1]); p.price = Math.max(1, Math.round(clamp(u.total * (1 + p.mu) * tax, was * .86, was * 1.16) / 5) * 5); p.mu = p.price / tax / u.total - 1; p.seen = u.total;
    }
    need += p.make * hoursEach(S, f, p); mats += p.make * u.mat;
    if (p.q < f.mem.top && S.t - p.born > 9 && chance(S, .05, 'firms') && bal(S, f.id) > wageBill(S, f) * 2) { const c = Math.round(designFee(S, p.cat, p.q) * .6); spend(S, f, 'w:away', c, 'design', 'design'); const t = avgTaste(S); p.style = p.style.map((v, i) => +clamp(v + .25 * (t[i] - v) + norm(S, 0, .12, 'firms'), -1, 1).toFixed(3)); p.q = +Math.min(f.mem.top, p.q + .4).toFixed(2); p.born = S.t - 4; }
  }
  f.mem.mats = Math.round(mats); staffing(S, f, need, cap); f.mem.hope = 1;
  // Machines and new lines are bought only with what is left once wages and materials are safe. (Buying them first is how shops used to go under.)
  const wb = wageBill(S, f), cash = bal(S, f.id), perHead = f.plant / Math.max(1, cap.heads), good = mean(last(f, 4), madeBy) > 0, safe = float(S, f) * K.safe, spare = cash - safe;
  if (good && spare > 0 && perHead < 1500000 * P(S)) buyPlant(S, f, 'w:sootley', Math.min(spare * .6, f.mem.used > .92 ? 300000 * P(S) * cap.heads : f.plant * K.wear * 1.1));
  if (good && S.t % 6 === +f.id.length % 6 && spare > safe * .5 && f.products.length < 6 && chance(S, .3, 'firms')) { const o = gap(S, f, f.cats.concat(CK.filter(c => !f.cats.includes(c) && rnd(S, 'firms') < .25)), 6); if (o && o.gain > 40000 * P(S)) { const p = launch(S, f, o); if (p) { p.price = o.price; p.d = o.units * .5; p.auto = 0; if (!f.cats.includes(p.cat)) f.cats.push(p.cat); } } }
  for (const id of f.products.slice()) { const p = S.products[id]; if (f.products.length > 1 && p.hist.length > 7 && mean(p.hist.slice(-6), h => h.gain) < 0) dropProduct(S, f, p); }
  if (bal(S, f.id) < float(S, f) * 1.05 && (good || S.t - f.born < 9)) bank.borrow?.(S, f, Math.round(float(S, f) * 1.3 - bal(S, f.id)));
}
const avgTaste = S => { const t = [0, 0, 0]; for (const h of S.hh) for (let i = 0; i < 3; i++) t[i] += h.taste[i]; return t.map(x => x / (S.hh.length || 1)); };
// Turn hours of work into a headcount. Hires at once; lets somebody go only after two slack months.
function staffing(S, f, need, cap) {
  const st = staffOf(S, f.id), sk = st.length ? mean(st, s => s.p.skill) : 1, own = f.kind === 'shop' ? HOURS * K.keeper : -K.mind, least = f.kind === 'shop' ? 0 : 1, x = Math.max(0, need / (cap.factor || 1) - own) / (HOURS * sk), n = st.length, M = f.mem;
  if (x > n + .25) { f.jobs = Math.max(least, Math.min(Math.ceil(x - .25), n + Math.max(1, Math.round(n * .3)))); M.slack = 0; }
  else if (x < n - .85) { M.slack++; f.jobs = M.slack > 1 ? Math.max(least, n - Math.max(1, Math.floor(n * .1))) : n; } else { M.slack = 0; f.jobs = Math.max(least, n); }
  offer(S, f, n);
}
// What to offer newcomers: near the going rate, creeping up while a job stays empty and back down when nobody is needed. The people
// already there keep their pay, because cuts are rare (row 16); people.js passes rises on.
// An employer that is already losing money does not join a bidding war.
function offer(S, f, n, broke) { const M = f.mem, go = S.people?.market || WAGE; if (M.unfilled > 0 && !broke) { M.short++; f.wage = Math.max(Math.min(f.wage, go * 1.01), Math.min(go * K.bidTop, Math.max(f.wage, go * .97) * (1 + Math.min(3, M.short) * K.bid * clamp((K.slackU - (S.people?.uAvg ?? .05)) / .04, 0, 1)))); } else { M.short = 0; f.wage += .06 * (go * (f.kind === 'shop' || f.kind === 'rival' ? .97 : 1.01) - f.wage); } f.wage = Math.round(Math.max(f.wage, S.council.minWage || 0)); }

// Find an opening: try several designs against the real shoppers and keep the one that should earn most.
export function gap(S, f, cats, tries = 5) {
  cats = (cats || []).filter(c => Object.hasOwn(CATS, c)); if (!cats.length) cats = CK;      // nothing in particular in mind: look at everything
  let best = null; const step = Math.max(1, Math.floor(S.hh.length / 60)), tax = 1 + (S.council.tax.sales || 0), t = avgTaste(S), fac = f ? capacity(S, f).factor || 1 : 1.1, top = f ? f.mem.top || 6.5 : 6.5;
  for (let i = 0; i < tries; i++) { const c = pick(S, cats, 'firms'), C = CATS[c], q = +range(S, 2.5, top, 'firms').toFixed(1), style = t.map(v => +clamp(v + norm(S, 0, .35, 'firms'), -1, 1).toFixed(2)), u = matCost(S, { cat: c, q, local: .2 }) + C.hrs * hrsQ(q) / fac * WAGE * P(S) / HOURS, price = Math.round(u * tax * range(S, 1.25, 1.65, 'firms') / 5) * 5, e = expect(S, { id: '-', firm: f ? f.id : '-', cat: c, q, style, local: .2, price, known: .6, born: S.t - 5 }, {}, step), gain = e.units * (price / tax - u), hours = e.units * C.hrs * hrsQ(q) / fac;
    if (!best || gain > best.gain) best = { cat: c, kind: pick(S, C.kinds, 'firms'), q, style, local: .2, price, units: e.units, gain, hours, gross: gain + hours * WAGE * P(S) / HOURS }; }
  return best;
}

// CR. Waits to see what sells, then brings out its own, a bit worse and a good deal cheaper. Sometimes gets carried away.
function rival(S, f) {
  const M = f.mem; M.copied ||= []; M.top = 9;
  if (S.t > 2 && bal(S, f.id) > wageBill(S, f) * 1.5 && chance(S, .55, 'firms')) {
    let v = null, r = 200000 * P(S); for (const id in S.products) { const p = S.products[id], g = S.firms[p.firm]; if (!g || g.kind !== 'player' || S.t - p.born < 2 || M.copied.includes(id)) continue; const h = p.hist.slice(-2), x = mean(h, y => y.sold * y.price); if (x > r) { r = x; v = p; } }
    if (v) { if (f.products.length >= 4) { const worst = f.products.map(i => S.products[i]).sort((a, b) => mean(a.hist.slice(-3), h => h.gain) - mean(b.hist.slice(-3), h => h.gain))[0]; if (worst) dropProduct(S, f, worst); }
      const p = launch(S, f, { cat: v.cat, kind: v.kind, name: 'CR ' + v.name.slice(0, 34), q: Math.max(1, v.q - range(S, 1, 2, 'firms')), style: v.style.map(s => s + norm(S, 0, .1, 'firms')), local: 0, price: v.price * range(S, .74, .86, 'firms') });
      if (p) { M.copied.push(v.id); if (M.copied.length > 30) M.copied.shift(); p.copy = v.id; p.auto = 0; p.known = Math.max(p.known, v.known * .6); const wild = chance(S, .3, 'firms'); p.d = mean(v.hist.slice(-2), h => h.sold) * (wild ? 1.7 : .6); if (wild) p.wild = 1; say(S, 'cr', `CR Holdings has launched ${p.name}. It looks familiar.`, { firm: 'CR', product: p.id, copy: v.id }); } }
  }
  shopkeeper(S, f);
  if (bal(S, f.id) < wageBill(S, f) * .5 && worth(S, f) < 1500000) { raise(S, f, 'w:funds', 2000000, 'mystery-investor'); say(S, 'cr', 'CR Holdings has found another investor. Nobody knows who.', { firm: 'CR' }); }
}

// Big employers who sell outside town. They grow while they make money and there is room on their site.
function anchor(S, f) {
  const n = staffOf(S, f.id).length, M = f.mem, h = last(f, 3), s = mean(h, sale), g = s ? mean(h, madeBy) / s : .05, wb = wageBill(S, f), cash = bal(S, f.id), cap = capacity(S, f); M.room ??= Math.round(f.jobs * 1.15);
  const young = S.t - f.born < 18; if (S.t > 2) { if ((g > .03 || young) && cash > wb * 1.5 && n >= f.jobs - 1 && f.jobs < M.room) f.jobs = Math.min(Math.max(f.jobs, M.room), f.jobs + Math.max(1, Math.round((young ? M.room * K.ramp : f.jobs * K.anchorGrow) * S.speed))); /* a new works fills its floor quickly, an old one adds a few */ else if (g < -.04 && cash < wb * 4 || cash < wb) { M.slack++; if (M.slack > 1) f.jobs = Math.max(2, Math.min(n, f.jobs) - Math.max(1, Math.round(n * .05))); } else M.slack = 0; f.jobs = Math.min(f.jobs, Math.max(M.room, n)); }
  offer(S, f, n, g < .01 && S.t - f.born > 12); const full = K.bench * P(S) * Math.max(n, Math.min(f.jobs, n * 1.15)); if ((g > -.06 || young) && cash > wb * 2.5 && f.plant < full) buyPlant(S, f, 'w:sootley', Math.min(cash - wb * 2, Math.max(f.plant * K.wear * 1.1, (full - f.plant) * .25)));      // machines for the people it has, a few months behind the hiring
  if (cash < wb * .6 && g > 0) bank.borrow?.(S, f, Math.round(wb));
}
// The railway, the power works, the builder and the landlord staff up or down with their takings.
const PAYS = { rail: .55, power: .42, build: .5, land: .1 };
function service(S, f) {
  const n = staffOf(S, f.id).length, h = last(f, 4), s = mean(h, sale), M = f.mem; if (S.t > 3) { let x = f.kind === 'land' ? 1 + S.homes.length / 160 : f.kind === 'build' && M.want ? M.want / HOURS / 1.1 : s * PAYS[f.kind] / (wageBill(S, f) / (n || 1) || f.wage); if (f.kind === 'build') x = Math.max(3, x); x = Math.max(1, x); if (x > f.jobs + .4) { f.jobs += Math.max(1, Math.round(f.jobs * .12)); M.slack = 0; } else if (x < f.jobs - .8 && ++M.slack > 2) f.jobs = Math.max(1, f.jobs - Math.max(1, Math.round(f.jobs * .06))); }
  offer(S, f, n); const wb = wageBill(S, f), cash = bal(S, f.id); if (f.kind !== 'land' && mean(h, madeBy) > 0 && cash > wb * 2.5) buyPlant(S, f, 'w:sootley', Math.min(cash - wb * 2, f.plant * K.wear * (n > 1 ? 1.15 : 1)));
}

// ---- Making things ----
export function produce(S) {
  for (const id in S.firms) {
    const f = S.firms[id]; if (!f.alive) continue; const cap = capacity(S, f), M = f.mem; if (M.slow === undefined) ready(S, f);
    if (f.kind !== 'power') spend(S, f, S.firms.power ? 'power' : 'w:away', Math.min(f.plant, 6e9) * .0018 + sale(last(f)[0] || {}) * .008, 'power', 'bill:power');
    if (!f.products.length) { M.out = Math.round(cap.hours); if (f.kind === 'rail') earn(S, f, 'w:away', 1250000 * P(S) * (1 + .15 * (S.world.cycle || 0)) * Math.pow(S.hh.length / 60, .7), 'sales', 'through-trains'); if (f.kind === 'rail' || f.kind === 'power') spend(S, f, f.kind === 'rail' ? 'w:away' : 'w:sootley', sale(last(f)[0] || { sales: 1400000 }) * (f.kind === 'rail' ? .24 : .34), 'cogs', 'fuel'); continue; }
    if (!f.founder || staffOf(S, f.id).length || f.branches?.length) spend(S, f, S.firms.land ? 'land' : 'w:away', K.rent * P(S) * (1 + K.branch.rent * (f.branches?.length || 0)) + (last(f)[0]?.sales || 0) * K.rentShare, 'rent', 'rent:shop');   // a lone founder works from home
    const want = f.products.map(q => S.products[q]), need = want.reduce((a, p) => a + p.make * hoursEach(S, f, p), 0), ratio = need > cap.hours ? cap.hours / need : 1; M.used = +(cap.hours ? Math.min(1, need / cap.hours) : 0).toFixed(3);
    // Suppliers and the bank will carry a shop for a few weeks if its books are decent: stock on credit, paid off from the till.
    if (f.kind === 'shop' || f.kind === 'rival') { const gap = wageBill(S, f) + want.reduce((a, p) => a + p.make * ratio * matCost(S, p), 0) * 1.02 - bal(S, f.id); if (gap > 20000 && !(f.mem.sink > 0)) bank.overdraft?.(S, f, gap); }
    for (const p of want) {
      const back = wageBill(S, f), free = Math.max(0, bal(S, f.id) - back), u = matCost(S, p), n = Math.min(Math.floor(p.make * ratio), Math.floor(free / Math.max(1, u))); p.made = 0; if (n <= 0) continue; const was = p.stock;   // wages are kept back first
      if (trade.buyMaterials && trade.materialCost) trade.buyMaterials(S, f, p, n); else stockIn(S, f, p, 'w:oldquay', n, Math.round(u * n)); p.made = p.stock - was;
    }
  }
}

// ---- End of the month ----
export function close(S) {
  const tax = 1 + (S.council.tax.sales || 0), m = mk(S);
  for (const id of Object.keys(S.firms)) {
    const f = S.firms[id]; if (!f || !f.alive) continue; wear(S, f, f.plant * (f.kind === 'land' ? K.wearHomes : K.wear)); let rs = 0, rw = 0; const cap = f.products.length ? capacity(S, f) : null;
    for (const q of f.products) {
      const p = S.products[q], out = Object.values(p.sent || {}).reduce((a, x) => a + x, 0), u = unitCost(S, f, p, cap), bad = Math.min(p.stock, Math.floor(p.stock * K.spoil[p.cat] + rnd(S, 'firms'))); if (bad) stockOut(S, f, p, bad);
      const gain = Math.round((p.sold + out) * (p.price / tax - u.total) - bad * u.mat - p.ads), seen = p.sold + p.lost * .6; p.hist.push({ t: S.t, price: p.price, q: p.q, made: p.made, sold: p.sold, lost: p.lost, sent: out, bad, stock: p.stock, gain, known: +p.known.toFixed(3), rep: +p.rep.toFixed(3) }); if (p.hist.length > 24) p.hist.shift();
      p.d = +((p.d > 0 ? p.d * .55 + seen * .45 : seen)).toFixed(2); if (out || p.dx) p.dx = +((p.dx ?? out) * .5 + out * .5).toFixed(2);
      // Is it worth the money? Buyers judge quality against what the price led them to expect, and running out annoys them.
      const fair = 5 + 3.2 * Math.log(p.price / (CATS[p.cat].base * P(S))), t = clamp(.5 + .075 * (p.q - fair) + .03 * (p.q - 5), .05, .95); if (p.sold + out > 0) p.rep = +clamp(p.rep + .14 * (t - p.rep) - .03 * (p.lost / (p.sold + p.lost + 1)), .02, .98).toFixed(4);
      const reach = (.07 + .42 * Math.min(1, p.sold / (S.hh.length * (fresh(p.cat) ? 1.2 : .35)))) * Math.pow(60 / Math.max(60, S.hh.length), .25); p.known = +clamp(p.known * .97 + (1 - p.known) * reach, .02, .98).toFixed(4); p.buzz = p.buzz > .1 ? +(p.buzz * .5).toFixed(3) : 0;
      rs += p.rep * (p.sold + out) * p.price; rw += (p.sold + out) * p.price;
    }
    if (f.products.length) { const t = .12 + .55 * (rw ? rs / rw : .3) + .25 * (1 - Math.exp(-f.ads / (K.adHead * 2 * P(S) * S.hh.length))); f.brand = +clamp(f.brand + K.learn * (t - f.brand), .02, .98).toFixed(4); f.ads = Math.round(f.ads * .6); }
    sinking(S, f);
  }
  owners(S); openings(S);
}
// Small shops are run by somebody who lives here. They draw a living from the till when they can, and less when they can't.
function keeper(S, f) { const k = weighted(S, S.hh, h => h.mem?.shop || h.people[0].age > 72 ? 0 : 2000000 + bal(S, h.id), 'firms'); f.mem.owner = k ? k.id : null; if (k) (k.mem ||= {}).shop = f.id; }
function till(S, f) { const h = f.mem.owner && hhOf(S, f.mem.owner); if (!h) { keeper(S, f); return; } const c = spend(S, f, h.id, Math.min(K.draw * (S.people?.market || WAGE), Math.max(0, bal(S, f.id) - wageBill(S, f) * 1.1 - 60000)), 'wages', 'wage:owner'), M = f.mem; M.take = +((M.take ?? 1) * .75 + .25 * c / (K.draw * (S.people?.market || WAGE))).toFixed(3); pay(S, h.id, 'town', c * (S.council.tax.income || 0), 'tax:income'); h.mem.own = Math.round(c * (1 - (S.council.tax.income || 0))); }

// Who pays dividends: this pays the owners of private firms. exchange.close pays for listed firms, for private ones a player has taken over
// (f.ctrl), and for the players' own companies. Every firm is in exactly one of those groups.
const mine = f => f.alive && !f.listed && !f.ctrl && f.kind !== 'player' && f.kind !== 'rival';
const madeBy = h => h.profit - (h.founder || 0);      // how the business did, before founders pay themselves
// The land company sells homes as well as letting them. What it gets is paid back to the bank and then to its owners: cash in a drawer
// is money nobody in town can spend. It keeps enough for the homes it is building and a few more.
function landlord(S) {
  const f = S.firms.land; if (!f || !f.alive) return; const open = (S.housing?.sites || []).reduce((a, s) => a + (s.owner === 'land' ? Math.max(0, s.cost - s.paid) : 0), 0), busy = Math.min(40, S.housing?.flow || 0) * 5000000;
  let spare = (bal(S, 'land') - open * 1.2 - busy - wageBill(S, f) * 3 - 12000000 * Math.max(1, S.hh.length / 60) * P(S)) * .25; if (!(spare > 0)) return;
  for (const L of S.bank.loans) if (L.who === 'land' && spare > 0) spare -= repay(S, L, spare * .6);
  const held = Object.keys(S.ex.hold).filter(w => S.ex.hold[w].land > 0), all = held.reduce((a, w) => a + S.ex.hold[w].land, 0), x = Math.min(spare, f.eq * .1); if (!(x > 0)) return;
  if (!all) payout(S, f, 'w:funds', x, 'dividend'); else for (const w of held) { const c = payout(S, f, w, Math.floor(x * S.ex.hold[w].land / all), 'dividend'); if (S.acc[w] !== undefined && !S.firms[w]) pay(S, w, 'town', Math.floor(c * (S.council.tax.income || 0) * .5), 'tax:dividend'); }
}
function owners(S) {
  landlord(S);
  for (const id in S.firms) {
    const f = S.firms[id]; if (!mine(f)) continue; const keep = (f.kind === 'shop' ? float(S, f) * 1.5 : wageBill(S, f) * 3) + (f.kind === 'land' ? 3000000 : 400000) * P(S), earned = mean(last(f, 3), madeBy); let x = Math.min((bal(S, id) - keep) * .5, earned * 1.5, f.eq - f.cap - (f.mem.paid || 0)); if (!(x > 0)) continue;
    const held = Object.keys(S.ex.hold).filter(w => S.ex.hold[w][id] > 0), all = held.reduce((a, w) => a + S.ex.hold[w][id], 0), rate = (S.council.tax.income || 0) * .5; let out = 0;      // same tax on dividends as in exchange.js
    if (!all) out = payout(S, f, 'w:funds', x, 'dividend'); else for (const w of held) { const c = payout(S, f, w, Math.floor(x * S.ex.hold[w][id] / all), 'dividend'); out += c; if (S.acc[w] !== undefined && !S.firms[w]) pay(S, w, 'town', Math.floor(c * rate), 'tax:dividend'); }
    f.mem.paid = (f.mem.paid || 0) + out;
  }
}

// Trouble. Ordinary firms close. Players are rescued, at a price: nobody sits out.
function sinking(S, f) {
  const M = f.mem, wb = wageBill(S, f), cash = bal(S, f.id), w = worth(S, f);
  if (f.kind === 'player') { if (cash < 5000 && w < -200000) M.sink++; else M.sink = 0; if (M.sink >= 2) rescue(S, f); return; }
  if (f.kind === 'rival') return; if (f.kind === 'shop') till(S, f);
  if (M.broke) return shut(S, f, 'could not repay the bank');
  if (f.kind !== 'shop' && f.kind !== 'anchor') { if (cash < wb * .5) raise(S, f, 'w:funds', wb * 2 + 200000, 'owners-top-up'); return; }
  const h = last(f, 8), losing = h.length >= 5 && mean(h, madeBy) < 0 && cash < wb * 1.6; if (cash < wb * .25 || losing && w < f.cap * .4 || f.kind === 'shop' && M.take < K.giveUp || f.kind === 'anchor' && h.length >= 8 && mean(h, madeBy) < 0 && staffOf(S, f.id).length < M.room * .35) M.sink++; else M.sink = Math.max(0, M.sink - 1); if (M.sink >= K.sinkMonths) shut(S, f);
}
function rescue(S, f) { for (const q of f.products) clearStock(S, f, S.products[q], S.products[q].stock, .35); for (const L of S.bank.loans.filter(l => l.who === f.id)) { repay(S, L, bal(S, f.id)); if (L.bal) forgive(S, f, L, L.bal); } f.mem.sink = 0; f.mem.rescued = (f.mem.rescued || 0) + 1; f.mem.rescuedAt = S.t; f.brand *= .6; f.jobs = 0; raise(S, f, 'w:funds', 400000, 'rescue'); say(S, 'firm', `${f.name} could not pay its debts. The bank took the stock and wrote off the rest. The founder starts again with $4,000.`, { firm: f.id }); }
// Close a firm for good: sell what is left, pay the bank, share out the rest, let everybody go. Leaves every account at zero.
export function shut(S, f, why = 'ran out of money') {
  for (const q of f.products.slice()) dropProduct(S, f, S.products[q]); if (f.plant) sellPlant(S, f, 'w:away', f.plant * .45, f.plant); if (f.inv || S.ex.hold[f.id]) { exchange.handover?.(S, f.id); if (f.inv) loseShares(S, f, f.inv); delete S.ex.hold[f.id]; }
  if (bank.settleFailure) bank.settleFailure(S, f); for (const L of S.bank.loans.filter(l => l.who === f.id)) { repay(S, L, bal(S, f.id)); if (L.bal) forgive(S, f, L, L.bal); }
  const rest = bal(S, f.id), held = Object.keys(S.ex.hold).filter(h => S.ex.hold[h][f.id] > 0); const tot = held.reduce((a, h) => a + S.ex.hold[h][f.id], 0); for (const h of held) if (S.acc[h] !== undefined || h[1] === ':') payout(S, f, h, Math.floor(rest * S.ex.hold[h][f.id] / tot), 'wind-up');      // the exchange closes the share register itself
  if (bal(S, f.id)) payout(S, f, 'w:away', bal(S, f.id), 'wind-up');
  { const h = f.mem.owner && hhOf(S, f.mem.owner); if (h?.mem) { delete h.mem.shop; delete h.mem.own; } }
  const st = staffOf(S, f.id).slice(); for (const s of st) { s.p.job = null; s.p.wage = 0; s.p.since = S.t; } touch(S);
  if (f.kind === 'anchor') mk(S).came = (mk(S).came || 0) - 1;      // its yard is free for somebody else
  f.alive = false; mk(S).graves.push({ id: f.id, name: f.name, kind: f.kind, born: f.born, died: S.t, staff: st.length, why }); if (mk(S).graves.length > 200) mk(S).graves.shift(); delete S.firms[f.id]; delete S.acc[f.id]; say(S, 'closed', `${f.name} has closed. ${st.length ? st.length + (st.length > 1 ? ' people have' : ' person has') + ' lost a job.' : ''}`, { firm: f.id });
}

// New shops where there is money to be made, and new employers when the town can offer a site and people.
const SHOP = ['and Sons', 'and Daughters', 'Stores', 'of Station Side', 'and Friends', 'Trading', 'and Co'], GOODS = { cloth: 'Mill', crops: 'Farms' };
// Works yards finished by the council. Counted once, whether it records them as buildings, as districts, or both.
export const siteCount = S => Math.max(S.council.built?.works || 0, S.map.districts.filter(d => d.zone === 'works').length);
function openings(S) {
  const m = mk(S), p = P(S);
  // Good money and empty shelves bring people in, thin times keep them away.
  let ms = 0, mp = 0, lost = 0, all = 1; for (const id in S.firms) { const f = S.firms[id]; if (f.kind !== 'shop') continue; for (const h of last(f, 6)) { ms += sale(h); mp += madeBy(h); } for (const q of f.products) { const h = S.products[q].hist.at(-1); if (h) { lost += h.lost * h.price; all += (h.lost + h.sold) * h.price; } } }
  const keenS = clamp(.5 + 6 * (ms ? mp / ms : .1) + 4 * lost / all, .4, 3), want = K.open * (1 + S.hh.length / 90) * keenS, most = 8 + S.hh.length / K.each + effect(S, 'shops');
  for (let i = Math.min(6, Math.floor(want) + (chance(S, want % 1, 'firms') ? 1 : 0)); i > 0; i--) {
    if (Object.values(S.firms).filter(f => f.kind === 'shop').length >= most) break;
    // A would-be shopkeeper looks at a few ideas, one to three lines of goods each, and counts takings against wages. Some are too hopeful.
    let best = null; for (let i = 0; i < 3; i++) { const left = CK.slice(), lines = [], n = 1 + Math.floor(rnd(S, 'firms') * 3); for (let k = 0; k < n; k++) { const c = weighted(S, left, x => (m.cat[x]?.spend || 1) * (1.2 - .7 * (m.cat[x]?.here || 0) / (m.cat[x]?.spend || 1)), 'firms'); if (!c) break; left.splice(left.indexOf(c), 1); const g = gap(S, null, [c], 4); if (g && g.gain > 0) lines.push(g); } const gross = lines.reduce((a, g) => a + g.gross, 0), hands = Math.max(0, Math.ceil(lines.reduce((a, g) => a + g.hours, 0) / HOURS - K.keeper - .25)), net = gross - (hands * 1.05 + K.draw) * (S.people?.market || WAGE * p) - (K.rent + 15000) * p - lines.reduce((a, g) => a + g.units * g.price, 0) * K.rentShare; if (lines.length && (!best || net > best.net)) best = { lines, net, gross, hands }; }
    const hope = range(S, K.hope[0], K.hope[1], 'firms'); if (best && best.gross * hope - (best.gross - best.net) > 30000 * p) {
      const sn = pick(S, SURNAMES, 'firms'), f = newFirm(S, { name: sn + ' ' + pick(S, SHOP, 'firms'), kind: 'shop', cats: best.lines.map(g => g.cat), jobs: best.hands, brand: .25, wage: Math.round(WAGE * p) }); f.shares = 10000; f.mem.slow = +clamp(norm(S, K.knack[0], K.knack[1], 'firms'), .8, 1.8).toFixed(3); ready(S, f); f.mem.hope = hope;   // some people turn out not to be shopkeepers
       f.mem.top = +range(S, 5.5, 8, 'firms').toFixed(1); raise(S, f, 'w:away', range(S, K.purse[0], K.purse[1], 'firms') * p * (1 + .5 * best.hands), 'start'); buyPlant(S, f, 'w:sootley', 800000 * p * (1 + best.hands));
      for (const o of best.lines) { const q = launch(S, f, { ...o, q: o.q + norm(S, 0, K.miss * 1.6, 'firms'), style: o.style.map(v => v + norm(S, 0, K.miss, 'firms')) }); if (q) { q.price = o.price; q.auto = 0; q.d = o.units * .55 * hope; q.known = .4; } }
      keeper(S, f); if (f.mem.owner) (S.ex.hold[f.mem.owner] ||= {})[f.id] = f.shares; say(S, 'open', `${f.name} has opened, selling ${best.lines.map(g => CATS[g.cat].name.toLowerCase()).join(' and ')}.`, { firm: f.id }); } }
  // Employers. Each built site can take one. They look at free hands, tax and how the town is thought of.
  const anchors = Object.values(S.firms).filter(f => f.kind === 'anchor'), room = siteCount(S) - (m.came || 0); for (let yard = Math.min(room, 6); yard > 0; yard--) { const staff = S.hh.reduce((a, h) => a + h.people.reduce((b, q) => b + (q.job ? 1 : 0), 0), 0), keen = clamp(K.keen * S.speed * (1 + .01 * ((S.council.approval ?? 60) - 50)) * (1 - 1.5 * ((S.council.tax.profit || 0) - .15)), .02, .6);
    if (chance(S, keen, 'firms')) { const goods = Object.keys(trade.GOODS || GOODS), good = weighted(S, goods, x => 1 / (1 + 2 * Object.values(S.firms).filter(f => f.good === x).length), 'firms'), jobs = Math.round(clamp(8 + staff * range(S, K.newJobs[0], K.newJobs[1], 'firms'), 8, 120)), sn = pick(S, SURNAMES, 'firms'), f = newFirm(S, { name: sn + ' ' + ((trade.GOODS?.[good]?.firm) || GOODS[good] || 'Works'), kind: 'anchor', good, jobs: Math.max(4, Math.round(jobs * .4)), wage: Math.round(WAGE * p * 1.03), x: 80, y: 30 }); f.shares = 10000; ready(S, f); f.mem.room = jobs; raise(S, f, 'w:away', jobs * 2900000 * p, 'start'); buyPlant(S, f, 'w:sootley', f.jobs * 2200000 * p, 'start'); m.came = (m.came || 0) + 1; say(S, 'open', `${f.name} is coming to town and wants ${jobs} people.`, { firm: f.id }); } }
  for (const f of anchors) if (siteCount(S) > (m.spread || 0) + (m.came || 0) && f.jobs >= f.mem.room - 1 && chance(S, .05 * S.speed, 'firms')) { f.mem.room = Math.round(f.mem.room * 1.5); m.spread = (m.spread || 0) + 1; }
}
