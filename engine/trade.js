// Trade with the three neighbouring towns.
//
// The models, in plain words (numbers from docs/REAL.md, rows 38 to 41):
//  - How much a neighbour could buy, and how much we buy from each: gravity. Size x income, falling about 1% for each 1% of distance.
//  - Which place goods come from: Armington. Goods from different towns are alike but not the same, so a price gap moves business
//    gradually: 2 to 5% for a 1% gap in the end, but only about 1% after a year, because suppliers and habits change slowly.
//  - Who is good at what: comparative advantage. A 'good' category is cheaper and better made there.
//  - Tariffs: importers here pay about 90% of one at once, shop prices follow slowly, and the other town answers after a delay, in
//    proportion, aiming hardest at whatever we sell it most of.
//
// Private state: S.trade (ours), S.world.neigh (one record per town), f.mem.trade on the big employers (mill, farm ...).
// The price of an import already includes our tariff AND our sales tax, and buyImport pays both to the town. Don't tax it again.
//
// For the council:    deal(S, {town, kind, ...} or {end: id})  tariffOn(S, town, cat)      (deal calls sign or breakDeal)
// For the screen:     quoteExport(S, productOrId, town, price)  mood(S, town)  landed(S, cat, town)  forecastDeal(S, deal)  forecastTariff(S, town, rate)
import { pay, bal } from './money.js';
import { stockIn, addValue, earn, spend, stockOut } from './books.js';
import { NEIGH, CATS, CK, WAGE, matQ, HOURS } from './data.js';
import { norm } from './rng.js';
import { say, clamp } from './state.js';
import * as world from './world.js';
import * as council from './council.js';

export const K = {
  dear: .6,             // the town's own brake. Outside buyers pay this % less for our bulk goods for each 1% our wages run ahead of the
                        // neighbours' prices, and more when we are cheap. Booms price themselves out, slumps win orders back
  bulk: 1,              // THE number to tune for the town's payments: scales what the world pays for cloth and crops
  sigma: 5,             // Armington, for materials: quantity from a town falls 5% for each 1% it is dearer than the others, in the long run.
                        // A town with half our business then loses about 2.5%, because it is half of what it is compared with
  slow: .04,            // share of the way suppliers and foreign shoppers move towards a new price each month
  band: .12,            // habit only covers price changes up to this size. Anything bigger is noticed at once
  shelf: .06,           // how fast shop prices of imports follow their cost
  alpha: 3,             // price sensitivity of spending by neighbours' shoppers in the long run (units fall one point faster)
  qual: .34, styleB: .9, repB: 1.3, buzzB: .5,
  par: .015,            // share of a neighbour's market one product gets at equal price and quality, once it is in the shops
  cap: .06,             // the most of a market one company can hold in one category
  reach: .13,           // how fast new goods get onto shelves there, per month
  shop: .15,            // margin taken by the neighbour's shopkeepers
  enter: 45000, agent: 12000,     // one-off cost of opening up a town, and the monthly agent there
  income: 350000,       // monthly income of a typical household next door
  dist: .9,             // gravity: fall with distance, on top of what freight does
  absorb: .1,           // share of a tariff the foreign seller swallows
  freight: 1,           // scales all transport
  railCut: .5,          // part of freight that our own railway earns
  localUp: 1.1,         // local materials cost this much more than normal
  patience: .15,        // import shops change supplier once the monthly gaps add up to this (2% for 7 months, or 15% for one)
  contract: 9,          // and never sooner than this many months after the last change
  maxTariff: 1, retal: { oldquay: [3, .7], sootley: [2, 1.1], marrowfield: [4, .6] },   // months before they answer, and how hard
  baseTariff: { oldquay: .05, sootley: .08, marrowfield: .04 },
  year: 1.3,            // first-year elasticity, used by the forecasts
  sidingCost: 4500000, sidingCut: .35,
};
const T = Object.keys(NEIGH);
// Freight as a share of the base price for every 10 km: heavy or perishable things travel badly.
const HEAVY = { food: .022, cafe: .03, clothes: .006, home: .016, care: .008, play: .01, gadget: .004, books: .007, treats: .016 };
// Goods sold in bulk to the wider world by the big employers. net = cents for one effective work hour (skill and machines counted) after raw
// materials; raw = those materials; home = hours a month the market takes without noticing; swing = how jumpy the price is.
// Each has its own price cycle, so a town with several trades has steadier luck than a one-mill town.
export const GOODS = {
  cloth: { firm: 'Mill', net: 1400, raw: 600, home: 9000, swing: .035 }, crops: { firm: 'Farms', net: 1360, raw: 240, home: 7000, swing: .045, season: .06 },
  timber: { firm: 'Sawmill', net: 1370, raw: 330, home: 8000, swing: .04 }, glass: { firm: 'Glassworks', net: 1430, raw: 420, home: 8000, swing: .03 },
  paper: { firm: 'Paper Mill', net: 1380, raw: 480, home: 8000, swing: .035 }, tins: { firm: 'Cannery', net: 1360, raw: 700, home: 9000, swing: .025 }, tools: { firm: 'Foundry', net: 1440, raw: 560, home: 9000, swing: .045 },
};
// Which local employers can supply the materials for each kind of thing, best first.
const LOCAL = { food: ['crops', 'tins'], cafe: ['crops'], treats: ['crops'], care: ['crops', 'glass'], clothes: ['cloth'], home: ['timber', 'glass', 'cloth'], play: ['timber', 'cloth'], books: ['paper', 'cloth'], gadget: ['tools', 'glass', 'cloth'] };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const shock = (S, kind, o) => { const x = world.shock ? world.shock(S, kind, o) : 1; return x > 0 && Number.isFinite(x) ? x : 1; };
const num = (x, a, b, d = 0) => { x = typeof x === 'number' || typeof x === 'string' ? +x : NaN; return Number.isFinite(x) ? clamp(x, a, b) : d; };
const edge = (t, c) => NEIGH[t].good.includes(c) ? 1 : NEIGH[t].bad.includes(c) ? -1 : 0;
const isTown = t => typeof t === 'string' && has(NEIGH, t);
const sum = o => { let s = 0; for (const k in o || {}) s += o[k]; return s; };
const avg = (a, d = .5) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : d;
const top = o => { let b = null, v = 0; for (const k in o || {}) if (o[k] > v) { v = o[k]; b = k; } return b; };
const pc = x => `${+(x * 100).toFixed(1)}%`;
const blank = () => ({ imp: {}, shop: {}, exp: {}, units: {}, tariff: 0 });

export function init(S) {
  const tr = S.trade = { deals: [], broken: [], use: {}, flow: {}, hist: [], mix: {}, tar: {}, fr: {}, normal: {}, lead: {}, shelf: {}, bulk: Object.fromEntries(Object.keys(GOODS).map(g => [g, 0])), localP: K.localUp, level: 1, dear: 1, par: 0, n: 1 };
  for (const t of T) { S.world.neigh[t] = { id: t, cyc: 0, level: 1, warmth: 56, like: NEIGH[t].like.slice(), rep: {}, reach: {}, feel: {}, in: {}, tariff: K.baseTariff[t], hit: null, answer: null, ours: 0, exp: {}, why: [] }; tr.use[t] = {}; tr.flow[t] = blank(); for (const c of CK) tr.use[t][c] = 0; }
  for (const c of CK) { const x = costs(S, c, true); tr.mix[c] = x.goal; tr.normal[c] = T.reduce((s, t) => s + x.goal[t] * x.cost[t], 0); tr.lead[c] = 0; S.products['imp:' + c] = { id: 'imp:' + c, firm: 'w:' + T[0], cat: c, kind: CATS[c].kinds[0], name: CATS[c].name, q: 5, style: [0, 0, 0], local: 0, price: CATS[c].base, stock: 1e9, val: 0, make: 0, export: {}, ads: 0, known: .9, rep: .5, buzz: 0, born: 0, sold: 0, lost: 0, sent: {}, hist: [], tariff: 0, freight: 0, tax: 0, from: null }; }
  refresh(S, true);
}

// ---------- deals and tariffs ----------
const live = (S, t, kind, cat) => S.trade.deals.find(d => d.town === t && d.kind === kind && (!cat || d.cat === cat));
// Our tariff on goods from a town. Set per town, for 'all', and optionally per category; a trade deal caps it.
export function tariffOn(S, t, cat) {
  const a = S.council.tariff || {}; let r = num(a[t] ?? a.all, 0, K.maxTariff); if (cat && a[cat] !== undefined) r = Math.max(r, num(a[cat], 0, K.maxTariff));
  const d = live(S, t, 'open'); return d ? Math.min(r, d.ours) : r;
}
// Their tariff on ours.
export const theirTariff = (S, t, cat) => { const n = S.world.neigh[t], d = live(S, t, 'open'), r = n.tariff * (cat && n.hit === cat ? 1.5 : 1); return d ? Math.min(r, d.theirs) : r; };
const freightOf = (S, t, c) => CATS[c].base * HEAVY[c] * NEIGH[t].km / 10 * K.freight * S.world.neigh[t].level * shock(S, 'travel', { town: t }) * (council.effect ? council.effect(S, 'freight*') : 1) * (live(S, t, 'siding') ? 1 - K.sidingCut : 1);
// What they can spare for us. Near that limit, goods get dearer. A town can spare about a quarter of what it is good at.
const spare = (t, c) => NEIGH[t].size * K.income * NEIGH[t].rich * CATS[c].share * [.06, .12, .28][edge(t, c) + 1];
const tight = (S, t, c) => 1 + .35 * Math.max(0, S.trade.use[t][c] / spare(t, c) - .7);

// What one unit from a town costs on our platform, in parts. Base prices are normal shop prices.
function landedParts(S, c, t, plain) {
  const n = S.world.neigh[t], e = edge(t, c), base = CATS[c].base;
  let goods = base * (1 - .09 * e) * (plain ? 1 : n.level * (1 + .03 * n.cyc) * tight(S, t, c) * shock(S, 'materials', { cat: c, town: t }) * (1 + (live(S, t, 'quota', c)?.premium || 0)));
  const freight = plain ? base * HEAVY[c] * NEIGH[t].km / 10 * K.freight : freightOf(S, t, c), rate = plain ? 0 : tariffOn(S, t, c);
  goods *= 1 - K.absorb * rate / (1 + rate); const tariff = (goods + freight) * rate, tax = plain ? 0 : (goods + freight + tariff) * num(S.council.tax.sales, 0, .9);
  return { goods, freight, tariff, tax, total: goods + freight + tariff + tax };
}
// Materials from each town, bought in bulk so lighter on freight: what they cost, and the share of the quantity each town would end up with at these prices.
function costs(S, c, plain) {
  let all = 0; const cost = {}, goal = {}, tar = {}, fr = {};
  for (const t of T) { const l = landedParts(S, c, t, plain), r = plain ? 0 : tariffOn(S, t, c), net = l.goods * .8 + l.freight * .5; cost[t] = net * (1 + r) / CATS[c].base; tar[t] = r / (1 + r); fr[t] = l.freight * .5 / (net * (1 + r)); goal[t] = NEIGH[t].size * Math.pow(NEIGH[t].km, -K.dist) * Math.pow(cost[t], -K.sigma); all += goal[t]; }
  for (const t of T) goal[t] /= all; return { cost, goal, tar, fr };
}

// ---------- each month ----------
export function prices(S) {
  const tr = S.trade, infl = num(S.world.infl, -.05, .3, .02) / 12, cyc = num(S.world.cycle, -1, 1);
  for (const t of T) { const n = S.world.neigh[t]; n.cyc = clamp(n.cyc * .9 + .05 * cyc + norm(S, 0, .12, 'trade'), -1, 1); n.level *= 1 + infl + .0015 * n.cyc; for (const c of CK) tr.use[t][c] = tr.use[t][c] * .7 + .3 * (tr.flow[t].imp[c] || 0); }
  for (const g in GOODS) tr.bulk[g] = clamp(tr.bulk[g] * .93 + norm(S, .01 * cyc, GOODS[g].swing, 'trade'), -.3, .35);
  // A quota works like a voluntary limit: the price rises until sales fit, and the seller keeps the difference.
  // If our shops have gone to another town instead, there is nothing to hold back and the extra only fades slowly.
  for (const d of tr.deals) if (d.kind === 'quota') d.premium = S.products['imp:' + d.cat].from === d.town ? clamp(d.premium + .15 * ((tr.flow[d.town].shop[d.cat] || 0) / d.max - 1), 0, .6) : d.premium * .97;
  diplomacy(S);
  for (const t of T) tr.flow[t] = blank();
  for (const id in S.firms) { const f = S.firms[id]; if (f.good && has(GOODS, f.good)) (f.mem.trade ||= { used: 0, out: 0 }).used = 0; }
  refresh(S);
}
function refresh(S, first) {
  const tr = S.trade;
  for (const c of CK) {
    // Materials: cost moves at once, but who we buy from changes slowly.
    const x = costs(S, c), mix = tr.mix[c]; let P = 0, tar = 0, fr = 0; for (const t of T) { if (!first) mix[t] += (x.goal[t] - mix[t]) * K.slow; const v = mix[t] * x.cost[t]; P += v; tar += v * x.tar[t]; fr += v * x.fr[t]; }
    S.world.price[c] = +(P / tr.normal[c]).toFixed(5); tr.tar[c] = tar / P; tr.fr[c] = fr / P * K.railCut;
    // The one import on our shelves. The shops change supplier only after another town has been clearly cheaper for a while.
    const p = S.products['imp:' + c], v = {}, parts = {}; let best = null; for (const t of T) { parts[t] = landedParts(S, c, t); v[t] = parts[t].total / (1 + .05 * edge(t, c)); if (!best || v[t] < v[best]) best = t; }
    if (p.from) tr.lead[c] = best === p.from ? tr.lead[c] * .5 : tr.lead[c] + v[p.from] / v[best] - 1;
    if (!p.from || tr.lead[c] > K.patience && S.t - p.since >= K.contract) { if (!first) say(S, 'trade', `${CATS[c].name} in the import shops now come from ${NEIGH[best].name}.`, { cat: c, town: best }); tr.lead[c] = 0; p.since = S.t; p.from = best; p.firm = 'w:' + best; p.q = 5 + .8 * edge(best, c); p.style = NEIGH[best].like.map(s => +(s * .6).toFixed(2)); }
    // The shelf price creeps towards cost. Until it gets there the importer earns less (or more), which is how real shops take a tariff.
    const l = parts[p.from], sales = num(S.council.tax.sales, 0, .9), low = (l.goods * .6 + l.freight + l.tariff) * (1 + sales), was = tr.shelf[c]; tr.shelf[c] = first ? l.total : Math.max(low, was + (l.total - was) * K.shelf);
    p.freight = Math.round(l.freight); p.tariff = Math.round(l.tariff); p.price = Math.max(3, Math.round(tr.shelf[c])); p.tax = Math.round(p.price * sales / (1 + sales));
  }
  tr.level = avg(T.map(t => S.world.neigh[t].level), 1);
  // How dear we are: the wage offered by the average job here against prices next door, smoothed because orders are placed months ahead.
  let w = 0, n = 0; for (const id in S.firms) { const f = S.firms[id]; if (f.alive && f.kind !== 'player' && f.jobs > 0 && f.wage > 0) { w += f.wage * f.jobs; n += f.jobs; } }
  const dear = n ? w / n / WAGE / tr.level : 1; if (first || !(tr.par > 0)) tr.par = dear; tr.dear = first ? 1 : +(tr.dear + (dear / tr.par - tr.dear) * .12).toFixed(5); const farm = S.firms.farm;
  tr.localP = K.localUp * (.5 * tr.level + .5 * num(farm ? farm.wage / WAGE : 1, .4, 6, 1)) * shock(S, 'materials', { town: 'home' });
}

// How each neighbour feels about us, and how it answers tariffs.
function diplomacy(S) {
  const tr = S.trade;
  for (const t of T) {
    const n = S.world.neigh[t], [wait, hard] = K.retal[t], N = NEIGH[t].name, a = S.council.tariff || {}, base = K.baseTariff[t], op = live(S, t, 'open');
    if (op && a[t] !== undefined && num(a[t], 0, K.maxTariff) > op.ours + .0005) { say(S, 'trade', `Our new tariff on ${N} breaks the trade deal.`, { town: t }); breach(S, op); }
    // Their answer: their usual tariff plus a share of anything we charge above 3%. It comes late, and comes off slowly.
    const ours = tariffOn(S, t), goal = clamp(base + hard * Math.max(0, ours - .03) + (n.warmth < 25 ? .05 : 0), 0, .6), up = goal > n.tariff;
    if (Math.abs(goal - n.tariff) > .004) {
      if (!n.answer || n.answer.up !== up) { n.answer = { at: S.t + (up ? wait : wait + 2), up, goal }; if (goal > n.tariff + .01) say(S, 'trade', ours > n.ours + .005 ? `${N} has noticed our tariff. Expect an answer in about ${wait} months.` : `${N} is cross enough to raise its tariff again, in about ${wait} months.`, { town: t }); } else n.answer.goal = goal;
      if (S.t >= n.answer.at) {
        n.tariff = +(up ? goal : Math.max(goal, n.tariff - .04)).toFixed(4);
        if (up) { n.hit = top(n.exp); say(S, 'trade', `${N} now charges ${pc(n.tariff)} on our goods${n.hit ? `, and half as much again on ${CATS[n.hit].name.toLowerCase()}` : ''}.`, { town: t }); }
        else if (n.tariff <= base + .004) { n.hit = null; say(S, 'trade', `${N} has taken its extra tariff off.`, { town: t }); }
        if (Math.abs(goal - n.tariff) <= .004) n.answer = null;
      }
    } else n.answer = null;
    // Warmth heads towards what we have done lately.
    const broken = tr.broken.filter(b => b.town === t).reduce((s, b) => s + Math.pow(.94, S.t - b.t), 0), fl = tr.flow[t], e = {};
    for (const c of CK) { const v = (n.exp[c] || 0) * .8 + .2 * (fl.exp[c] || 0); if (v > 1) e[c] = Math.round(v); } n.exp = e;
    const why = [['tariff', -150 * Math.max(0, ours - .02)], ['deal', tr.deals.filter(d => d.town === t).length * 11], ['broken', -38 * broken], ['trade', clamp((sum(fl.imp) + sum(fl.exp)) / (NEIGH[t].size * 900) * 8, 0, 14)], ['cycle', 7 * n.cyc], ['theirs', -40 * Math.max(0, n.tariff - base)], ['quality', clamp((avg(Object.values(n.rep)) - .5) * 30, -12, 12)]];
    n.warmth = +(n.warmth + (clamp(52 + why.reduce((s, w) => s + w[1], 0), 0, 100) - n.warmth) * .16).toFixed(2); n.why = why.map(w => [w[0], +w[1].toFixed(1)]); n.ours = ours;
  }
  for (const d of tr.deals.slice()) {
    if (d.kind === 'supply' && S.t > d.from + 1) {
      const sent = tr.flow[d.town].units[d.cat] || 0, N = NEIGH[d.town].name; d.sent = sent; d.short = S.t > d.from + 3 && sent < d.units * .6 ? (d.short || 0) + 1 : 0;      // three months to get going
      if (d.short === 1) say(S, 'trade', `${N} got ${sent} of the ${d.units} it was promised. One more month like that breaks the deal.`, { town: d.town });
      if (d.short >= 2) { say(S, 'trade', `We did not deliver, so ${N} has ended the supply deal.`, { town: d.town }); breach(S, d); continue; }
    }
    if (S.t >= d.until) { tr.deals = tr.deals.filter(x => x !== d); say(S, 'trade', `The ${KINDS[d.kind]} with ${NEIGH[d.town].name} has run its course.`, { town: d.town }); }
  }
  tr.broken = tr.broken.filter(b => S.t - b.t < 48);
}

// ---------- materials ----------
const localCents = (S, c, q, local) => CATS[c].mat * matQ(q) * local * S.trade.localP;
const impCents = (S, c, q, local) => CATS[c].mat * matQ(q) * (1 - local) * S.world.price[c];
// What a local supplier can still provide this month, in cents: most of its usual output. The rest is promised elsewhere.
const localLeft = (S, s) => Math.max(0, (s.mem.trade.out || s.jobs * HOURS * bulkPrice(S, s.good)) * .8 - s.mem.trade.used);
function supplier(S, c, not) { for (const g of LOCAL[c]) { let best = null, room = 0; for (const id in S.firms) { const s = S.firms[id]; if (s.good === g && s.alive && s !== not && s.mem.trade) { const x = localLeft(S, s); if (x > room) { room = x; best = s; } } } if (best) return best; } return null; }
export const materialCost = (S, cat, q, local = 0) => { if (!has(CATS, cat)) return 0; q = num(q, 1, 10, 5); local = num(local, 0, 1); return localCents(S, cat, q, local) + impCents(S, cat, q, local); };
// Buys materials for as many whole units as the firm can pay for, and returns that number. Firm-to-firm payments are booked once, from here.
export function buyMaterials(S, f, p, units) {
  units = Math.floor(num(units, 0, 1e7)); if (units < 1 || !has(CATS, p.cat)) return 0;
  let l = localCents(S, p.cat, p.q, p.local), m = impCents(S, p.cat, p.q, p.local); const s = l > 0 ? supplier(S, p.cat, f) : null, room = s ? localLeft(S, s) : 0;
  if (l * units > room) { const k = room / (l * units); m += CATS[p.cat].mat * matQ(p.q) * p.local * (1 - k) * S.world.price[p.cat]; l *= k; }      // not enough local supply: the rest is imported
  units = Math.min(units, Math.floor(bal(S, f.id) / (l + m + 1e-9))); if (units < 1) return 0;
  const total = Math.min(bal(S, f.id), Math.max(1, Math.round((l + m) * units))), loc = Math.min(total, Math.round(l * units)), imp = total - loc, tar = Math.round(imp * S.trade.tar[p.cat]), rail = S.firms.rail, fr = rail && rail.alive && rail !== f ? Math.round(imp * S.trade.fr[p.cat]) : 0, mix = S.trade.mix[p.cat];
  const bill = [[s && s.id, loc, 'materials:local']], goods = imp - tar - fr; let left = goods;
  T.forEach((t, i) => { const c = i === T.length - 1 ? left : Math.min(left, Math.round(goods * mix[t])); left -= c; bill.push(['w:' + t, c, 'materials', t]); });
  bill.push(['rail', fr, 'freight'], ['town', tar, 'tax:tariff']);
  // stockIn says how many units the first part could pay for; the other parts of the bill follow that number.
  let got = 0;
  for (const [to, c, tag, t] of bill) {
    if (c <= 0) continue; let paid;
    if (!got) { const was = p.stock; paid = stockIn(S, f, p, to, units, c, tag); got = p.stock - was; if (!(got > 0)) return 0; } else paid = addValue(S, f, p, to, Math.round(c * got / units), tag);
    if (tag === 'materials:local') s.mem.trade.used += paid; if (t) S.trade.flow[t].imp[p.cat] = (S.trade.flow[t].imp[p.cat] || 0) + paid; if (tag === 'tax:tariff') for (const q of T) S.trade.flow[q].tariff += Math.round(paid * mix[q]);
  }
  return got;
}

// ---------- imports on our shelves ----------
export function buyImport(S, h, p, units) {
  units = Math.min(Math.floor(num(units, 0, 1e6)), Math.floor(bal(S, h.id) / p.price)); if (units < 1) return 0;
  const fl = S.trade.flow[p.from], rail = S.firms.rail, fr = rail && rail.alive ? Math.round(p.freight * K.railCut) * units : 0;
  let c = pay(S, h.id, p.firm, (p.price - p.tariff - p.tax) * units - fr, 'import:' + p.cat); fl.imp[p.cat] = (fl.imp[p.cat] || 0) + c; fl.shop[p.cat] = (fl.shop[p.cat] || 0) + c;
  if (fr) c += earn(S, rail, h.id, fr, 'sales', 'freight');
  if (p.tariff) { const x = pay(S, h.id, 'town', p.tariff * units, 'tax:tariff'); c += x; fl.tariff += x; }
  if (p.tax) c += pay(S, h.id, 'town', p.tax * units, 'tax:sales');
  return c;
}

// ---------- exports ----------
const market = (S, t, c) => { const n = S.world.neigh[t], g = NEIGH[t]; return g.size * K.income * g.rich * CATS[c].share * CATS[c].imp * n.level * (1 + .15 * n.cyc) * Math.pow(25 / g.km, K.dist) * shock(S, 'export', { cat: c, town: t }); };
// What their shopper pays for a thing we sell to their shops at `price`.
function shelf(S, t, c, price) { const freight = freightOf(S, t, c), tariff = (price + freight) * theirTariff(S, t, c), margin = (price + freight + tariff) * K.shop; return { price, freight, tariff, margin, total: price + freight + tariff + margin }; }
const rival = (S, t, c) => CATS[c].base * S.world.neigh[t].level * (1 - .08 * edge(t, c));
// How much a town's shoppers want a product. rel = how dear it is next to rival goods (log). feel = the price they are used to.
// Out of habit, a change within K.band of feel is ignored at first and sinks in over the next couple of years.
function appeal(S, t, p, price, settled) {
  const n = S.world.neigh[t], sh = shelf(S, t, p.cat, price).total, riv = rival(S, t, p.cat), rel = Math.log(sh / riv), feel = settled ? rel : n.feel[p.id] ?? rel, seen = rel - clamp(rel - feel, -K.band, K.band); let d = 0; for (let i = 0; i < 3; i++) d += (p.style[i] - n.like[i]) ** 2;
  // hope = the quality people expect at that price. Falling short of it brings returns and a bad name.
  return { u: K.qual * (p.q - 5 - .7 * edge(t, p.cat)) - K.alpha * seen - K.styleB * d + K.repB * ((n.rep[p.firm] ?? .45) - .5) + K.buzzB * num(p.buzz, 0, 3) / 3, hope: 5 + 4.5 * rel, rel, each: riv * Math.exp(seen) };
}
const pull = (S, t, p, u, reach) => K.par * (live(S, t, 'supply', p.cat) ? 1.8 : 1) * Math.exp(Math.min(3, u)) * reach;
const capOf = (S, t, c) => K.cap * (live(S, t, 'supply', c) ? 2.5 : 1);
const capped = (raw, cap) => cap * (1 - Math.exp(-raw / cap));
const returnsAt = (q, hope) => clamp(.008 + .022 * Math.max(0, hope - q - .6), 0, .3);

// How many near-copies of this product the same company sends there, itself included.
const alike = (p, list) => { let n = 0; for (const { p: o } of list) if (o.firm === p.firm && o.cat === p.cat) { let d = 0; for (let i = 0; i < 3; i++) d += (o.style[i] - p.style[i]) ** 2; n += Math.exp(-2 * d - .08 * (o.q - p.q) ** 2); } return Math.max(1, n); };
export function exports(S) {
  const tr = S.trade, rail = S.firms.rail, all = [];
  for (const id in S.firms) { const f = S.firms[id]; if (f.alive) for (const q of f.products) { const p = S.products[q]; p.sent = {}; p.short = {}; all.push(p); } }
  for (const t of T) {
    const n = S.world.neigh[t], by = {}, agents = {}, fl = tr.flow[t];
    for (const p of all) { const price = Math.round(num(p.export && p.export[t], 0, CATS[p.cat].base * 50)); if (price >= 1) { (by[p.cat] ||= []).push({ p, price }); agents[p.firm] = false; } else if (n.reach[p.id]) { n.reach[p.id] = +(n.reach[p.id] * .7).toFixed(4); if (n.reach[p.id] < .01) { delete n.reach[p.id]; delete n.feel[p.id]; } } }
    // An agent in each town, and a one-off cost to open it up. No money, no agent, no sales.
    for (const id in agents) { const due = Math.round((n.in[id] === undefined ? K.enter + K.agent : K.agent) * n.level); if (bal(S, id) >= due) { spend(S, S.firms[id], 'w:' + t, due, 'fees', 'export-costs'); agents[id] = true; n.in[id] = S.t; } }
    for (const id in n.in) if (S.t - n.in[id] > 6) delete n.in[id];
    for (const c in by) {
      const M = market(S, t, c), list = by[c].filter(x => agents[x.p.firm]), tot = {}; let pulls = 0;
      for (const x of list) { const r = n.reach[x.p.id] || 0; x.a = appeal(S, t, x.p, x.price); x.reach = r + (1 - r) * K.reach; x.w = pull(S, t, x.p, x.a.u, x.reach) / alike(x.p, list) ** .9; pulls += x.w; tot[x.p.firm] = (tot[x.p.firm] || 0) + x.w; }
      for (const { p, price, a, reach, w } of list) {
        const f = S.firms[p.firm], share = capped(tot[f.id] / (1 + pulls), capOf(S, t, c)) * w / tot[f.id], want = Math.floor(M * share / a.each * Math.exp(norm(S, 0, .12, 'trade')) + .5), units = Math.min(want, Math.floor(p.stock));
        const feel = n.feel[p.id] ?? a.rel, gap = a.rel - feel; n.feel[p.id] = +(feel + (Math.abs(gap) > K.band ? gap - Math.sign(gap) * K.band : 0) + clamp(gap, -K.band, K.band) * K.slow).toFixed(5);
        if (units > 0) {
          const got = earn(S, f, 'w:' + t, units * price, 'export', 'export:' + c); stockOut(S, f, p, units); p.sent[t] = units; fl.exp[c] = (fl.exp[c] || 0) + got; fl.units[c] = (fl.units[c] || 0) + units;
          if (rail && rail.alive) earn(S, rail, 'w:' + t, Math.round(freightOf(S, t, c) * K.railCut) * units, 'sales', 'freight');
          const back = Math.round(units * returnsAt(p.q, a.hope)); if (back) spend(S, f, 'w:' + t, back * price, 'fees', 'export-returns');
          const r = n.rep[f.id] ?? .45; n.rep[f.id] = +clamp(r + (clamp(.52 + .07 * (p.q - a.hope), 0, 1) - r) * .12, .02, .98).toFixed(4);
        }
        // Shops there give the space to somebody else when we can't fill it.
        n.reach[p.id] = +clamp(reach * (want > 0 ? .55 + .45 * units / want : 1), 0, 1).toFixed(4); if (want > units) p.short[t] = want - units;
      }
    }
    for (const q in n.reach) if (!S.products[q]) { delete n.reach[q]; delete n.feel[q]; } for (const id in n.rep) if (!S.firms[id] || !S.firms[id].alive) delete n.rep[id];
  }
  bulk(S);
  const r = { t: S.t, tariff: 0 }; for (const t of T) { const fl = tr.flow[t]; r[t] = { imp: sum(fl.imp), exp: sum(fl.exp) }; r.tariff += fl.tariff; } tr.hist.push(r); if (tr.hist.length > 36) tr.hist.shift();
}
// Big employers sell in bulk at a world price nobody here controls, apart from a small dip when they flood it. f.mem.out is in effective work hours.
export const bulkPrice = (S, good) => { const g = has(GOODS, good) ? GOODS[good] : null; return g ? g.net * K.bulk * S.trade.level * (1 + S.trade.bulk[good]) * Math.pow(clamp(S.trade.dear || 1, .5, 2), -K.dear) * (1 + (g.season || 0) * Math.sin(S.t % 12 / 12 * 6.2832 - 1)) * shock(S, 'export', { cat: good }) : 0; };
function bulk(S) {
  const vol = {}; for (const id in S.firms) { const f = S.firms[id]; if (f.alive && f.good) vol[f.good] = (vol[f.good] || 0) + num(f.mem.out, 0, 1e7); }
  for (const id in S.firms) {
    const f = S.firms[id], g = f.good && has(GOODS, f.good) ? GOODS[f.good] : null; if (!f.alive || !g) continue; const m = f.mem.trade ||= { used: 0, out: 0 }, hours = num(f.mem.out, 0, 1e7); if (!hours) { m.out = 0; continue; }
    const P = bulkPrice(S, f.good) * Math.pow(Math.max(.25, vol[f.good] / g.home), -.02), raw = g.raw * S.trade.level, left = Math.max(0, hours - m.used / P); m.out = Math.round(hours * P); m.price = Math.round(P);
    if (left > 0) { earn(S, f, 'w:away', left * (P + raw), 'export', 'export:' + f.good); spend(S, f, 'w:away', left * raw, 'cogs', 'materials:raw'); }
  }
}

// ---------- deals ----------
// deal = { town, kind, months, ... }. kinds:
//   open    { ours, theirs }   tariff ceilings both ways
//   quota   { cat, max }       they hold back what they sell us of one thing to about max cents a month; it gets dearer and they keep the extra
//   supply  { cat, units }     we promise units a month between us, and they give us the best shelves
//   siding  { }                a shared rail siding: each town pays half, and freight falls by about a third
const KINDS = { open: 'trade deal', quota: 'quota', supply: 'supply deal', siding: 'shared siding' };
const yearly = (S, t) => avg(S.trade.hist.slice(-12).map(r => r[t].imp + r[t].exp), 0) * 12;
function clean(S, o) {
  if (!o || !isTown(o.town) || typeof o.kind !== 'string' || !has(KINDS, o.kind)) return null; const d = { town: o.town, kind: o.kind, months: Math.round(num(o.months, 6, 60, 24)) };
  if (o.kind === 'open') { d.ours = num(o.ours, 0, .5); d.theirs = num(o.theirs, 0, .5); }
  if (o.kind === 'quota' || o.kind === 'supply') { if (typeof o.cat !== 'string' || !has(CATS, o.cat)) return null; d.cat = o.cat; }
  if (o.kind === 'quota') d.max = Math.round(num(o.max, 10000, 1e10, 200000)); if (o.kind === 'supply') d.units = Math.round(num(o.units, 1, 1e6, 50));
  if (o.kind === 'siding') { d.months = 60; d.cost = Math.round(K.sidingCost * NEIGH[o.town].km / 25 / 2); }
  d.bond = Math.round(150000 + .04 * yearly(S, o.town));      // what whoever breaks it pays
  return d;
}
// What a deal would probably do in its first year, before anyone signs. effects are cents a month, except cost (once) and prices (a fraction).
export function forecastDeal(S, o) {
  const d = clean(S, o); if (!d) return { ok: false, likely: 0, why: 'That is not something they could sign.' };
  const t = d.town, n = S.world.neigh[t], N = NEIGH[t].name, h = S.trade.hist.slice(-3), I = avg(h.map(r => r[t].imp), 0), X = avg(h.map(r => r[t].exp), 0), e = { prices: 0, tariffIncome: 0, exports: 0, cost: 0 }, lines = []; let gain = 0;
  if (live(S, t, d.kind, d.cat)) return { ok: false, likely: 0, why: `We already have a ${KINDS[d.kind]} with ${N}.` };
  if (d.kind === 'open') { const o0 = tariffOn(S, t), t0 = theirTariff(S, t), dO = Math.max(0, o0 - d.ours), dT = Math.max(0, t0 - d.theirs); gain = dO * I * 3 - dT * X * 1.2 - dT * 4e6 + Math.max(0, .1 - d.ours) * 3e6; e.prices = -dO / (1 + o0) * (1 - K.absorb); e.tariffIncome = Math.round(-dO * I); e.exports = Math.round(X * (Math.pow((1 + t0) / (1 + Math.min(t0, d.theirs)), K.year) - 1)); lines.push(dT > .002 ? `Our goods would be about ${pc(dT / (1 + t0))} cheaper there.` : 'It changes little for our goods.', dO > .002 ? `Their goods would cost us about ${pc(-e.prices)} less, and the town loses that tariff money.` : 'It stops us raising our tariff on them later.'); }
  if (d.kind === 'quota') { const now = S.trade.flow[t].shop[d.cat] || 0; gain = 5e4 - Math.max(0, now - d.max) * .6; e.prices = now > d.max ? .12 : 0; lines.push(`${CATS[d.cat].name} from ${N} would be held to about $${Math.round(d.max / 100)} a month. Local makers get room, and shoppers pay more.`); }
  if (d.kind === 'supply') { const g = edge(t, d.cat); gain = g < 0 ? 3e5 : g > 0 ? -5e5 : 8e4; e.exports = Math.round(d.units * CATS[d.cat].base * .8); lines.push(`Our companies must send ${d.units} a month between them. Two short months in a row breaks it.`); }
  if (d.kind === 'siding') { gain = 1e5 + (I + X) * .03; e.cost = d.cost; e.exports = Math.round(X * .04); lines.push(`The town pays $${Math.round(d.cost / 100)}. Moving goods to and from ${N} then costs about a third less.`); if (bal(S, 'town') < d.cost) return { ok: false, likely: 0, effects: e, lines, why: 'The town cannot afford its half.' }; }
  const likely = +clamp(.5 + (n.warmth - 50) / 45 + clamp(gain / 4e5, -1, 1) * .6, 0, 1).toFixed(2), ok = likely >= .5; lines.push(`Whoever breaks it pays the other $${Math.round(d.bond / 100)}.`);
  return { ok, likely, effects: e, lines, deal: d, why: ok ? `${N} would sign this.` : n.warmth < 40 ? `${N} is too cross with us to sign.` : `${N} wants better terms.` };
}
// Once our council has voted for it. Returns { ok, why, id }.
export function sign(S, o) {
  const r = forecastDeal(S, o); if (!r.ok) { if (r.deal) say(S, 'trade', `${NEIGH[r.deal.town].name} turned down the ${KINDS[r.deal.kind]}.`, { town: r.deal.town }); return { ok: false, why: r.why }; }
  const d = { id: 'd' + S.trade.n++, ...r.deal, from: S.t, until: S.t + r.deal.months }; if (d.kind === 'quota') d.premium = 0;
  if (d.kind === 'siding') { const b = S.firms.build; if (b && b.alive) earn(S, b, 'town', d.cost, 'sales', 'project:siding'); else pay(S, 'town', 'w:away', d.cost, 'project:siding'); }
  S.trade.deals.push(d); say(S, 'trade', `We signed a ${KINDS[d.kind]} with ${NEIGH[d.town].name} for ${d.months} months.`, { town: d.town, deal: d.id }); return { ok: true, why: r.why, id: d.id };
}
export const deal = (S, o) => o && typeof o === 'object' ? o.end !== undefined ? breakDeal(S, o.end) : sign(S, o) : { ok: false, why: 'Nothing was proposed.' };
function breach(S, d) { const n = S.world.neigh[d.town]; S.trade.deals = S.trade.deals.filter(x => x !== d); S.trade.broken.push({ town: d.town, t: S.t, kind: d.kind }); n.warmth = Math.max(0, n.warmth - 18); return pay(S, 'town', 'w:' + d.town, d.bond, 'deal-penalty'); }
export function breakDeal(S, id) { const d = S.trade.deals.find(x => x.id === id); if (!d) return { ok: false, why: 'There is no such deal.' }; const c = breach(S, d); say(S, 'trade', `The council broke the ${KINDS[d.kind]} with ${NEIGH[d.town].name}. It cost $${Math.round(c / 100)} and some goodwill.`, { town: d.town }); return { ok: true, paid: c }; }

// ---------- for the screen ----------
export function mood(S, t) {
  if (!isTown(t)) return null; const n = S.world.neigh[t], N = NEIGH[t].name, w = n.warmth, word = w < 20 ? 'furious' : w < 38 ? 'cross' : w < 50 ? 'wary' : w < 64 ? 'civil' : w < 80 ? 'friendly' : 'very fond of us', up = w >= 52;
  // Only give a reason that points the same way as the mood.
  const big = n.why.filter(x => x[1] > 0 === up && Math.abs(x[1]) >= 2).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const because = { tariff: `we charge ${pc(n.ours)} on their goods`, deal: 'we keep our deals', broken: 'we broke a promise and they remember', trade: 'we do a lot of business together', cycle: up ? 'business is booming there' : 'business is slow there', theirs: 'the tariff quarrel is hurting both sides', quality: up ? 'they like what we send' : 'our goods have disappointed them' };
  return { warmth: w, word, text: big ? `${N} is ${word}, because ${because[big[0]]}.` : `${N} is ${word}. Nothing much has happened either way.`, reasons: n.why, tariff: n.tariff, hit: n.hit, answer: n.answer && n.answer.up ? { in: Math.max(0, n.answer.at - S.t), tariff: +n.answer.goal.toFixed(3) } : null };
}
// What one unit of a category really costs to bring in from a town, in parts. The shelf price creeps towards this.
export const landed = (S, cat, t) => { if (!isTown(t) || !has(CATS, cat)) return null; const x = landedParts(S, cat, t); for (const k in x) x[k] = Math.round(x[k]); const p = S.products['imp:' + cat]; return { ...x, tariffRate: tariffOn(S, t, cat), quality: 5 + .8 * edge(t, cat), chosen: p.from === t, shelf: p.from === t ? p.price : null }; };
// What sending a product to a town at a price would bring: next month, and once it is properly on the shelves. Labour is not counted unless unitCost includes it.
export function quoteExport(S, p, t, price, { unitCost = null } = {}) {
  if (typeof p === 'string') p = S.products[p]; if (!p || !isTown(t) || !has(CATS, p.cat)) return null; price = Math.round(num(price, 1, CATS[p.cat].base * 50, p.price));
  const n = S.world.neigh[t], M = market(S, t, p.cat), soon = appeal(S, t, p, price), end = appeal(S, t, p, price, true), r = n.reach[p.id] || 0, at = (a, reach) => { const x = pull(S, t, p, a.u, reach); return M * capped(x / (1 + x), capOf(S, t, p.cat)) / a.each; }, now = at(soon, r + (1 - r) * K.reach), later = at(end, .95), ret = returnsAt(p.q, end.hope), fixed = Math.round(K.agent * n.level), each = price * (1 - ret) - (unitCost ?? materialCost(S, p.cat, p.q, p.local)), gain = u => Math.round(u * each - fixed), band = (u, f) => [f(u * .82), f(u * 1.18)].sort((x, y) => x - y), sh = shelf(S, t, p.cat, price); for (const k in sh) sh[k] = Math.round(sh[k]);
  return { shelf: sh, rival: Math.round(rival(S, t, p.cat)), units: band(now, Math.round), later: band(later, Math.round), profit: band(now, gain), profitLater: band(later, gain), startCost: n.in[p.firm] === undefined ? Math.round(K.enter * n.level) : 0, monthly: fixed, returns: +ret.toFixed(3), reach: r, brand: n.rep[p.firm] ?? .45, note: end.hope > p.q + 1.5 ? `At that price, ${NEIGH[t].name} will expect something better made.` : end.u < -1 ? `${NEIGH[t].name} has cheaper choices.` : end.u > .6 ? `${NEIGH[t].name} should like this.` : `${NEIGH[t].name} would buy some.` };
}
// What our tariff on a town (or 'all') would probably do in its first year. Money is cents a month.
export function forecastTariff(S, t, rate) {
  rate = num(rate, 0, K.maxTariff); const towns = t === 'all' ? T : isTown(t) ? [t] : []; if (!towns.length) return null; const h = S.trade.hist.slice(-3), flow = k => towns.reduce((s, x) => s + avg(h.map(r => r[x][k]), 0), 0), I = flow('imp'), X = flow('exp'), old = avg(towns.map(x => tariffOn(S, x))), g = r => (1 + r) * (1 - K.absorb * r / (1 + r)), dp = g(rate) / g(old) - 1, kept = Math.pow(1 + dp, -K.year);
  const answers = towns.map(x => ({ town: x, in: K.retal[x][0], tariff: +clamp(K.baseTariff[x] + K.retal[x][1] * Math.max(0, rate - .03), 0, .6).toFixed(3) }));
  return { importCosts: +dp.toFixed(4), shopPrices: +(dp * .3).toFixed(4), income: Math.round(I * kept * rate), imports: Math.round(I * (kept - 1)), answers, exports: Math.round(X * (Math.pow((1 + avg(answers.map(b => b.tariff))) / (1 + avg(towns.map(x => theirTariff(S, x)))), -K.year) - 1)) };
}
