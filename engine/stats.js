// The town's statistics office. One plain record a month, in S.stats.
// National accounts: GDP is added up twice, from what was earned and from what was spent; `gap` is the difference and should be about zero.
// Scores: company value is built from audited accounts only, never from the share price, so it can't be talked up.
import { bal, debt } from './money.js';
import { profit, stockVal } from './books.js';
import { staffOf, say, clamp } from './state.js';
import { CATS, CK, BILLS, NEIGH } from './data.js';
import { townDebt, freeLots, avgWage, SK } from './council.js';
import { rateOf } from './bank.js';

export const K = {
  years: 4, charge: .1,                    // a firm is worth what it owns plus 4 years of profit above a 10% return on that
  keep: 240, pass: 70,
  weight: { growth: 35, work: 20, mood: 15, purse: 10, rent: 10, care: 10 },      // a town that stands still can't reach the pass mark, however pleasant it is
  grow: [[150, .7], [400, .6], [900, .35], [1e9, .1]],                          // how much bigger the town should get in a year, by its size in January
};
// Payments across the town line, by the part of the tag before ':'. Anything not listed is trade in goods and services.
const INCOME = ['wage', 'interest', 'dividend', 'rent', 'founder', 'repairs>'], GIFT = ['national-tax', 'pension', 'grant', 'tax', 'moved-in', 'moved-out', 'inherit', 'deal-penalty'], CAPITAL = ['start>', 'build>', 'bond', 'issue', 'shares', 'buyback', 'plant-sale', 'repossession', 'house', 'wind-up', 'winding-up', 'guarantee', 'owner-in', 'owners-top-up', 'rescue', 'mystery-investor'];
// Outside owners paying for repairs here is set against their rent ('repairs>' = inward only). Money that starts a firm is capital coming in, but the machines it buys are an import.
const sortOf = (t, i) => i && INCOME.includes(t + '>') ? 'income' : i && CAPITAL.includes(t + '>') ? 'capital' : INCOME.includes(t) ? 'income' : GIFT.includes(t) ? 'gift' : CAPITAL.includes(t) ? 'capital' : 'trade';
const X = S => (S.st ||= { px: {}, raw: {}, rent: 0, cpi: 100, level: 1, res: null, start: {}, goals: null, years: [], opened: [], out: 0 });
const sumF = (S, pre) => { let t = 0; for (const k in S.flow) if (k === pre || k.startsWith(pre + ':')) t += S.flow[k]; return t; };
const gini = a => { const n = a.length; if (!n) return 0; a = Float64Array.from(a).sort(); let s = 0, c = 0; for (let i = 0; i < n; i++) { s += a[i]; c += a[i] * (i + 1); } return s > 0 ? 2 * c / (n * s) - (n + 1) / n : 0; };
const part = (a, from, to) => { const b = Float64Array.from(a).sort(), n = b.length; let t = 0, s = 0; for (let i = 0; i < n; i++) { t += b[i]; if (i >= from * n && i < to * n) s += b[i]; } return t > 0 ? s / t : 0; };
const r4 = v => Number.isFinite(v) ? +v.toFixed(4) : 0, R = Math.round;

// ---- what a company is worth ------------------------------------------------------------------------------------------
// What it owns, less what it owes, plus four years of any profit beyond an ordinary 10% return. Shares it holds count at the smaller of
// what it paid and what the accounts behind them support. One-off gains don't count as profit, and a short record counts for less.
export function yearProfit(f) { const h = f.hist.slice(-12), n = h.length; let t = 0; for (const m of h) t += m.profit - (m.other || 0) + (m.founder ? -m.founder : 0); if (Object.keys(f.m).length) { t += profit(f) - (f.m.other || 0) - (f.m.founder || 0); return t / (n + 1) * 12 * Math.min(1, (n + 1) / 12); } return n ? t / n * 12 * Math.min(1, n / 12) : 0; }
function core(S, f) { let idle = 0; for (const q of f.products) { const p = S.products[q], h = p.hist, m = h && h.length ? h.slice(-6).reduce((a, b) => a + (typeof b === 'number' ? b : b.sold || 0), 0) / Math.min(6, h.length) : 0; if (p.stock > 0 && S.t - p.born > 3) idle += p.val * clamp(1 - m * 6 / p.stock, 0, 1) * .7; }
  const own = f.eq - f.inv - idle, known = Math.min(1, (f.hist.length + (Object.keys(f.m).length ? 1 : 0)) / 12); return own > 0 ? Math.max(own * .6, own + K.years * (yearProfit(f) - K.charge * own * known)) : own + K.years * Math.max(0, yearProfit(f)) * .5; }
export function companyValue(S, f) { let inv = 0; if (f.inv > 0) { const hold = S.ex.hold[f.id] || {}; for (const k in hold) { const g = S.firms[k]; if (g && g !== f && g.shares > 0) inv += Math.max(0, core(S, g)) * hold[k] / g.shares; } inv = Math.min(inv, f.inv); } return R(core(S, f) + inv); }
// Value made for owners since the company began: what it is worth, plus everything paid out to owners, less everything they put in.
export const created = (S, f) => companyValue(S, f) - f.cap;

// The trophy goes to the best return, as an analyst would judge it: value made in the year over what the company was worth when the year began,
// plus anything its owners have put in since. In dollars the bigger company would win every year. The base is never less than half the other
// player's, so nobody can win by emptying their own company first.
function startYear(S) { const x = X(S); x.base = {}; x.cap0 = {}; for (const k of ['A', 'B', 'CR']) { const f = S.firms[k]; if (f) { x.base[k] = Math.max(5000000, companyValue(S, f)); x.cap0[k] = f.cap; } } for (const [k, o] of [['A', 'B'], ['B', 'A']]) if (x.base[k] && x.base[o]) x.base[k] = Math.max(x.base[k], Math.round(x.base[o] * .5)); }
export function yearReturn(S, k) { const x = X(S), f = S.firms[k]; if (!f || !x.base?.[k]) return 0; return (created(S, f) - (x.start[k] || 0)) / (x.base[k] + Math.max(0, f.cap - x.cap0[k])); }

// ---- town goals, set each January to fit the town's size --------------------------------------------------------------
export function setGoals(S) {
  const n = S.hh.length, sp = S.speed ?? 1, g = 1 + sp * K.grow.find(x => n < x[0])[1]; X(S).goals = { year: Math.floor(S.t / 12) + 1, from: n, homes: Math.max(n, R(n * g / 5) * 5), work: n < 150 ? .06 : .05, mood: 64, purse: 1, rent: .3, care: .9 };
  return S.st.goals;
}
// 0 to 1 for each goal, and the total out of 100.
export function townScore(S) {
  const x = X(S), g = x.goals || setGoals(S), a = S.stats.slice(-Math.max(1, Math.min(12, S.t - (g.year - 1) * 12))), av = k => a.reduce((t, r) => t + (r[k] || 0), 0) / Math.max(1, a.length), n = S.hh.length, low = g.from * 1.05;
  const p = { growth: g.homes <= g.from ? clamp(1 - (g.from - n) / (g.from * .15), 0, 1) : clamp((n - low) / (g.homes - low), 0, 1), work: clamp(1 - (av('unemployment') - g.work) / .07, 0, 1), mood: clamp((av('mood') - 44) / (g.mood - 44), 0, 1), purse: clamp(1.5 - townDebt(S) / Math.max(1, S.council.x.revYear) / g.purse * .5 - (S.council.x.missed > 0 ? .5 : 0) - (bal(S, 'town') < S.council.x.costMonth ? .35 : 0), 0, 1), rent: clamp(1 - (av('rentShare') - g.rent) / .12, 0, 1), care: clamp((SK.reduce((t, s) => t + S.council.quality[s], 0) / SK.length - .5) / (g.care - .5), 0, 1) };
  let t = 0; for (const k in p) { p[k] = +p[k].toFixed(3); t += p[k] * K.weight[k]; } return { total: +t.toFixed(1), parts: p };
}

export function record(S) {
  const x = X(S), F = S.flow, b = S.world.bop, P = S.people || {}, n = S.hh.length; if (!x.goals) setGoals(S); const first = x.res === null; if (first) { x.res = S.bank.reserves; x.start = {}; startYear(S); }
  // People
  let pop = 0, kids = 0, pupils = 0, old = 0, lab = 0, work = 0, away = 0, mood = 0, skill = 0; const inc = [], wealth = [], rents = []; let owners = 0, rentPay = 0, rentInc = 0;
  for (const h of S.hh) { for (const p of h.people) { pop++; if (p.stage === 'child') kids++; if (p.age >= 5 && p.age < 18) pupils++; if (p.stage === 'retired') old++; if (p.stage === 'adult' && p.age >= 18) { lab++; if (p.job) { work++; skill += p.skill; if (p.job === 'away') away++; } } } mood += h.mood; inc.push(h.incAvg || h.inc || 0); }
  const owe = {}; let loans = 0, late = 0, mort = 0, biz = 0; for (const L of S.bank.loans) { owe[L.who] = (owe[L.who] || 0) + L.bal; loans += L.bal; if (L.late > 0) late += L.bal; if (L.kind === 'mortgage') mort += L.bal; else if (S.firms[L.who]) biz += L.bal; }
  const homeVal = {}; let hv = 0, rentSum = 0, rentQ = 0, full = 0, toLet = 0, imputed = 0; for (const k of S.homes) { hv += k.value; const q = (1.48 + k.rooms) * (.6 + .8 * k.q); rentSum += k.rent; rentQ += q; if (k.hh) full++; else toLet++; if (S.acc[k.owner] !== undefined && !S.firms[k.owner]) { homeVal[k.owner] = (homeVal[k.owner] || 0) + k.value; if (k.hh === k.owner) imputed += k.rent; } }
  const rentOf = {}; for (const k of S.homes) if (k.hh) rentOf[k.hh] = k.rent; for (let i = 0; i < n; i++) { const h = S.hh[i]; if (h.tenure === 'own') owners++; else if (rentOf[h.id] && inc[i] > 0) { rents.push(rentOf[h.id] / inc[i]); rentPay += rentOf[h.id]; rentInc += inc[i]; }
    let w = bal(S, h.id) + (homeVal[h.id] || 0) - (owe[h.id] || 0); const hold = S.ex.hold[h.id]; if (hold) for (const k in hold) { const px = S.ex.px[k]; w += hold[k] * (typeof px === 'number' ? px : px?.p || px?.last || 0); } wealth.push(w); }
  rents.sort((p, q) => p - q);
  // Firms
  let taxLine = 0, wages = 0, va = 0, prof = 0, stock = 0, wear = 0, plant = 0, count = 0, tiny = 0, losing = 0, posts = 0, exp = 0, sales = 0, big = 0; for (const id in S.firms) { const f = S.firms[id], m = f.m; stock += stockVal(S, f); plant += f.plant; taxLine -= m.tax || 0; for (const k in m) if (k !== 'wages' && k !== 'wear' && k !== 'interest' && k !== 'tax' && k !== 'other') va += m[k]; if (!f.alive) continue; count++; const st = staffOf(S, id).length + (f.founder || 0); if (st < 5) tiny++; if (st > big) big = st; wages -= m.wages || 0; wear -= m.wear || 0; prof += profit(f) - (m.other || 0); exp += m.export || 0; sales += (m.sales || 0) + (m.export || 0);
    if (f.hist.length > 5 && f.hist.slice(-12).reduce((a, r) => a + r.profit, 0) < 0) losing++; }
  // Balance of payments
  const bp = { trade: 0, income: 0, gift: 0, capital: 0 }; let ex = 0, im = 0; for (const k in b) { const i = k.startsWith('in:'), t = k.slice(i ? 3 : 4), s = sortOf(t, i); bp[s] += i ? b[k] : -b[k]; if (s === 'trade') { if (i) ex += b[k]; else im += b[k]; } }
  const bankOut = S.bank.x?.out || 0, ri = F['reserve-interest'] || 0, resc = S.bank.x?.inj || 0, dRes = S.bank.reserves - x.res, unknown = dRes - bp.trade - bp.income - bp.gift - bp.capital + bankOut - ri - resc, miss = first ? 0 : unknown; x.res = S.bank.reserves;      // the first month has nothing to compare with
  // GDP by income: value added by firms, public and bank pay, taxes on imports and building, and housing: rents (and what owner-occupiers
  // save by not paying any), less repairs.
  const pub = F['wage:public'] || 0, bw = F['wage:bank'] || 0, tariff = F['tax:tariff'] || 0, townFees = (F.licence || 0) + (F['lot-fee'] || 0), hhRent = (F.rent || 0) + (F['rent:away'] || 0), shopRent = F['rent:shop'] || 0, land = S.firms.land?.m || {};
  let shopAll = 0, billAll = 0, shopImp = 0; for (const c of CK) shopImp += F['import:' + c] || 0; const importTax = Math.max(0, (F['tax:sales'] || 0) - (taxLine - (S.council.x?.firmTax || 0)));      // sales tax people paid directly on things bought from away
  const spent = S.last.spent || {}; for (const k in spent) if (BILLS[k]) billAll += spent[k]; else shopAll += spent[k];
  const fixHome = Math.max(0, (F.repairs || 0) - Math.max(0, -(land.fees || 0) - (F['lot-fee'] || 0))), rentFirm = Math.max(0, (land.sales || 0) - (S.firms.land ? shopRent : 0));      // rents from homes only: a shop's rent is already a cost on its own books
  const gdpI = va + pub + bw + tariff + importTax + townFees + imputed + hhRent - rentFirm - fixHome + (F.clearance || 0) + (F['fees:listing'] || 0) + (F.lodger || 0);
  // GDP by spending: what people, the town and firms bought, plus exports, less imports.
  const C = shopAll + billAll + hhRent + imputed + (F.study || 0) + bw, G = pub + (F.supplies || 0) + (F.upkeep || 0) - (b['in:fees'] || 0), dStock = stock - (x.stock ?? 0), invest = (F.plant || 0) + (F.build || 0) + sumF(S, 'works') + sumF(S, 'project') + (b['out:start'] || 0) + dStock; x.stock = stock;
  const gdpS = C + G + invest + ex - im;
  // Prices: each product against itself last month, allowing for changes in quality, weighted by what people bought (chained).
  const nx = {}, raw = {}, wt = {}; let num = 0, den = 0, seen = 0, moved = 0, cuts = 0; const sizes = []; const cat = {};
  for (const id in S.products) { const p = S.products[id]; if (!p.price) continue; const v = p.price / (.6 + .08 * p.q), was = x.px[id], sold = p.firm.charCodeAt(1) === 58 ? (F['import:' + p.cat] || 0) / p.price : p.sold || 0; nx[id] = v; raw[id] = p.price; if (was && sold > 0) { const c = (cat[p.cat] ||= [0, 0]), w = sold * p.price; c[0] += w * Math.log(v / was); c[1] += w; } if (x.raw[id] && p.firm[1] !== ':') { seen++; const ch = p.price / x.raw[id] - 1; if (Math.abs(ch) > .002) { moved++; if (ch < 0) cuts++; sizes.push(Math.abs(ch)); } } }
  x.px = nx; x.raw = raw; const ri1 = rentQ ? rentSum / rentQ : 0, add = (lg, w) => { num += lg * w; den += w; }; for (const c in cat) add(cat[c][0] / cat[c][1], spent[c] || cat[c][1]); if (x.rent) add(Math.log(ri1 / x.rent), hhRent + imputed); x.rent = ri1; add(Math.log((S.world.level || 1) / x.level), billAll); x.level = S.world.level || 1;
  x.cpi *= Math.exp(den ? num / den : 0); const back = S.stats[S.stats.length - 12], m0 = S.stats.length, infl = back ? x.cpi / back.cpi - 1 : m0 > 2 ? Math.pow(x.cpi / 100, 12 / (m0 + 1)) - 1 : S.world.infl; sizes.sort((p, q) => p - q);
  const spentAll = shopAll + billAll + hhRent + (F['interest:mortgage'] || 0) + fixHome, earns = h => h.inc + (h.mem?.own || 0), take = S.hh.reduce((a, h) => a + earns(h), 0), homesN = S.homes.length, wage = avgWage(S), bank = S.bank.x || {};
  const openJobs = P.vac ?? 0, mid = a => a.length ? a[a.length >> 1] : 0, order = S.hh.map((h, i) => i).sort((p, q) => inc[p] - inc[q]), fifths = { saving: [], food: [], income: [] };
  { const mi = {}; for (const L of S.bank.loans) if (L.kind === 'mortgage') mi[L.who] = (mi[L.who] || 0) + L.bal * rateOf(S, L) / 12; for (let q = 0; q < 5; q++) { let a = 0, e = 0, f = 0; for (let i = Math.floor(q * n / 5); i < Math.floor((q + 1) * n / 5); i++) { const h = S.hh[order[i]]; a += earns(h); let s = (h.tenure === 'rent' && rentOf[h.id] || 0) + (mi[h.id] || 0); for (const k in h.spent) s += h.spent[k]; e += s; f += h.spent.food || 0; } fifths.saving.push(r4(a ? 1 - e / a : 0)); fifths.food.push(r4(e ? f / e : 0)); fifths.income.push(R(a / Math.max(1, n / 5))); } }
  const rec = {
    t: S.t, hh: n, pop, kids, old, mood: +(mood / (n || 1)).toFixed(2),
    gdp: R(gdpI), gdpSpend: R(gdpS), gap: r4(gdpI ? (gdpS - gdpI) / gdpI : 0), consumption: R(C), government: R(G), investment: R(invest), exports: R(ex), imports: R(im), openness: r4(gdpI ? im / gdpI : 0),
    cpi: +x.cpi.toFixed(3), infl: r4(infl), rate: S.bank.rate, cycle: S.world.cycle,
    labour: lab, work, unemployment: r4(lab ? (lab - work) / lab : 0), away, vacancies: openJobs, hires: P.hires || 0, quits: P.quits || 0, laid: P.laid || 0, wage: R(wage), skill: r4(work ? skill / work : 0), labourShare: r4(gdpI ? (wages + pub + bw) / gdpI : 0),
    income: R(take / (n || 1)), saving: r4(take ? 1 - spentAll / take : 0), gini: r4(gini(inc)), wealthGini: r4(gini(wealth.map(v => Math.max(0, v)))), top10: r4(part(wealth, .9, 1)), low50: r4(part(wealth, 0, .5)),
    rent: R(rentSum / (homesN || 1)), rentShare: r4(rentInc ? rentPay / rentInc : 0), rentMedian: r4(mid(rents)), housePrice: R(hv / (homesN || 1)), homes: homesN, empty: r4(homesN ? toLet / homesN : 0), owners: r4(n ? owners / n : 0), lots: freeLots(S),
    firms: count, tiny: r4(count ? tiny / count : 0), biggest: r4(work ? big / work : 0), losing: r4(count ? losing / count : 0), profit: R(prof), sales: R(sales), margin: r4(sales ? prof / sales : 0), stock: R(stock), plant: R(plant), repriced: r4(seen ? moved / seen : 0), priceCuts: r4(moved ? cuts / moved : 0), priceMove: r4(mid(sizes)), importShare: r4(shopAll ? (shopImp + tariff + importTax) / shopAll : 0),
    townCash: bal(S, 'town'), townDebt: R(townDebt(S)), townIn: S.council.x?.now?.in || 0, townOut: S.council.x?.now?.out || 0, councilShare: r4(gdpI ? (S.council.x?.now?.out || 0) / gdpI : 0), grantShare: r4(S.council.x?.now?.in ? (F.grant || 0) / S.council.x.now.in : 0), approval: S.council.approval, pupils, townStaff: staffOf(S, 'town').length,
    moneySupply: Object.values(S.acc).reduce((p, q) => p + q, 0), reserves: S.bank.reserves, loans: R(loans), mortgages: R(mort), business: R(biz), late: r4(loans ? late / loans : 0), losses: R(bank.lost || 0), bankCapital: S.bank.equity, savingRate: bank.dep || 0,
    balance: { trade: R(bp.trade), income: R(bp.income), gifts: R(bp.gift), capital: R(bp.capital), bank: R(ri + resc - bankOut), change: R(dRes), missing: R(miss) }, came: P.came || 0, went: P.went || 0,
  };
  for (const c of CK) (rec.shares ||= {})[c] = r4(spentAll ? (spent[c] || 0) / spentAll : 0); for (const k in BILLS) rec.shares[k] = r4(spentAll ? (spent[k] || 0) / spentAll : 0); rec.fifths = fifths; rec.gaps = { c: R(C), g: R(G), i: R(invest), x: R(ex), m: R(im) }; rec.shares.rent = r4(spentAll ? hhRent / spentAll : 0);
  { let s = 0, k = 0; for (const id in S.ex.px) { const f = S.firms[id], px = S.ex.px[id], v = typeof px === 'number' ? px : px?.p || px?.last || 0; if (f?.listed && v) { s += v * f.shares; k += f.shares; } } rec.sharesIndex = k ? +(s / k).toFixed(2) : 0; }
  S.stats.push(rec); if (S.stats.length > K.keep) S.stats.shift();
  const sc = townScore(S); rec.score = { town: sc.total, parts: sc.parts }; for (const k of ['A', 'B', 'CR']) { const f = S.firms[k]; if (f) { const c = created(S, f); rec.score[k] = R(c - (x.start[k] || 0)); rec.score[k + 'all'] = c; rec.score[k + 'ret'] = +yearReturn(S, k).toFixed(4); rec.score[k + 'worth'] = companyValue(S, f); } }
  // Year end: the trophy goes to the company that made the most value, but only if the town met its goals.
  if (S.t % 12 === 0) { const win = rec.score.Aret === rec.score.Bret ? null : rec.score.Aret > rec.score.Bret ? 'A' : 'B', ok = sc.total >= K.pass; x.years.push({ year: S.t / 12, town: sc.total, parts: sc.parts, goals: x.goals, met: ok, A: rec.score.A, B: rec.score.B, Aret: rec.score.Aret, Bret: rec.score.Bret, winner: ok ? win : null, hh: n }); for (const k of ['A', 'B', 'CR']) if (S.firms[k]) x.start[k] = rec.score[k + 'all']; say(S, 'year', ok ? 'The town met its goals for the year. There will be a trophy.' : 'The town fell short this year, so the trophy stays in its box. CR has been seen admiring it.', { score: sc.total, winner: ok ? win : null }); setGoals(S); startYear(S); }
  return rec;
}
