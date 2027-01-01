// Homes: rent, repairs, house prices, buying with a mortgage, moving, and building.
// Rents answer empty homes slowly: above about 6% empty they ease, below it they climb (the "natural vacancy" idea, Rosen and Smith).
// House prices chase what the rent is worth at today's mortgage rate (user cost, Poterba) with some momentum, so a run-up can overshoot.
// Building follows a stock-adjustment rule: keep enough empty homes for the next few months of arrivals. It lags, so booms can overbuild.
import { pay, bal, lend, repay, debt } from './money.js';
import { earn, spend, buyPlant, sellPlant, payout, raise, wear } from './books.js';
import { rnd, chance, gumbel, norm, int, range } from './rng.js';
import { newHome, touch, staffOf, canWork, say, clamp } from './state.js';
import { WAGE, HOURS } from './data.js';
import * as bank from './bank.js';

export const K = {
  base: 3400000, room: 2300000,      // value in cents = (base + room x rooms) x (.6 + .8 x quality), the same as newHome. Average about $97,000, a little over two years' income.
  yield: .114,                       // yearly rent over value to start with. Puts rent near 27% of take-home pay.
  natural: .06, rentPush: .11, rentSlack: .05, rentPull: .07, rentUp: .022, rentDown: -.012, share: .28,   // monthly: climb per point short of empty homes, slide per point too many (slower: landlords hold out), pull towards the usual share of take-home pay
  spread: .025, months: 300, deposit: .06, afford: .3, look: .11,
  upkeep: .0007, fade: .0008,        // monthly repairs and ageing, as a share of value
  build: .74, matShare: .42, rate: 1.35, span: 3, crew: 1.12,  // building cost over value; materials; builder's charge over wages; shortest months to build; dearer outside crews
  crewBase: 4000, crewHome: 130, local: .07,    // outside crew hours available a month: fixed, and per existing home; most of the town's workers the builder will plan for
  ltv: .7, maxStart: .09,            // land company's borrowing limit; starts a month as a share of homes
  evict: 4, move: .012, ownMove: .007, renter: .26, shut: 9,     // months behind before losing a home; chance of moving on a whim; owners selling up (about every 12 years); share who would always rather rent; months empty before a home is closed up
};
// Our own lookup of homes, because state.js rebuilds its one after every move and there can be fifty moves a month. Never saved.
const maps = new WeakMap();
export function homeOf(S, id) { let m = maps.get(S); if (!m || m.n > S.homes.length) maps.set(S, m = { n: 0, at: {} }); while (m.n < S.homes.length) { const k = S.homes[m.n++]; m.at[k.id] = k; } return m.at[id]; }
export const settle = (S, h, k) => { const o = h.home && homeOf(S, h.home); if (o) o.hh = null; h.home = k.id; k.hh = h.id; touch(S); };
const r2 = c => Math.round(c / 100) * 100;
const firm = (S, id) => { const f = S.firms[id]; return f && f.alive ? f : null; };
const shell = k => (K.base + K.room * k.rooms) * (.6 + .8 * k.q);
const mrate = S => Math.max(.002, (S.bank.rate || 0) + K.spread);
export const payment = (loan, rate, months) => { const i = rate / 12; return loan * i / (1 - Math.pow(1 + i, -months)); };
const costIx = S => .58 * (S.people?.market || WAGE) / WAGE + .42 * (S.world.price?.home || 1);
const marketFor = (S, k) => r2(k.val0 * K.yield / 12 * S.housing.rent * (1 - Math.min(.12, .02 * (k.void || 0))));
export const vacant = S => S.homes.filter(k => !k.hh && !k.shut);
// Typical asking rent for a middling home. People weighing up a move look at this.
export const marketRent = S => (K.base + K.room * 2.5) * (.6 + .8 * .575) * K.yield / 12 * (S.housing?.rent || 1);

export function init(S) {
  S.housing = { rent: 1, price: 1, mom: .02, dp: 0, vac: .1, flow: 0, sites: [], work: 0, block: null, started: 0, done: 0, sold: 0, sales: [], owners: 0 };
  const land = S.firms.land; let more = 0;
  for (const k of S.homes) { k.val0 = r2(shell(k)); more += k.val0 - k.value; k.value = k.cost = k.val0; k.rent = marketFor(S, k); k.void = 0; }
  // create.js values homes lower; top the land company up so that its books show the real homes.
  if (more > 0) { raise(S, land, 'w:away', Math.round(more * .55), 'start'); lend(S, 'land', more - Math.round(more * .55), { kind: 'firm', spread: .015, months: 300 }); buyPlant(S, land, 'w:away', more, 'start'); }
  // A bit over half the households already own, older ones outright.
  for (const h of S.hh) {
    const work = h.people.filter(canWork).length, age = Math.max(...h.people.map(p => p.age)), k = homeOf(S, h.home); if (!chance(S, clamp(.1 + .2 * work + (age > 40 ? .25 : 0) + (age > 62 ? .15 : 0), 0, .9), 'homes')) continue;
    const loan = age > 60 ? 0 : r2(k.value * clamp(range(S, .15, .9, 'homes') - (age - 30) * .008, .1, .85));
    pay(S, 'w:away', h.id, k.value - loan, 'start'); if (loan) lend(S, h.id, loan, { kind: 'mortgage', spread: K.spread, months: Math.round(clamp(120 + 220 * loan / k.value, 60, 300)), home: k.id });
    sellPlant(S, land, h.id, k.value, k.value); k.owner = h.id; h.tenure = 'own'; k.rent = 0;
  }
  const keep = 12000000 * Math.max(1, S.hh.length / 60), spare = Math.max(0, bal(S, 'land') - keep); let pot = Math.round(spare * .6); for (const L of S.bank.loans) if (L.who === 'land' && pot > 0) pot -= repay(S, L, pot);
  payout(S, land, 'w:away', bal(S, 'land') - keep, 'start'); S.bank.loans = S.bank.loans.filter(L => L.bal > 0);
  measure(S);
}
function measure(S) { let empty = 0, own = 0, let_ = 0, shut = 0; for (const k of S.homes) { if (k.shut) { shut++; continue; } if (!k.hh) empty++; if (k.owner === k.hh) own++; else let_++; } const X = S.housing; X.shut = shut; X.open = S.homes.length - shut; X.vac = X.open ? empty / X.open : 0; X.owners = S.hh.length ? own / S.hh.length : 0; X.letVac = let_ ? empty / let_ : 0; X.empty = empty; }

// The best empty home for a household, or null. People want enough rooms and a nice place, and mostly won't spend half their pay on rent.
export function findHome(S, h, inc = Math.max(h.incAvg, h.inc, 1)) {
  const need = Math.min(4, Math.ceil(h.people.length / 1.5)), most = inc * .45 + bal(S, h.id) * .012; let best = null, bu = -1e9;
  for (const k of S.homes) { if (k.hh || k.shut) continue; const rent = k.rent || marketFor(S, k); let u = 1.6 * k.q - .5 * Math.max(0, need - k.rooms) - .12 * Math.max(0, k.rooms - need) - 2.6 * rent / inc + gumbel(S, 'homes') * .25; if (rent > most) u -= 3; if (u > bu) { bu = u; best = k; } }
  return best && (best.rent || marketFor(S, best)) < inc * .8 + bal(S, h.id) * .03 ? best : null;
}
const bookOf = (S, k) => { const f = S.firms.land; let c = 0; for (const x of S.homes) if (x.owner === 'land') c += x.cost || 0; return c > 0 ? Math.round(Math.min(1, (f.plant - sitesPaid(S)) / c) * (k.cost || 0)) : 0; };
const sitesPaid = S => S.housing.sites.reduce((a, s) => a + (s.owner === 'land' ? s.paid : 0), 0);
// Money side of a home changing hands. buyer and seller: household, 'land', another firm, a player's wallet, or 'w:funds' (landlords elsewhere).
export function transfer(S, k, buyer, price) {
  const from = k.owner, f = S.firms[from], g = S.firms[buyer]; price = Math.round(price); let c;
  if (f) c = sellPlant(S, f, buyer, price, from === 'land' ? bookOf(S, k) : k.cost || 0); else if (g) c = buyPlant(S, g, from, price, 'house'); else c = pay(S, buyer, from, price, 'house');
  k.owner = buyer; k.cost = c; S.housing.sold++; S.housing.sales.push(price); return c;
}
const empties = S => 1 - clamp((S.housing.vac - .07) * 1.5, 0, .3);
// A household gives up its home. If it owned it, it is sold: to the land company when that makes sense, otherwise to landlords elsewhere.
function sell(S, k, h, cut = 1) { const price = r2(k.value * .97 * empties(S) * cut), land = firm(S, 'land'); const to = land && S.housing.vac < .08 && bal(S, 'land') > price * 1.5 && debt(S, 'land') < land.plant * K.ltv ? 'land' : 'w:funds'; transfer(S, k, to, price); k.rent = marketFor(S, k); for (const L of S.bank.loans) if (L.who === h.id && L.home === k.id && L.bal > 0) repay(S, L, L.bal); }
export function vacate(S, h) { const k = h.home && homeOf(S, h.home); if (k) { if (k.owner === h.id) sell(S, k, h); k.hh = null; k.void = 0; } for (const o of S.homes) if (o.owner === h.id) sell(S, o, h); h.home = null; h.tenure = 'rent'; touch(S); }
// For the bank: take back a home with a mortgage gone bad. It is sold at a discount, the loan is paid off as far as it goes,
// and the family stays on as tenants, so nobody is thrown out on the street by a spreadsheet.
export function repossess(S, h) { const k = h.home && homeOf(S, h.home); if (!k || k.owner !== h.id) return 0; const before = debt(S, h.id); sell(S, k, h, .86); h.tenure = 'rent'; h.mood = Math.max(0, h.mood - 15); say(S, 'homes', `The bank sold the ${h.name} family's home. They stay on as tenants.`, { hh: h.id }); return before - debt(S, h.id); }

export function month(S) {
  const X = S.housing, build = firm(S, 'build'), P = S.people || {}; X.sold = 0; X.sales = []; X.started = X.done = 0;
  let hours = build ? (Number.isFinite(build.mem.out) ? build.mem.out : staffOf(S, 'build').length * HOURS) : 0, jobHours = 0; const rate = WAGE / HOURS * K.rate * (P.market || WAGE) / WAGE, mat = S.world.price?.home || 1;
  // Work for the builder on existing homes. A third of a repair bill is materials.
  const repair = (who, c) => { if (!(c > 0)) return; if (!build) { const f = S.firms[who]; f ? spend(S, f, 'w:away', c, 'fees', 'repairs') : pay(S, who, 'w:away', c, 'repairs'); return; } const f = S.firms[who], g = f ? spend(S, f, 'build', c, 'fees', 'repairs') : earn(S, build, who, c, 'sales', 'repairs'); spend(S, build, 'w:sootley', g * .33, 'cogs', 'build:materials'); const h = g * .67 / rate; jobHours += h; hours -= h; };
  const bills = {}; let rentDue = 0, rentPay = 0;
  for (const h of S.hh) {
    const k = h.home && homeOf(S, h.home); if (!k) continue;
    if (k.owner !== h.id) {
      h.tenure = 'rent'; const f = S.firms[k.owner], got = f ? earn(S, f, h.id, k.rent, f.id === 'land' ? 'sales' : 'other', 'rent') : pay(S, h.id, k.owner, k.rent, k.owner.startsWith('w:') ? 'rent:away' : 'rent'); rentDue += k.rent; rentPay += got; h.paidHome = got;
      h.low = got < k.rent * .95 ? (h.low || 0) + 1 : Math.max(0, (h.low || 0) - 1);
      if (h.low >= K.evict && !h.star) { const inc = Math.max(1, h.incAvg), o = S.homes.filter(x => !x.hh && !x.shut && (x.rent || 0) < k.rent * .85).sort((a, b) => a.rent - b.rent)[0]; if (o) { settle(S, h, o); h.low = 1; } else if (k.rent > inc * .5) { k.hh = null; k.void = 0; h.home = null; touch(S); say(S, 'homes', `The ${h.name} household lost their home after months behind on rent.`, { hh: h.id }); } }
      // Rent reviews for sitting tenants come once a year and go part of the way.
      if (k.hh && (S.t + (+k.id.slice(1))) % 12 === 0) { const m = marketFor(S, k); k.rent = r2(clamp(k.rent + (m - k.rent) * .7, k.rent * .95, k.rent * 1.1)); }
    } else { h.tenure = 'own'; h.low = bal(S, h.id) < h.inc * .05 ? (h.low || 0) + 1 : Math.max(0, (h.low || 0) - 1); h.paidHome = 0; }
    bills[k.owner] = (bills[k.owner] || 0) + k.value * K.upkeep;
    if (k.owner === h.id && bal(S, h.id) > h.incAvg * 5 && k.q < .95 && chance(S, .012, 'homes')) { repair(h.id, Math.min(k.value * .06, bal(S, h.id) * .2)); k.q = +Math.min(.98, k.q + .05).toFixed(3); k.val0 = r2(k.val0 * 1.03); }
  }
  for (const k of S.homes) if (!k.hh) { k.void = (k.void || 0) + 1; bills[k.owner] = (bills[k.owner] || 0) + k.value * K.upkeep * (k.shut ? .3 : 1); }
  for (const who in bills) repair(who, bills[who] * mat);
  measure(S);
  // Rents
  let inc = 0, n = 0; for (const h of S.hh) { inc += h.incAvg; n++; } const burden = n ? marketRent(S) / Math.max(1, inc / n) : K.share;
  const g = clamp((X.vac < K.natural ? K.rentPush : K.rentSlack) * (K.natural - X.vac) + K.rentPull * (K.share - burden) + (S.world.infl ?? .02) / 12 * .5, K.rentDown, K.rentUp); X.rent = Math.max(.3, X.rent * (1 + g)); X.rentGrowth = g;
  // Prices. user cost = mortgage rate + upkeep + property tax - part of the growth people have got used to.
  const uc = Math.max(.03, mrate(S) + .02 + (S.council.tax.property || 0) - .2 * clamp(X.mom - .02, -.06, .1)), fair = X.rent * clamp(Math.pow(.093 / uc, .8), .55, 1.7);
  X.dp = clamp(.045 * Math.log(fair / X.price) + .38 * X.dp + norm(S, 0, .004, 'homes'), -.03, .035); X.price *= 1 + X.dp; X.mom = X.mom * .9 + X.dp * 12 * .1;
  for (const k of S.homes) { k.value = r2(k.val0 * X.price); if (!k.hh) k.rent = marketFor(S, k); }
  buying(S); moving(S);
  const land = firm(S, 'land'); if (land) wear(S, land, land.plant * K.fade);
  building(S, build, hours, rate, mat, jobHours); measure(S);
}

// Renters who have a deposit and could carry the payments compare owning with renting. Most buy the home they already live in.
function buying(S) {
  const X = S.housing, r = mrate(S), free = vacant(S);
  for (const h of S.hh) {
    if (h.tenure === 'own' || !h.home || h.low || fixed(h.id) < K.renter || S.t - h.came < 3 || !chance(S, K.look, 'homes')) continue; const cash = bal(S, h.id), steady = h.people.some(p => p.job && S.t - p.since >= 4); if (!steady && !h.people.some(p => p.stage === 'retired')) continue;
    const mine = homeOf(S, h.home), need = Math.min(4, Math.ceil(h.people.length / 1.5)); let k = mine; if (mine.rooms < need && free.length) k = free.filter(x => !x.hh && x.rooms >= need).sort((a, b) => a.value - b.value)[0] || mine;
    if (S.acc[k.owner] === undefined && !k.owner.startsWith('w:')) continue;
    const price = r2(k.value * (k.hh ? 1 : empties(S))), spare = cash - h.incAvg * .8; if (spare < price * K.deposit) continue; let loan = r2(Math.max(0, price - Math.max(price * K.deposit, spare * .85))); const pm = loan ? payment(loan, r, K.months) : 0; if (pm > h.incAvg * K.afford) continue;
    if (loan && bank.quote) { const q = bank.quote(S, h.id, 'mortgage', { price, income: h.incAvg }); if (q && Number.isFinite(q.max) && q.max < loan) continue; }
    const rent = k.rent || marketFor(S, k), own = k.value * ((r * loan + .02 * price) / price + K.upkeep * 12 + (S.council.tax.property || 0) - .5 * clamp(X.mom, -.05, .08)) / 12; if (rnd(S, 'homes') > 1 / (1 + Math.exp(-5 * (rent - own) / rent - .4))) continue;
    if (loan) lend(S, h.id, loan, { kind: 'mortgage', spread: K.spread, months: K.months, home: k.id }); transfer(S, k, h.id, price); if (k !== mine) settle(S, h, k); h.tenure = 'own'; k.rent = 0; k.void = 0;
    if (S.hh.length < 250) say(S, 'homes', `The ${h.name} household bought ${k === mine ? 'the home they were renting' : 'a bigger place'} for $${Math.round(price / 100).toLocaleString('en-US')}.`, { hh: h.id });
  }
}
const fixed = id => { let x = Math.imul((+id.slice(1) | 0) + 977, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 13, 0x297a2d39); return ((x ^ x >>> 15) >>> 0) / 4294967296; };   // a steady number 0..1 for each household
// Owners sell up now and then and start again from a rented place. Renters change homes when theirs is too small, too dear, or something nicer is free.
function moving(S) { for (const h of S.hh) { if (!h.home) continue; if (h.tenure === 'own') { if (!h.star && chance(S, K.ownMove, 'homes')) { const b = findHome(S, h); if (b) { vacate(S, h); settle(S, h, b); b.void = 0; } } continue; } const k = homeOf(S, h.home), tight = h.people.length > k.rooms * 2, dear = k.rent > h.incAvg * .42; if (!chance(S, tight || dear ? .12 : K.move, 'homes')) continue; const b = findHome(S, h); if (b && (dear ? b.rent < k.rent * .88 : tight ? b.rooms > k.rooms : b.q > k.q + .08 && b.rent < h.incAvg * .36)) { settle(S, h, b); b.void = 0; } } }

// Land with street and pipes laid, where homes are allowed: {d, free}
export function lots(S) { const used = {}; for (const k of S.homes) used[k.d] = (used[k.d] || 0) + 1; for (const s of S.housing.sites) used[s.d] = (used[s.d] || 0) + 1; return S.map.districts.filter(d => d.zone === 'homes' || d.zone === 'mixed').map(d => ({ d, free: Math.max(0, (+d.lots || 0) - (used[d.id] || 0)) })); }
export const homeCost = (S, rooms = 2.5, q = .6) => r2((K.base + K.room * rooms) * (.6 + .8 * q) * K.build * costIx(S));

function building(S, build, hours, rate, mat, jobHours) {
  const X = S.housing, P = S.people || {}, land = firm(S, 'land'), speed = S.speed || 1, N = S.homes.length;
  // How many empty homes will be wanted? Enough for turnover, plus the next few months of arrivals at the recent pace.
  const net = (P.came || 0) - (P.went || 0) + (P.turned || 0) * .8; X.flow = X.flow * .7 + Math.max(0, net) * .3;
  const short = N * K.natural * .9 + X.flow * 4.5 - X.empty - X.sites.length, room = lots(S), free = room.reduce((a, x) => a + x.free, 0); X.lots = free;
  // Homes nobody has wanted for a long time are closed up, and opened again before anything new is built. This is why rents in a quiet town find a floor.
  let need = Math.max(0, Math.round(short)); if (X.empty > X.open * .085) { const k = S.homes.filter(k => !k.hh && !k.shut && k.void >= K.shut).sort((a, b) => a.q - b.q)[0]; if (k) k.shut = S.t; }
  if (need) for (const k of S.homes) if (need && k.shut) { delete k.shut; k.void = 0; k.rent = marketFor(S, k); need--; }
  // Is it worth it? Rent against the cost of building and borrowing.
  const cost = homeCost(S), pays = (shell({ rooms: 2.5, q: .6 }) * K.yield * X.rent * (1 - Math.min(.3, X.vac)) - cost * .01) / cost, hurdle = S.bank.rate + .025;
  let starts = clamp(Math.round(need * .5), 0, Math.max(2, Math.ceil(N * K.maxStart * speed))); X.block = starts && pays < hurdle ? 'rent too low to pay for building' : starts && free < 1 ? 'no land set aside for homes' : null; if (X.block === 'rent too low to pay for building') starts = 0; starts = Math.min(starts, free);
  for (let i = 0; i < starts; i++) {
    const a = room.find(x => x.free > 0); if (!a) break; a.free--; const rooms = int(S, 1, 4, 'homes'), q = +range(S, .45, .85, 'homes').toFixed(2), v = r2(shell({ rooms, q })), c = r2(v * K.build * costIx(S));
    // The land company builds while it can borrow. Beyond that, landlords from elsewhere put up the money, and their rent leaves town.
    let owner = 'w:funds'; if (land) { const open = X.sites.reduce((t, s) => t + (s.owner === 'land' ? Math.max(0, s.cost - s.paid) : 0), 0), have = Math.max(0, bal(S, 'land') - 4000000) - open, gap = c - have; if (gap <= 0) owner = 'land'; else if (debt(S, 'land') + gap < (land.plant + open + c) * K.ltv) { const b = bal(S, 'land'); if (bank.borrow) bank.borrow(S, land, Math.round(gap * 1.05)); else lend(S, 'land', Math.round(gap * 1.05), { kind: 'firm', spread: .015, months: 240 }); if (bal(S, 'land') - b >= gap * .95) owner = 'land'; } }
    X.sites.push({ d: a.d.id, x: +clamp(a.d.x + norm(S, 0, 9, 'homes'), 3, 97).toFixed(1), y: +clamp(a.d.y + norm(S, 0, 8, 'homes'), 3, 97).toFixed(1), rooms, q, v, cost: c, paid: 0, owner, t: S.t }); X.started++;
  }
  // Put the month's hours into the sites. The town's own builder first, then outside crews, who cost a little more and take their pay home.
  let crew = speed * (K.crewBase + K.crewHome * N) + Math.max(0, -hours); hours = Math.max(0, hours); let want = 0;
  for (const s of X.sites) {
    const labour = 1 - K.matShare, step = Math.min(s.cost - s.paid, s.cost / K.span + 1), need = step * labour / rate, own = Math.min(need, hours), out = Math.min(need - own, crew), part = need > 0 ? (own + out) / need : 1, c = Math.round(step * part); want += need; if (c <= 0) continue;
    const dear = Math.round(out * rate * (K.crew - 1)), f = S.firms[s.owner]; let got;
    if (build) { got = f ? buyPlant(S, f, 'build', c, 'build') : earn(S, build, s.owner, c, 'sales', 'build'); const k = got / c; spend(S, build, 'w:sootley', got * K.matShare * mat, 'cogs', 'build:materials'); spend(S, build, 'w:away', out * k * rate * .93 + dear * k, 'fees', 'build:crews'); hours -= own * k; crew -= out * k; }
    else { got = f ? buyPlant(S, f, 'w:away', c, 'build') : pay(S, s.owner, 'w:away', c, 'build') || c; crew -= out; }
    s.paid += got; if (!got) s.stuck = (s.stuck || 0) + 1;
    if (s.paid >= s.cost) { const k = newHome(S, { owner: s.owner, d: s.d, x: s.x, y: s.y, rooms: s.rooms, q: s.q, value: r2(s.v * X.price), rent: 1 }); k.val0 = s.v; k.cost = s.owner === 'land' ? s.paid : 0; k.void = 0; k.rent = marketFor(S, k); s.done = true; X.done++; }
    else if (s.stuck > 4 && f) { const due = s.cost - s.paid; if (bank.borrow) bank.borrow(S, f, due); else lend(S, f.id, due, { kind: 'firm', spread: .02, months: 240 }); s.stuck = 0; }
  }
  X.sites = X.sites.filter(s => !s.done); if (X.done && S.hh.length < 250) say(S, 'homes', X.done === 1 ? 'A new home was finished.' : `${X.done} new homes were finished.`, { n: X.done });
  // For the builder's own planning: hours of work in hand. Steadier than this month's sites alone, so crews taper instead of vanishing.
  // It does not staff up for the whole of a boom: past about 7% of the town's workers the rest is left to outside crews, who leave when it ends.
  const now = jobHours + Math.min(want, (P.labour || 80) * K.local * HOURS); X.work = Math.round(X.work ? X.work * .65 + now * .35 : now); X.sitesWant = Math.round(want); if (build) build.mem.want = X.work;
}
