// The stock exchange.
// Each listed company has one call auction a week: everybody's limit orders go into one book, and one price is found that trades the most
// shares (how real exchanges open and close their day, and the fair way to run a thin market). Best price goes first, then earliest order.
// Residents and outside funds are an ordinary mix from the market-microstructure literature: fundamentalists who anchor price to value,
// trend followers and herders who push it past value, panickers who make crashes, and a market maker who quotes wider when it is nervous.
// Money and shares always move in the same step. Trading never creates a share: only a listing, an issue, a split or a buyback changes f.shares.
import { pay, bal, toBank, debt } from './money.js';
import { payShares, loseShares, payout, spend, spendBank, profit } from './books.js';
import { say, clamp } from './state.js';
import { rnd, norm, chance } from './rng.js';

export const K = {
  openAt: 300,            // households needed before the exchange opens (PLAN.md milestone)
  minMonths: 12, minEq: 4000000, minSales: 10000000,   // to list: a year of accounts, $40,000 of equity, $100,000 of yearly sales
  minFloat: .1,           // a first listing must offer at least this much. Tiny floats are how share prices get pushed about
  fee: .004,              // broker's commission, each side; goes to the bank
  halt: .3,               // a price may not move more than this in one weekly auction
  prem: .05, small: .02, geared: .035, shaky: .02,     // risk premium over the policy rate, and what small, indebted and erratic companies add
  growBase: .014, growPart: .13,      // how far investors trust recent growth to last
  multLo: 5, multHi: 26,  // earnings multiples stay within these
  act: .4,                // chance a resident investor looks at the market in a given week
  buffer: { value: 3, income: 3, trend: 1.5, gossip: 1.5, panic: 2 },   // months of pay kept in the bank before buying shares
  err: .22,               // how much patient investors disagree about value
  news: .0135, newsKeep: .985, jump: .009, jumpSize: .1, // weekly flow of company news, and rare big stories
  volKeep: .965, volKick: .24, moodVol: .0055,
  ipoDisc: [.17, .31], ipoMood: .15, ipoFee: .04, issueDisc: .06, issueMax: .3, issueGap: 6,   // ipoMood: how wrong the banker's guess can be
  payRatio: { shop: .5, anchor: .55, rail: .6, power: .7, build: .45, land: .4, rival: .25 }, lintner: .35,   // dividends: a share of average profit, moved to slowly (Lintner 1956)
  founderMin: .1,         // founders keep at least this much of their company, and always keep control
  bidKinds: ['shop', 'rival', 'anchor'], bidGap: 6,
  divTax: .5,             // dividends are taxed at this fraction of the income tax rate, as company profit was taxed already
  crStake: .08,           // CR likes to own a little of everybody, to be annoying
};
export const FUNDS = {
  'w:funds': { name: 'The original backers', about: 'put up the money before there was an exchange, and sell down slowly' },
  'w:gale': { name: 'Gale and Co.', about: 'always quotes a price to buy and a price to sell, and lives off the gap' },
  'w:harbour': { name: 'Harbour Pensions', about: 'likes well-run companies with little debt, and is in no hurry' },
  'w:quick': { name: 'Quickwater Capital', about: 'does its homework early and sells anything that looks too dear' },
  'w:cr': { name: 'CR himself', about: 'will not sell, and would like you to ask again' },
};
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isP = id => id === 'pA' || id === 'pB' || id === 'A' || id === 'B';
const side = id => id === 'pA' || id === 'A' ? 'A' : id === 'pB' || id === 'B' ? 'B' : null;       // who is really behind an account
const outside = id => id.startsWith('w:');
const ok = x => typeof x === 'number' && Number.isFinite(x);
const num = (x, lo, hi) => ok(x) ? clamp(x, lo, hi) : lo;
const money = c => '$' + (c / 100).toFixed(2);
// A fixed trait for each investor (and each half-year), worked out from the id so it never has to be saved.
function trait(id, k) { let s = Math.imul(k + 1, 0x9E3779B1) | 0; for (let i = 0; i < id.length; i++) s = Math.imul(s ^ id.charCodeAt(i), 0x01000193); s ^= s >>> 15; s = Math.imul(s, 0x85ebca6b); s ^= s >>> 13; s = Math.imul(s, 0xc2b2ae35); return ((s ^ s >>> 16) >>> 0) / 4294967296; }
const traitN = (id, k) => Math.sqrt(-2 * Math.log(1 - trait(id, k) * .99999)) * Math.cos(6.283185307 * trait(id, k + 7919));

// ---------- who owns what ----------
export const held = (S, who, firm) => S.ex.hold[who]?.[firm] || 0;
function put(S, who, firm, n) { const a = S.ex.hold[who] ||= {}; a[firm] = (a[firm] || 0) + n; if (a[firm] < 0) throw new Error('short of shares ' + who); if (!a[firm]) delete a[firm]; let any = false; for (const _ in a) { any = true; break; } if (!any) delete S.ex.hold[who]; }
// What a holder's shares stood at when bought (average cost). Kept for players and companies; companies' f.inv must always equal the sum of theirs.
const counted = (S, who) => isP(who) || !!S.firms[who];
const gains = (S, who) => S.ex.gain[who] ||= { real: 0, div: 0, fees: 0 };
// One share deal: money and shares together. Returns the shares that really moved. A company selling its own shares makes new ones; buying its own cancels them.
function deal(S, firm, buyer, seller, n, px, tag) {
  const f = S.firms[firm]; if (!outside(buyer)) n = Math.min(n, Math.floor(bal(S, buyer) / px)); if (!(n > 0) || buyer === seller) return 0;
  const had = held(S, seller, firm), stood = counted(S, seller) && seller !== firm ? S.ex.cost[seller]?.[firm] || 0 : 0, cost = had > 0 ? n >= had ? stood : Math.round(stood * n / had) : 0;
  const c = payShares(S, buyer, seller, n * px, firm, cost, tag || (buyer === firm ? 'buyback' : seller === firm ? 'issue' : 'shares')); if (c !== n * px) throw new Error('share payment fell short');
  if (seller === firm) f.shares += n; else put(S, seller, firm, -n); if (buyer === firm) { f.shares -= n; S.ex.co[firm].paid += c; } else put(S, buyer, firm, n);
  if (buyer !== firm && counted(S, buyer)) { const a = S.ex.cost[buyer] ||= {}; a[firm] = (a[firm] || 0) + c; }
  if (seller !== firm && counted(S, seller)) { const a = S.ex.cost[seller] ||= {}; a[firm] = (a[firm] || 0) - cost; if (!held(S, seller, firm)) delete a[firm]; gains(S, seller).real += c - cost; }
  return n;
}
function charge(S, who, c) { if (c <= 0 || outside(who)) return; const f = S.firms[who], k = f ? spendBank(S, f, c, 'fees', 'fees:broker') : toBank(S, who, c, 'fees:broker'); if (counted(S, who)) gains(S, who).fees += k; }
export function holders(S, firm) { const a = []; for (const w in S.ex.hold) { const n = S.ex.hold[w][firm]; if (n) a.push({ who: w, n, part: n / S.firms[firm].shares }); } return a.sort((x, y) => y.n - x.n || (x.who < y.who ? -1 : 1)); }
export function audit(S) {
  const t = {}; for (const w in S.ex.hold) for (const f in S.ex.hold[w]) { const n = S.ex.hold[w][f]; if (!Number.isInteger(n) || n < 0) return `bad holding ${w} ${f} ${n}`; t[f] = (t[f] || 0) + n; }
  for (const id in S.firms) { const f = S.firms[id]; if (f.alive && S.ex.co[id] && (t[id] || 0) !== f.shares) return `${f.name}: ${t[id] || 0} shares held, ${f.shares} exist`; let c = 0; for (const k in S.ex.cost[id] || {}) c += S.ex.cost[id][k]; if (c !== f.inv) return `${f.name}: shares owned stand at ${c}, books say ${f.inv}`; } return null;
}

export function init(S) {
  const x = S.ex; Object.assign(x, { on: false, co: {}, rest: [], flags: [], deals: [], watch: [], cost: {}, gain: {}, mood: { x: 0, v: 1 }, index: 1000, ihist: [], seq: 1 });
  for (const p of ['A', 'B']) if (S.firms[p]) x.cost['p' + p] = { [p]: S.firms[p].cap };
  adopt(S); if (S.firms.CR) { const n = Math.round(S.firms.CR.shares * .3); put(S, 'w:funds', 'CR', -n); put(S, 'w:cr', 'CR', n); }
}
// Give every new company a register of owners, and close the register of any that have gone.
function adopt(S) {
  const x = S.ex;
  for (const id in S.firms) { const f = S.firms[id]; if (x.co[id] || !f.alive) continue; f.shares = f.shares > 0 ? Math.round(f.shares) : 10000; let n = 0; for (const w in x.hold) n += x.hold[w][id] || 0; if (n < f.shares) put(S, f.kind === 'player' ? 'p' + id : f.mem.owner && S.acc[f.mem.owner] !== undefined ? f.mem.owner : 'w:funds', id, f.shares - n); else f.shares = n; x.co[id] = { x: 0, v: 1, talk: 0, div: 0, now: 0, paid: 0, yr: [], pay: 0, pub: null, at: 0, last: -99, bid: -99, sick: 0 }; }
  for (const id in x.co) if (!S.firms[id]?.alive) strike(S, id);
}
// A company is gone: whatever is left after the creditors goes to its owners, and its shares stop existing.
export const delist = (S, f) => strike(S, f.id);
function strike(S, id) {
  const x = S.ex, f = S.firms[id]; if (!x.co[id]) return; if (f) { const c = bal(S, id); if (c > 0 && !debt(S, id)) share(S, f, c, 'winding-up'); f.listed = false; }
  for (const w of Object.keys(x.hold)) if (x.hold[w][id]) put(S, w, id, -x.hold[w][id]);
  for (const w in x.cost) if (x.cost[w][id] !== undefined) { const g = S.firms[w]; if (g) loseShares(S, g, x.cost[w][id]); gains(S, w).real -= x.cost[w][id]; delete x.cost[w][id]; }
  if (f) f.shares = 0; for (const k of ['co', 'px', 'books']) delete x[k][id]; for (const k of ['rest', 'watch', 'deals']) x[k] = x[k].filter(o => o.firm !== id);
}

// ---------- what a company is worth ----------
// The last year of accounts, leaving out one-offs (the 'other' line) and shares it owns. now = true adds the month still in progress.
export function accounts(S, f, now) {
  const one = (m, p) => ({ s: (m.sales || 0) + (m.export || 0), p: p - (m.other || 0), o: -Math.min(0, (m.cogs || 0) + (m.wages || 0) + (m.rent || 0) + (m.ads || 0) + (m.power || 0) + (m.interest || 0)) });
  const a = f.hist.slice(now ? -11 : -12).map(m => one(m, m.profit)); if (now) a.push(one(f.m, profit(f)));
  const n = a.length, base = { eq: f.eq - f.inv, debt: debt(S, f.id), cash: bal(S, f.id) }; if (!n) return { n, sales: 0, profit: 0, out: 0, grow: 0, sd: 0, ...base };
  let ws = 0, wp = 0, wt = 0, o = 0, sq = 0; a.forEach((m, i) => { const w = .93 ** (n - 1 - i); ws += w * m.s; wp += w * m.p; wt += w; o += m.o; }); const mp = wp / wt; for (const m of a) sq += (m.p - mp) ** 2;
  const h = n >> 1; let g = 0; if (h >= 2) { let p = 0, q = 0; for (let i = 0; i < h; i++) { p += a[n - 2 * h + i].s; q += a[n - h + i].s; } g = p > 0 && q > 0 ? clamp(Math.log(q / p) * 12 / h, -1, 1.2) * Math.min(1, n / 12) : 0; }
  return { n, sales: ws / wt * 12, profit: mp * 12, out: o / n, grow: g, sd: Math.sqrt(sq / n) * 12, ...base };
}
// Value = a year's profit times a fair multiple, leaning on book value while the record is short. The multiple is 1 / (return wanted - growth),
// the textbook growth formula, where the return wanted is the policy rate plus a premium for risk.
export function appraise(S, a) {
  const r = S.bank.rate + K.prem + K.small * clamp(1 - a.eq / 30000000, 0, 1) + K.geared * clamp(a.debt / Math.max(1, a.eq + a.debt), 0, 1) + K.shaky * clamp(a.sd / Math.max(1, Math.abs(a.profit)) / 2, 0, 1);
  const g = clamp(K.growBase + K.growPart * a.grow, -.015, .045), mult = clamp((1 + g) / (r - g), K.multLo, K.multHi), w = .8 * clamp(a.n / 12, .2, 1);
  const byProfit = a.profit > 0 ? a.profit * mult : a.profit * 3, byBook = a.eq * .9; let total = w * byProfit + (1 - w) * byBook;
  const floor = Math.max(.45 * a.eq, a.grow > .2 ? .22 * a.sales : .08 * a.sales, 100000), kept = total < floor; if (kept) total = floor;
  return { total: Math.round(total), mult: +mult.toFixed(2), want: +r.toFixed(4), growth: +g.toFixed(4), byProfit: Math.round(byProfit), byBook: Math.round(byBook), lean: +w.toFixed(2), floor: kept };
}
const owns = (S, id) => { let v = 0; const h = S.ex.hold[id]; if (h) for (const k in h) v += h[k] * (S.ex.px[k] || 0); return v; };
const yearDiv = c => c ? c.yr.reduce((a, b) => a + b, 0) : 0;         // dividends per share over the last four quarters, in cents
export function value(S, firm, { inside = false } = {}) {
  const f = S.firms[typeof firm === 'string' ? firm : firm?.id]; if (!f || !f.alive) return null; const c = S.ex.co[f.id], a = inside || !f.listed || !c?.pub ? accounts(S, f) : c.pub, v = appraise(S, a), own = owns(S, f.id);
  const total = v.total + own, px = S.ex.px[f.id] || null, $ = x => '$' + Math.round(x / 100).toLocaleString('en-US');
  return { ...v, total, own, each: Math.round(total / f.shares), price: px, market: px ? px * f.shares : null, pe: px && a.profit > 0 ? +(px * f.shares / a.profit).toFixed(1) : null, yield: px ? +(yearDiv(c) / px).toFixed(4) : 0, profit: Math.round(a.profit), sales: Math.round(a.sales), eq: a.eq, debt: a.debt, months: a.n,
    words: [`Profit of about ${$(a.profit)} a year on sales of ${$(a.sales)}.`, a.profit > 0 ? `A fair multiple is ${v.mult.toFixed(1)}: investors want ${(v.want * 100).toFixed(1)}% a year and expect ${(v.growth * 100).toFixed(1)}% growth.` : 'It is losing money, which counts against it.', `What it owns, less what it owes, is ${$(a.eq)}.`, v.floor ? 'The price rests on what could be got by selling it off.' : `Profit counts for ${Math.round(v.lean * 100)}% of the answer and what it owns for the rest.`, ...(own ? [`It also holds ${$(own)} of other companies' shares.`] : [])] };
}
// What outsiders may see: the last quarterly results, not this month's private books.
export const published = (S, firm) => { const c = S.ex.co[firm]; return c?.pub ? { ...c.pub } : null; };

// ---------- the weekly auction ----------
// Orders: { who, buy, n, l: limit, q: queue number, o: the player's own order if it is one }
function clear(S, f, orders) {
  const id = f.id, last = S.ex.px[id], lo = Math.max(1, Math.ceil(last * (1 - K.halt))), hi = Math.max(lo + 1, Math.floor(last * (1 + K.halt))), duty = num(S.council.tax.shares, 0, .1), load = 1 + K.fee + duty;
  const B = [], A = [], room = {};
  for (const o of orders) {                     // nobody can bid money or offer shares they do not have
    o.n = Math.floor(o.n); if (!(o.n > 0) || !(o.l >= 1)) continue; const L = Math.round(o.l);
    if (o.buy) { if (L < lo) continue; o.p = Math.min(L, hi); if (!outside(o.who)) { const k = 'b' + o.who, free = room[k] ?? bal(S, o.who); o.n = Math.min(o.n, Math.floor((free - 2) / (o.p * load))); if (!(o.n > 0)) continue; room[k] = free - Math.ceil(o.n * o.p * load) - 2; } B.push(o); }
    else { if (L > hi) continue; o.p = Math.max(L, lo); const k = 's' + o.who, free = room[k] ?? held(S, o.who, id); o.n = Math.min(o.n, free); if (!(o.n > 0)) continue; room[k] = free - o.n; A.push(o); }
  }
  B.sort((a, b) => b.p - a.p || a.q - b.q); A.sort((a, b) => a.p - b.p || a.q - b.q);
  let i = 0, j = 0, rb = B[0]?.n || 0, ra = A[0]?.n || 0, vol = 0, pb = 0, pa = 0;
  while (i < B.length && j < A.length && B[i].p >= A[j].p) { const m = Math.min(rb, ra); vol += m; pb = B[i].p; pa = A[j].p; rb -= m; ra -= m; if (!rb) rb = B[++i]?.n || 0; if (!ra) ra = A[++j]?.n || 0; }
  // Any price in this range trades the same number of shares; take the one nearest the last price.
  const from = Math.max(pa, B[i]?.p ?? 0), to = Math.min(pb, A[j]?.p ?? 1e12), px = vol ? clamp(last, Math.min(from, to), Math.max(from, to)) : Math.max(1, Math.min(Math.max(last, B[0]?.p ?? 0), A[0]?.p ?? 1e12));   // no trade: an old price outside today's quotes moves to the nearest one
  const deep = X => { const a = []; for (const o of X) { const k = o.n - (o.got || 0), z = a[a.length - 1]; if (!k) continue; if (z && z[0] === o.p) z[1] += k; else if (a.length < 8) a.push([o.p, k]); else break; } return a; };   // what is still waiting after the trades
  const book = { t: S.t, px, vol, want: B.reduce((a, o) => a + (o.p >= px ? o.n : 0), 0), offer: A.reduce((a, o) => a + (o.p <= px ? o.n : 0), 0) };
  let net = 0, left = vol; i = j = 0; rb = B[0]?.n || 0; ra = A[0]?.n || 0;
  while (left > 0) {
    const b = B[i], a = A[j], m = Math.min(rb, ra, left), c = m * px;
    if (b.who !== a.who) { if (deal(S, id, b.who, a.who, m, px) !== m) throw new Error('auction fell short'); const fee = Math.ceil(c * K.fee); charge(S, b.who, fee); charge(S, a.who, fee); if (duty && !outside(b.who)) { const z = S.firms[b.who], d = Math.floor(c * duty); if (z) spend(S, z, 'town', d, 'tax', 'tax:shares'); else pay(S, b.who, 'town', d, 'tax:shares'); } }
    b.got = (b.got || 0) + m; a.got = (a.got || 0) + m; if (b.who[0] === 'h') net += m; if (a.who[0] === 'h') net -= m;
    left -= m; rb -= m; ra -= m; if (!rb) rb = B[++i]?.n || 0; if (!ra) ra = A[++j]?.n || 0;
  }
  book.bids = deep(B); book.asks = deep(A); S.ex.px[id] = px; S.ex.books[id] = book; return { vol, net, last, px, halt: vol > 0 && (px === lo || px === hi) };
}

// ---------- who wants what this week ----------
function look(S, f) {                            // everything public about one company, worked out once a week
  const c = S.ex.co[f.id], px = S.ex.px[f.id], H = S.ex.hist[f.id], n = H.length, at = k => H[Math.max(0, n - 1 - k)]?.[2] || px, a = c.pub || accounts(S, f), own = owns(S, f.id), V = Math.max(1, (appraise(S, a).total + own) / f.shares), truth = Math.max(1, (appraise(S, accounts(S, f)).total + own) / f.shares);
  let v = 0; const m = Math.min(8, n - 1); for (let i = 0; i < m; i++) v += Math.log(H[n - 1 - i][2] / H[n - 2 - i][2]) ** 2; v = m > 1 ? Math.sqrt(v / m) : .03;
  const feel = Math.exp(c.x + S.ex.mood.x);
  return { f, c, px, V: V * feel, smart: Math.sqrt(V * truth) * feel, r1: Math.log(px / at(1)), r4: Math.log(px / at(4)), r12: Math.log(px / at(12)), vol: v, dy: yearDiv(c), good: clamp(.5 + .5 * (f.brand || 0) - .6 * clamp(a.debt / Math.max(1, a.debt + a.eq), 0, 1) + (a.profit > 0 ? .15 : -.3), 0, 1.2), orders: [] };
}
function funds(S, X) {
  const { f, px } = X, N = f.shares, q = () => rnd(S, 'exchange'), add = (who, buy, n, l) => { n = Math.round(n); if (n > 0) X.orders.push({ who, buy, n, l: Math.max(1, l), q: q() }); };
  { // The market maker quotes around a blend of the last price and value, wider when prices are jumpy, and leans against its own pile of shares.
    const have = held(S, 'w:gale', f.id), want = N * .08, gap = .009 + .45 * X.vol, mid = px * Math.exp(.8 * Math.log(X.V / px)) * (1 - gap * 1.5 * clamp((have - want) / want, -1, 1.5)); for (let k = 0; k < 5; k++) { const z = N * (.003 + .002 * k); add('w:gale', 1, have < want * 3 ? z : 0, mid * (1 - gap * (.6 + k))); add('w:gale', 0, Math.min(z, have / 5), mid * (1 + gap * (.6 + k))); } }
  if (chance(S, .55, 'exchange')) { const e = Math.exp(.07 * traitN('harbour' + f.id, S.t / 6 | 0)) * (.9 + .16 * X.good), have = held(S, 'w:harbour', f.id); if (have < N * .25 * X.good) add('w:harbour', 1, N * .006 * (.5 + q()), X.V * e * .95); add('w:harbour', 0, Math.min(have, N * .006), X.V * e * 1.13); }
  { const e = X.smart * Math.exp(.05 * traitN('quick' + f.id, S.t / 2 | 0)), have = held(S, 'w:quick', f.id), d = Math.log(e / px); if (d > .03 && have < N * .15) add('w:quick', 1, N * clamp(d * .12, 0, .018), e * .975); if (d < -.03) add('w:quick', 0, Math.min(have, N * clamp(-d * .2, 0, .03)), e * 1.025); }
  { const have = held(S, 'w:funds', f.id); if (have > N * .25) add('w:funds', 0, Math.min(have - N * .25, N * .004), X.V * 1.03); else if (have) add('w:funds', 0, Math.min(have, N * .01), X.V * 1.3); if (px < X.V * .8) add('w:funds', 1, N * .004, X.V * .82); }
  const cr = S.firms.CR; if (cr?.alive && f.kind === 'player') { const have = held(S, 'CR', f.id); if (have < N * K.crStake && chance(S, .15, 'exchange') && canPay(S, cr) > 400000) add('CR', 1, Math.min(N * .01, canPay(S, cr) * .15 / px), Math.min(px * 1.02, X.V * 1.05)); else if (have && px > X.V * 1.25) add('CR', 0, have, px * .99); }
}
function residents(S, L) {
  const T = S.t / 6 | 0, hold = S.ex.hold, n = L.length, R = () => rnd(S, 'exchange'); let hot = L[0], cold = L[0]; for (const X of L) { if (X.c.talk > hot.c.talk) hot = X; if (X.c.talk < cold.c.talk) cold = X; }
  const by = {}; for (const X of L) by[X.f.id] = X;
  for (const h of S.hh) {
    if (h.invest === 'none') continue; if (R() > K.act) continue; const H = hold[h.id], wage = Math.max(h.incAvg || 0, 120000), cash = bal(S, h.id), free = cash - wage * K.buffer[h.invest];
    const buy = (X, l, part) => { if (free < 10000) return; const mine = (H?.[X.f.id] || 0) * X.px, most = (cash + mine) * .35 - mine, k = Math.floor(Math.min(free * part, most) / l); if (k > 0) X.orders.push({ who: h.id, buy: 1, n: k, l, q: R() }); };
    const sell = (X, l, part) => { const k = H?.[X.f.id]; if (k) X.orders.push({ who: h.id, buy: 0, n: Math.ceil(k * part), l: Math.max(1, l), q: R() }); };
    if (H && cash < wage * .6) { for (const k in H) if (by[k]) { sell(by[k], by[k].px * .96, .5); break; } continue; }        // short of cash: something has to go
    const X = L[Math.floor(R() * n)];
    if (h.invest === 'value') { const mine = X.V * Math.exp(K.err * traitN(h.id + X.f.id, T)); if (H?.[X.f.id] && R() < .5) sell(X, mine * 1.1, .35); else buy(X, mine * .94, .3); }
    else if (h.invest === 'income') { const y = S.bank.rate + .012 + .02 * trait(h.id, 3), mine = Math.min(X.dy / y, X.V * 1.25); if (H?.[X.f.id] && X.px > mine * 1.15) sell(X, Math.max(mine * 1.15, X.px * .97), .4); else if (X.dy > 0) buy(X, mine * .97, .3); }
    else if (h.invest === 'trend') { const s = .6 * X.r4 + .24 * X.r12 + .01 * (R() - .5); if (s > .03 && X.px < X.V * 1.5) buy(X, X.px * (1 + Math.min(.05, s * .4)), .4); else if (s < -.02) sell(X, X.px * (1 - Math.min(.07, -s * .5)), .7); }
    else if (h.invest === 'gossip') { if (hot.c.talk > .05 && hot.px < hot.V * 1.5) buy(hot, hot.px * 1.03, .35); if (cold.c.talk < -.05) sell(cold, cold.px * .96, .6); }
    else { let scared = null; if (H) for (const k in H) if (by[k] && (by[k].r1 < -.07 || by[k].r4 < -.16)) { scared = by[k]; break; } if (scared) sell(scared, scared.px * .86, 1); else if (X.r12 > 0 && X.r1 > -.02 && R() < .5) buy(X, X.px * 1.01, .25); }
  }
}

// orders come from the players; D (the whole decision record) is optional and brings buybacks.
export function session(S, w, orders, D) {
  const x = S.ex; if (w === 0) adopt(S); const list = clean(S, orders, w); for (const o of list) if (o.side === 'bid') S.last['bid' + side(o.who)] = bid(S, { who: o.who, firm: o.firm, price: o.limit });
  const L = []; for (const id in S.firms) { const f = S.firms[id]; if (f.listed && f.alive) L.push(f); } if (!L.length) { x.rest = []; return; }
  // Mood of the whole market, and news about each company: small most weeks, rough weeks come in clusters, and now and then a big story.
  const step = (v, kick) => clamp(K.volKeep * v + (1 - K.volKeep) + K.volKick * kick, .45, 3.2), gs = norm(S, 0, 1, 'exchange'); x.mood.x = clamp(x.mood.x * .985 + K.moodVol * x.mood.v * gs + .002 * (S.world.cycle || 0), -.35, .35); x.mood.v = step(x.mood.v, (gs * gs - 1) * .35);
  const V = L.map(f => { const c = x.co[f.id], g = norm(S, 0, 1, 'exchange'); let d = K.news * c.v * g; if (chance(S, K.jump, 'exchange')) { const j = (rnd(S, 'exchange') < .55 ? -1 : 1) * K.jumpSize * (.6 + rnd(S, 'exchange')); d += j; say(S, 'shares', j > 0 ? `There is talk of good things at ${f.name}.` : `There are worries about ${f.name}.`, { firm: f.id }); } c.x = clamp(c.x * K.newsKeep + d, -.6, .6); c.v = step(c.v, (g * g - 1) * .35); return look(S, f); });
  for (const X of V) funds(S, X); residents(S, V);
  const mine = x.rest.concat(list.filter(o => o.side !== 'bid')); x.rest = []; const by = {}; for (const X of V) by[X.f.id] = X;
  for (const o of mine) { const X = by[o.firm]; if (X) X.orders.push({ who: o.who, buy: o.side === 'buy' ? 1 : 0, n: o.n, l: o.limit, q: o.old ? -1e6 + o.id : rnd(S, 'exchange'), o }); }
  for (const k of ['A', 'B']) { const c = num(D?.[k]?.buyback, 0, 1e12), X = by[k]; if (c > 0 && X) { const n = Math.floor(Math.min(c / 4, canPay(S, X.f) / 2) / (X.px * 1.02)); if (n > 0) X.orders.push({ who: k, buy: 1, n, l: X.px * 1.02, q: .5 }); } }
  let was = 0, is = 0;
  for (const X of V) {
    const id = X.f.id, N = X.f.shares; wash(S, X, w); const r = clear(S, X.f, X.orders), c = X.c; was += r.last * N; is += r.px * N;
    c.talk = clamp(.5 * c.talk + .3 * clamp(r.net / (N * .004), -1, 1) + .8 * Math.log(r.px / r.last), -1, 1); const H = x.hist[id]; H.push([S.t, w, r.px, r.vol]); if (H.length > 240) H.shift(); if (r.halt) say(S, 'shares', `Trading in ${X.f.name} was halted for the week at ${money(r.px)}.`, { firm: id });
    for (const o of X.orders) if (o.o) { const n = o.got || 0; if (n) x.deals.push({ t: S.t, w, who: o.who, firm: id, n: o.buy ? n : -n, px: r.px, vol: r.vol }); if (o.o.keep && n < o.o.n) x.rest.push({ ...o.o, n: o.o.n - n, old: 1 }); else if (!n) S.last.unfilled = (S.last.unfilled || 0) + 1; }
  }
  x.index = +(x.index * is / was).toFixed(3); x.ihist.push([S.t, w, x.index]); if (x.ihist.length > 240) x.ihist.shift();
  const old = S.t * 4 + w - 16; if (x.deals.length) x.deals = x.deals.filter(d => d.t * 4 + d.w > old); patrol(S, w, by);
}
// Players' orders arrive from a browser, so nothing in them is trusted.
function clean(S, orders, w) {
  if (!Array.isArray(orders)) return []; const a = [];
  for (const o of orders.slice(0, 200)) {
    if (!o || typeof o !== 'object' || !isP(o.who) || typeof o.firm !== 'string' || !has(S.firms, o.firm) || !['buy', 'sell', 'bid'].includes(o.side) || o.who === o.firm) continue; const wk = ok(o.week) ? clamp(Math.floor(o.week), 0, 3) : 0; if (wk !== w) continue;
    const f = S.firms[o.firm], limit = Math.round(num(o.limit, 0, 1e9)), base = { who: o.who, firm: o.firm, side: o.side, limit }; if (limit < 1) continue; if (o.side === 'bid') { a.push(base); continue; }
    let n = Math.floor(num(o.n, 0, 1e12)); if (o.side === 'sell') { n = Math.min(n, held(S, o.who, o.firm)); if (o.who === 'p' + o.firm) n = Math.min(n, held(S, o.who, o.firm) - Math.ceil(f.shares * K.founderMin)); } if (n > 0) a.push({ ...base, n, keep: !!o.keep, id: S.ex.seq++ });
  }
  return a;
}

// ---------- the watch on the market ----------
// Each flag carries the numbers, so a case can be argued for and against in court. Being flagged is not the same as being guilty.
function flag(S, kind, who, firm, text, facts) { const x = S.ex; if (x.flags.some(g => g.kind === kind && g.by === side(who) && g.firm === firm && S.t - g.t < 4)) return; x.flags.push({ id: 'g' + S.n++, t: S.t, kind, who, by: side(who), firm, text, facts }); if (x.flags.length > 60) x.flags.shift(); say(S, 'court', text, { firm, who: side(who) }); }
// The same person on both sides of a trade makes a price out of nothing. Their buying order is cancelled.
function wash(S, X, w) { const mine = X.orders.filter(o => isP(o.who)); if (mine.length < 2) return; const tot = a => a.reduce((z, o) => z + o.n, 0); for (const s of ['A', 'B']) { const b = mine.filter(o => o.buy && side(o.who) === s), a = mine.filter(o => !o.buy && side(o.who) === s); if (!b.length || !a.length) continue; const hi = Math.max(...b.map(o => o.l)), lo = Math.min(...a.map(o => o.l)); if (hi < lo) continue; X.orders = X.orders.filter(o => !b.includes(o)); flag(S, 'wash', b[0].who, X.f.id, `Somebody tried to sell shares in ${X.f.name} to themselves.`, { buyer: b[0].who, seller: a[0].who, n: Math.min(tot(b), tot(a)), bid: Math.round(hi), ask: Math.round(lo), week: w }); } }
// Remember the price when something is announced; two weeks later, see who had traded just before it.
function announce(S, firm, kind, who) { if (S.ex.px[firm]) S.ex.watch.push({ firm, kind, who: who || side(firm), t: S.t, px: S.ex.px[firm], due: S.t * 4 + 5 }); }
function patrol(S, w, by) {
  const x = S.ex, now = S.t * 4 + w, keep = [];
  for (const a of x.watch) { if (now < a.due) { keep.push(a); continue; } const X = by[a.firm]; if (!X || !a.who) continue; const up = Math.log(x.px[a.firm] / a.px); let n = 0, c = 0; for (const d of x.deals) { const k = d.t * 4 + d.w; if (d.firm === a.firm && side(d.who) === a.who && k < a.t * 4 + 4 && k >= a.t * 4 - 2) { n += d.n; c += d.n * d.px; } } const gain = n * x.px[a.firm] - c; if (n && Math.sign(n) === Math.sign(up) && Math.abs(up) > .05 && gain > 20000) flag(S, 'insider', 'p' + a.who, a.firm, `Somebody ${n > 0 ? 'bought' : 'sold'} ${Math.abs(n)} shares in ${X.f.name} just before the news came out.`, { traded: n, average: Math.round(c / n), news: a.kind, before: a.px, after: x.px[a.firm], better: Math.round(gain) }); }
  x.watch = keep; if (!x.deals.length) return;
  for (const s of ['A', 'B']) for (const id in by) {
    let b = 0, sold = 0, vol = 0, first = 0, lo = 0, top = 0, weeks = 0; for (const d of x.deals) if (d.firm === id && side(d.who) === s) { if (d.n > 0) { b += d.n; vol += d.vol; weeks++; if (!first) first = d.t * 4 + d.w; } else if (b) sold -= d.n; } if (!b) continue;
    for (const h of x.hist[id]) { const k = h[0] * 4 + h[1]; if (k === first - 1) lo = h[2]; if (k >= first) top = Math.max(top, h[2]); } const f = by[id].f, rise = lo ? top / lo - 1 : 0, part = vol ? b / vol : 0;
    if (weeks >= 2 && part > .3 && rise > .12 && sold > b * .5) flag(S, 'pump', 'p' + s, id, `The price of ${f.name} went up while one person bought, and that person then sold.`, { bought: b, sold, partOfTrading: +part.toFixed(2), from: lo, to: top, rise: +rise.toFixed(3), weeks });
    const have = held(S, 'p' + s, id) + (id === s ? 0 : held(S, s, id)), loose = f.shares - held(S, 'w:funds', id) - held(S, 'w:cr', id) - (f.kind === 'player' && id !== s ? held(S, 'p' + id, id) : 0); if (id !== s && !f.ctrl && have > loose * .4 && b - sold > loose * .12) flag(S, 'corner', 'p' + s, id, `One person now holds ${Math.round(have / loose * 100)}% of the ${f.name} shares that can be bought.`, { holds: have, loose, lately: b - sold });
  }
  const g = {}; for (const d of x.deals) { const z = (g[d.firm] ||= { A: [0, 0, 0], B: [0, 0, 0] })[side(d.who)]; if (!z) continue; z[0] += Math.abs(d.n); z[1] += d.n; z[2]++; } for (const k in g) { const { A, B } = g[k]; if (by[k] && A[2] > 2 && B[2] > 2 && Math.abs(A[1]) < A[0] * .2 && Math.abs(B[1]) < B[0] * .2) flag(S, 'matched', 'pA', k, `The same ${by[k].f.name} shares seem to be going round and round between two people.`, { A: A[0], B: B[0], weeks: Math.min(A[2], B[2]) }); }
}

// ---------- listing, issues, splits ----------
export const isOpen = S => S.ex.on || S.hh.length >= K.openAt;
export function canList(S, firm) { const f = has(S.firms, firm) ? S.firms[firm] : null; if (!f || !f.alive) return { ok: false, why: ['There is no such company.'] }; const a = accounts(S, f), why = []; if (!isOpen(S)) why.push(`The exchange opens when the town has ${K.openAt} households.`); if (f.listed) { if (S.t - S.ex.co[firm].last < K.issueGap) why.push(`It sold shares less than ${K.issueGap} months ago.`); } else { if (a.n < K.minMonths) why.push(`It needs ${K.minMonths} months of accounts and has ${a.n}.`); if (a.sales < K.minSales) why.push(`It needs yearly sales of $${K.minSales / 100}.`); } if (a.eq < K.minEq) why.push(`It must be worth at least $${K.minEq / 100} after debts.`); return { ok: !why.length, why }; }
// Everybody's private offer for the new shares, highest first.
function soundings(S, f, n, each) { const a = [], id = f.id, T = S.t / 6 | 0; for (const h of S.hh) { if (h.invest === 'none') continue; const free = bal(S, h.id) - Math.max(h.incAvg || 0, 120000) * K.buffer[h.invest] * .8; if (free < 15000) continue; const e = { value: .99, income: .93, trend: 1.06, gossip: 1.08, panic: .9 }[h.invest] * Math.exp(.16 * traitN(h.id + id, T)), l = each * e; a.push({ who: h.id, l, n: Math.floor(free * .4 / (l * (1 + K.fee))) }); } const good = .9 + .15 * (f.brand || 0); a.push({ who: 'w:harbour', l: each * good * 1.02, n: Math.ceil(n * .25) }, { who: 'w:quick', l: each * .97, n: Math.ceil(n * .25) }, { who: 'w:harbour', l: each * good * .93, n: Math.ceil(n * .4) }, { who: 'w:gale', l: each * .9, n: Math.ceil(n * .4) }, { who: 'w:quick', l: each * .84, n: Math.ceil(n * .6) }, { who: 'w:funds', l: each * .74, n: Math.ceil(n * .8) }); return a.filter(o => o.n > 0).sort((p, q) => q.l - p.l || (p.who < q.who ? -1 : 1)); }
// Sells shares to the public. First time: a listing. Later: an issue. o = { sell: new shares, old: the present owners' shares, min: lowest price in cents, force }
// Share numbers and the lowest price are in today's shares. If the company splits its shares on the way in, they are converted with it.
export function list(S, firm, o = {}) {
  const id = typeof firm === 'string' ? firm : firm?.id, f = has(S.firms, id) ? S.firms[id] : null; if (!f || !f.alive) return { ok: false, why: ['There is no such company.'] }; adopt(S); const c = S.ex.co[id], first = !f.listed, can = canList(S, id); if (!can.ok && !o.force) return can;
  if (first) { const e = value(S, id, { inside: true }).total / f.shares; if (e > 6000) { const k = clamp(Math.round(e / 2000), 2, 50); if (split(S, id, k, true)) o = { ...o, sell: ok(o.sell) ? o.sell * k : o.sell, old: ok(o.old) ? o.old * k : o.old, min: ok(o.min) ? o.min / k : o.min }; } }
  const src = f.kind === 'player' ? 'p' + id : holders(S, id)[0].who, fresh = Math.floor(num(o.sell, 0, first ? f.shares * 1.5 : f.shares * K.issueMax)), old = first ? Math.floor(num(o.old, 0, Math.max(0, f.kind === 'player' ? held(S, src, id) - f.shares * .5 : held(S, src, id) * .7))) : 0, n = fresh + old; if (n < f.shares * (first ? K.minFloat : .02)) return { ok: false, why: [first ? `At least ${Math.round(K.minFloat * 100)}% of the company has to be on sale, or one buyer could set the price.` : 'Too few shares to be worth the paperwork.'] };
  const a = accounts(S, f), v = (appraise(S, a).total + owns(S, id)) / f.shares, each = first ? v : Math.min(S.ex.px[id], v * 1.4), book = soundings(S, f, n, each); let sum = 0, top = 0; for (const b of book) { sum += b.n; if (sum >= n * 1.15) { top = b.l; break; } }
  const min = Math.round(num(o.min, 0, 1e9)), disc = first ? K.ipoDisc[0] + (K.ipoDisc[1] - K.ipoDisc[0]) * rnd(S, 'exchange') : K.issueDisc * (1 + n / f.shares), px = Math.max(1, Math.round(Math.min(top, first ? each * 1.05 : S.ex.px[id]) * (1 - disc))), fail = why => { spendBank(S, f, 50000, 'fees', 'fees:listing'); c.last = S.t; say(S, 'shares', `${f.name} went looking for investors and came home without them.`, { firm: id }); return { ok: false, why: [why], offered: px }; };
  if (!top) return fail('Not enough people wanted the shares at any sensible price.'); if (px < min) return fail(`Investors would only pay ${money(px)} a share.`);
  // Everyone who bid at least the price gets the same fraction of what they asked for; the biggest fund takes the crumbs.
  const win = book.filter(b => b.l >= px), all = win.reduce((z, b) => z + b.n, 0), got = {}; let left = n; for (const b of win) { const k = Math.min(left, Math.floor(b.n * Math.min(1, n / all))); if (k > 0) { got[b.who] = (got[b.who] || 0) + k; left -= k; } } if (left > 0) got['w:harbour'] = (got['w:harbour'] || 0) + left;
  let rest = old, made = 0, sold = 0; const was = f.shares; for (const who in got) { let k = got[who]; if (rest > 0 && who !== src) { const z = deal(S, id, who, src, Math.min(k, rest), px); rest -= z; sold += z; k -= z; } const y = k > 0 && made < fresh ? deal(S, id, who, id, Math.min(k, fresh - made), px) : 0; made += y; sold += y; }
  spendBank(S, f, Math.round(sold * px * K.ipoFee) + (first ? 100000 : 30000), 'fees', 'fees:listing'); c.last = S.t; const after = accounts(S, f);
  if (first) { f.listed = true; c.at = S.t; c.pub = tell(S, after); c.x = norm(S, 0, K.ipoMood, 'exchange'); S.ex.px[id] = px; S.ex.hist[id] = [[S.t, 3, px, sold]]; S.ex.on = true; say(S, 'shares', `${f.name} is now on the exchange at ${money(px)} a share.`, { firm: id }); }
  else { S.ex.px[id] = Math.max(1, Math.round((S.ex.px[id] * was + px * made) / (was + made))); const { n: m, sales, profit: p, grow, sd } = c.pub; c.pub = tell(S, { ...after, n: m, sales, profit: p, grow, sd }); announce(S, id, 'issue'); say(S, 'shares', `${f.name} sold ${sold} new shares at ${money(px)}.`, { firm: id }); }
  return { ok: true, price: px, sold, raised: made * px, asked: +(all / n).toFixed(2), part: +(sold / f.shares).toFixed(3), takers: win.length };
}
const tell = (S, a) => { const o = { t: S.t }; for (const k in a) if (k !== 't') o[k] = Math.abs(a[k]) > 50 ? Math.round(a[k]) : a[k]; return o; };
// Each share becomes k shares. Nobody is richer; the price just gets easier to say.
export function split(S, firm, k, quiet) { k = Math.floor(num(k, 1, 100)); const f = has(S.firms, firm) ? S.firms[firm] : null, x = S.ex; if (!f || k < 2 || f.shares * k > 1e9) return false; for (const w in x.hold) if (x.hold[w][firm]) x.hold[w][firm] *= k; f.shares *= k; if (x.px[firm]) { x.px[firm] = Math.max(1, Math.round(x.px[firm] / k)); for (const h of x.hist[firm]) { h[2] = Math.max(1, Math.round(h[2] / k)); h[3] *= k; } } const c = x.co[firm]; c.yr = c.yr.map(d => d / k); c.now /= k; for (const d of x.deals) if (d.firm === firm) { d.n *= k; d.px /= k; d.vol *= k; } for (const a of x.watch) if (a.firm === firm) a.px /= k; for (const o of x.rest) if (o.firm === firm) { o.n *= k; o.limit = Math.max(1, Math.round(o.limit / k)); } if (!quiet) say(S, 'shares', `Every ${f.name} share is now ${k} shares.`, { firm }); return true; }

// ---------- paying owners ----------
// What can be taken out safely: a month and a half of bills stays in the bank.
export function canPay(S, f) { const a = accounts(S, f), m = -((f.m.wages || 0) + (f.m.cogs || 0) + (f.m.rent || 0)); return Math.max(0, Math.floor(bal(S, f.id) - 1.5 * Math.max(a.out, m, 0))); }
// Dividends may only come out of profits made since the start and not yet paid out. (f.eq - f.cap is all profit ever made.)
export const canShare = (S, f) => Math.max(0, Math.min(canPay(S, f), f.eq - f.cap - (S.ex.co[f.id]?.paid || 0)));
function share(S, f, total, tag = 'dividend') {
  let out = 0; const N = f.shares, rate = num(S.council.tax.income, 0, .9) * K.divTax; if (!(N > 0)) return 0;
  for (const w of Object.keys(S.ex.hold)) { const n = S.ex.hold[w][f.id]; if (!n) continue; const p = payout(S, f, w, Math.floor(total * n / N), tag); out += p; if (counted(S, w)) gains(S, w).div += p; if (!outside(w) && !S.firms[w]) pay(S, w, 'town', Math.floor(p * rate), 'tax:dividend'); }
  S.ex.co[f.id].paid += out; return out;
}

export function close(S, D = {}) {
  const x = S.ex; adopt(S);
  for (const k of ['A', 'B']) {
    const f = S.firms[k], d = D?.[k]; if (!f || !f.alive) continue; const c = x.co[k];
    if (d && ok(d.founderPay)) c.pay = Math.round(num(d.founderPay, 0, 5000000)); if (c.pay) { const p = spend(S, f, 'p' + k, Math.min(c.pay, canPay(S, f)), 'founder', 'wage:founder'); pay(S, 'p' + k, 'town', Math.floor(p * num(S.council.tax.income, 0, .9)), 'tax:income'); }
    if (!d || typeof d !== 'object') continue; if (d.split) split(S, k, d.split);
    if (ok(d.dividend) && d.dividend > 0) { const may = canShare(S, f), N = f.shares, p = share(S, f, Math.min(Math.round(d.dividend), may)); c.now += p / N; S.last['dividend' + k] = { want: Math.round(d.dividend), paid: p, may }; if (p) { announce(S, k, 'dividend'); say(S, 'shares', `${f.name} paid its owners ${money(p)}.`, { firm: k }); } }
    if (d.list && typeof d.list === 'object') S.last['list' + k] = list(S, k, { sell: d.list.sell, old: d.list.old, min: d.list.min });
    if (d.bid && typeof d.bid === 'object') S.last['bid' + k] = bid(S, { who: d.bid.who === 'p' + k ? 'p' + k : k, firm: d.bid.firm, price: d.bid.price });
  }
  if (S.t % 3 === 0) quarter(S);
  // Local companies come to market one at a time once the exchange is open.
  if (isOpen(S)) { if (!x.on) { x.on = true; say(S, 'shares', 'The exchange opened its doors. There is a bell, and everybody wanted to ring it.'); } let best = null, top = 0; for (const id in S.firms) { const f = S.firms[id]; if (f.listed || !f.alive || f.kind === 'player' || f.ctrl || S.t - x.co[id].last < 9 || !canList(S, id).ok) continue; const a = accounts(S, f), v = a.profit > 0 ? appraise(S, a).total : 0; if (v > top) { top = v; best = f; } } if (best) list(S, best.id, { old: best.shares * .3, sell: best.shares * .1 }); }
  for (const id in S.firms) { const f = S.firms[id]; if (!f.listed) continue; const c = x.co[id]; if (x.px[id] > 25000) split(S, id, Math.round(x.px[id] / 4000)); c.sick = f.eq < 0 || x.px[id] * f.shares < 1000000 ? c.sick + 1 : 0; if (c.sick >= 6 && f.kind !== 'player') leave(S, id, `${f.name} has left the exchange. It had become too small.`); }
  for (const w of Object.keys(x.hold)) if (w[0] === 'h' && S.acc[w] === undefined) for (const id of Object.keys(x.hold[w])) { const n = x.hold[w][id]; put(S, w, id, -n); put(S, 'w:gale', id, n); }     // a leaver nobody settled up with
}
// Results day, four times a year: accounts are published, investors change their minds, and dividends are declared.
function quarter(S) {
  for (const id in S.firms) {
    const f = S.firms[id]; if (!f.alive) continue; const c = S.ex.co[id], a = accounts(S, f, true);
    if (f.listed) { const was = c.pub?.profit ?? a.profit; if (c.pub) a.grow = .5 * a.grow + .5 * c.pub.grow; c.pub = tell(S, a); announce(S, id, 'results'); const d = (a.profit - was) / Math.max(1, Math.abs(was)); if (Math.abs(d) > .25) say(S, 'shares', d > 0 ? `${f.name} did better than people expected.` : `${f.name} did worse than people expected.`, { firm: id, profit: Math.round(a.profit) }); }
    let each = c.now || 0; c.now = 0;
    if (f.kind !== 'player' && (f.listed || f.ctrl)) {          // firms.js pays the owners of small private firms itself
      const goal = Math.max(0, a.profit / 4) * (K.payRatio[f.kind] ?? .5); c.div = Math.max(0, c.div + K.lintner * (goal - c.div)); if (a.profit <= 0) c.div *= .5; let give = Math.min(c.div, canShare(S, f));
      const idle = bal(S, id) - (f.listed ? 5 : 7) * a.out; if (a.n >= 6 && a.out > 0 && idle > 0) give = Math.max(give, Math.min(idle * .3, canShare(S, f)));      // owners don't leave cash lying about
      if (give >= f.shares * .05 && a.n >= 3) each += share(S, f, Math.floor(give)) / f.shares;
    }
    c.yr.push(+each.toFixed(4)); if (c.yr.length > 4) c.yr.shift();
  }
}
function leave(S, id, text) { const f = S.firms[id], px = Math.max(1, S.ex.px[id]); for (const w of Object.keys(S.ex.hold)) { const n = S.ex.hold[w][id]; if (n && !outside(w)) deal(S, id, 'w:funds', w, n, px); } f.listed = false; for (const k of ['px', 'books']) delete S.ex[k][id]; S.ex.rest = S.ex.rest.filter(o => o.firm !== id); say(S, 'shares', text, { firm: id }); }
// Somebody is leaving for good. An heir takes the shares as they are; otherwise they are sold in one lot, a little below the price. Returns the cents they got.
export function handover(S, who, heir) { const H = S.ex.hold[who]; if (!H) return 0; if (heir && heir !== who && S.acc[heir] !== undefined) { for (const id of Object.keys(H)) { const n = H[id]; put(S, who, id, -n); put(S, heir, id, n); } return 0; } let t = 0; for (const id of Object.keys(H)) { const n = H[id], f = S.firms[id]; if (!f || !f.alive) { put(S, who, id, -n); continue; } const px = Math.max(1, Math.floor((S.ex.px[id] || value(S, id).each) * .97)); t += deal(S, id, 'w:gale', who, n, px) * px; } return t; }

// ---------- takeovers ----------
// A public offer for every share at one price. It only goes through if the bidder ends up with more than half. Players' companies cannot be taken.
export function bid(S, { who, firm, price } = {}) {
  const f = typeof firm === 'string' && has(S.firms, firm) ? S.firms[firm] : null, no = (...why) => ({ ok: false, why }); if (!isP(who) || !f || !f.alive) return no('There is no such company.'); if (f.kind === 'player') return no('Founders keep control of their own companies.'); if (!K.bidKinds.includes(f.kind)) return no(`The town would not allow ${f.name} to be sold.`); if (f.ctrl) return no(`${f.name} already belongs to somebody.`);
  const c = S.ex.co[firm]; if (!c) return no('It has only just opened.'); if (S.t - c.bid < K.bidGap) return no('There was a bid not long ago. Give them time.'); price = Math.round(num(price, 0, 1e9)); if (price < 1) return no('That is not an offer.');
  const mine = held(S, who, firm), need = (f.shares - mine) * price; if (bal(S, who) < need) return no(`You would need ${money(need)} in the bank to make this offer.`);
  const v = Math.max(1, value(S, firm, { inside: !f.listed }).total / f.shares), px = S.ex.px[firm] || v, ask = w => w === 'w:cr' ? v * (f.eq < f.cap * .5 ? 1.6 : 2.6) : w[0] === 'h' ? Math.max(v, px) * 1.08 * (1 + .28 * trait(w + firm, 11)) : w === 'w:quick' ? Math.max(v, px) * 1.1 : Math.max(v * 1.2, px * 1.15);
  const others = holders(S, firm).filter(h => h.who !== who && !isP(h.who)), yes = others.filter(h => price >= ask(h.who)), part = (yes.reduce((a, h) => a + h.n, 0) + mine) / f.shares; c.bid = S.t;
  if (part <= .5) { c.x = clamp(c.x + .06, -.6, .6); say(S, 'shares', `An offer for ${f.name} was turned down.`, { firm, who: side(who) }); return { ok: false, why: [`Owners of ${Math.round(part * 100)}% said yes. You need more than half.`], part: +part.toFixed(3), premium: +(price / px - 1).toFixed(3) }; }
  if (f.listed) announce(S, firm, 'bid', side(who)); let paid = 0; for (const h of part >= .9 ? others : yes) paid += deal(S, firm, who, h.who, h.n, price) * price;
  f.ctrl = side(who); if (S.ex.px[firm]) S.ex.px[firm] = price; say(S, 'shares', `${f.name} has a new owner.`, { firm, who: side(who) }); if (f.listed && holders(S, firm).every(h => side(h.who) === f.ctrl)) { f.listed = false; delete S.ex.px[firm]; delete S.ex.books[firm]; } return { ok: true, part: +(held(S, who, firm) / f.shares).toFixed(3), paid, premium: +(price / px - 1).toFixed(3) };
}

// ---------- for the screen ----------
export function statement(S, who) { const H = S.ex.hold[who] || {}, rows = []; let total = 0, cost = 0; for (const id in H) { const f = S.firms[id]; if (!f) continue; const n = H[id], px = S.ex.px[id] || 0, v = n * (px || value(S, id)?.each || 0), c = S.ex.cost[who]?.[id] ?? null; total += v; cost += c || 0; rows.push({ firm: id, name: f.name, n, part: +(n / f.shares).toFixed(4), price: px || null, value: v, cost: c, gain: c === null ? null : v - c, listed: f.listed, yield: px ? +(yearDiv(S.ex.co[id]) / px).toFixed(4) : 0 }); } const g = S.ex.gain[who] || { real: 0, div: 0, fees: 0 }; return { who, cash: bal(S, who), shares: total, wealth: bal(S, who) + total, cost, unrealised: total - cost, realised: g.real, dividends: g.div, fees: g.fees, rows: rows.sort((a, b) => b.value - a.value) }; }
export const chart = (S, firm) => (S.ex.hist[firm] || []).map(([t, w, px, vol]) => ({ t: t + w / 4, px, vol }));
export const book = (S, firm) => S.ex.books[firm] || null;
export const resting = (S, who) => S.ex.rest.filter(o => o.who === who);
export const cancel = (S, id, who) => { S.ex.rest = S.ex.rest.filter(o => !(o.id === id && o.who === who)); };
export function market(S) { const a = []; for (const id in S.firms) { const f = S.firms[id]; if (!f.listed) continue; const H = S.ex.hist[id], px = S.ex.px[id], p = k => H[Math.max(0, H.length - 1 - k)][2], c = S.ex.co[id], e = c.pub?.profit || 0; a.push({ firm: id, name: f.name, px, week: +(px / p(1) - 1).toFixed(4), month: +(px / p(4) - 1).toFixed(4), year: +(px / p(48) - 1).toFixed(4), cap: px * f.shares, pe: e > 0 ? +(px * f.shares / e).toFixed(1) : null, yield: +(yearDiv(c) / px).toFixed(4), vol: H[H.length - 1][3] }); } return a.sort((x, y) => y.cap - x.cap); }
