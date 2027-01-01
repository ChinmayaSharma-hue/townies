// What residents buy. (Ranges quoted as "row n" are in docs/REAL.md.)
// Spending: a buffer-stock saver (Carroll). People spend a share of their usual income that falls as income rises, build up a cushion if
//   it is thin, and run down a small slice of whatever they have above it. So a windfall is mostly spent by the poor and mostly kept by the rich.
// Sharing it out: needs first (Stone-Geary floors), then shares that move with income (Engel's law, 'lux' in data.js).
// Choosing: for each category a logit choice over every product on sale, the import included. Nobody is average: income, fussiness, taste,
//   where they live and habit differ, so cheap and plain can win one street while fine and strange wins the next.
import { bal, pay } from './money.js';
import { earn, spend, stockOut } from './books.js';
import { homeOf, clamp } from './state.js';
import { rnd, norm } from './rng.js';
import { CATS, CK, BILLS } from './data.js';
import * as council from './council.js'; import * as bank from './bank.js'; import * as trade from './trade.js'; import * as world from './world.js';

export const K = {
  keep: .955, keepRich: .17, keepMin: .68, keepMax: 1.03, typY: 155000, // share of take-home spent at an ordinary income, and how it falls as income per adult rises (row 6)
  cushion: [.4, 2.4],                     // months of take-home people like to hold, from least to most thrifty
  draw: .055, drawBend: .35,              // the first spare month of savings is spent at about 5% a month; the more there is, the smaller the slice (rows 7, 8)
  build: .08, maxCut: .2,                 // speed of refilling a thin cushion (63% a year), and the biggest belt-tightening
  rate: .9,                               // each extra point of interest rate cuts spending by 0.9%
  typ: 90000,                             // ordinary monthly spending per adult, housing aside, in cents at starting prices
  price: [1.4, 3.5], priceRich: .3,       // price sensitivity from least to most thrifty. Unit elasticity is about -(1 + this x (1 - share)), near -2.6 on average (row 23)
  q: .08, qFuss: .2, qRich: .09,          // worth of one point of quality: for everyone, for fussy people, for the better off
  style: { food: .3, cafe: .55, clothes: 1.05, home: .9, care: .6, play: .9, gadget: .7, books: 1.05, treats: .65 },
  street: [.5, 16],                       // the pull of a shop on your own street, gone by this many map steps away
  far: { food: .012, cafe: .018, clothes: .007, home: .006, care: .008, play: .006, gadget: .004, books: .007, treats: .014 },   // per map step
  habit: .55, brand: .9, rep: 1.3, buzz: .27, local: .55, made: .25,
  fresh: { food: .1, cafe: .3, clothes: .45, home: .2, care: .2, play: .5, gadget: .45, books: .6, treats: .35 }, freshFor: 3.5,  // novelty, fading over months
  stale: .018, staleMax: .55,             // and slow boredom after the first year
  wait: .1,                               // ordering from another town means waiting for the train
  pull: .055,                             // how much a better choice makes a whole category grow
  visitors: 17000, guests: .0015, trip: 3800,   // households in the other three towns; share of them who come shopping in a month even with nothing built; what a visit spends, in cents
  dup: 1, near: [.35, 2.5, .05], other: .35,   // things that are nearly the same share the custom of one (path-size logit, Ben-Akiva): style, quality and price gaps that count as 'different', and how much of it applies between different shops
  weekly: { food: 1, cafe: 1, treats: 1 }, wantCap: 5, stretch: .75,
};
const W = CK.map(c => CATS[c]), CI = Object.fromEntries(CK.map((c, i) => [c, i])), N = CK.length, TAG = CK.map(c => 'shop:' + c);
const BK = Object.keys(BILLS), sumShare = CK.reduce((a, c) => a + CATS[c].share, 0) + BK.reduce((a, b) => a + BILLS[b].share, 0);
const num = h => +h.id.slice(1);
export const law = (S, kind, c, firm) => { const f = council.lawOn; if (!f) return 0; return Math.max((c && f(S, kind, c)) || 0, (firm && f(S, kind, firm)) || 0); };
export const effect = (S, k) => council.effect ? council.effect(S, k) : k.endsWith('*') ? 1 : 0;      // finished council buildings
const jolt = (S, kind, o) => world.shock?.(S, kind, o) ?? 1;
export const mk = S => (S.mk ||= { P: 1, pull: CK.map(() => 1), cat: {}, graves: [] });
export const qWorth = q => (q - 5) * (1 - .03 * (q - 5));
export function init(S) { mk(S); }

// One person's way of choosing, worked out from who they are.
export function buyer(S, h, rel) {
  const k = h.home ? homeOf(S, h.home) : null, r = clamp(rel - 1, -.7, 1.5);
  return { aq: K.q + K.qFuss * h.fuss + K.qRich * r, al: (K.price[0] + (K.price[1] - K.price[0]) * h.thrift) * (1 - K.priceRich * Math.tanh(r)), x: k ? k.x : 50, y: k ? k.y : 50, loc: h.local, t: h.taste };
}
const eqPeople = h => { let n = 0; for (const p of h.people) n += p.age < 18 ? .6 : 1; return n || 1; };
const rentOf = (S, h, due) => { let c = due[h.id] || 0; if (h.tenure === 'rent' && h.home) { const k = homeOf(S, h.home); if (k) c += k.rent; } return c; };
const loanDue = S => { const d = {}; for (const L of S.bank.loans) if (L.who.charCodeAt(0) === 104) d[L.who] = (d[L.who] || 0) + L.bal / Math.max(1, L.left) + L.bal * bank.rateOf(S, L) / 12; return d; };

// How much to spend this month, and on what. Returns cents: one number per category, then one per bill.
export function budget(S, h, due = loanDue(S)) {
  const m = mk(S), P = m.P, y = .7 * (h.incAvg || h.inc) + .3 * h.inc + (h.mem?.own || 0), cash = bal(S, h.id), rent = rentOf(S, h, due), eq = eqPeople(h);
  const month = Math.max(y, 60000 * P), cushion = (K.cushion[0] + (K.cushion[1] - K.cushion[0]) * h.thrift) * month, spare = cash - y - cushion;
  let C = y * clamp(K.keep - K.keepRich * Math.log(Math.max(.2, y / eq / (K.typY * P))), K.keepMin, K.keepMax);
  C += spare > 0 ? K.draw * spare / (1 + K.drawBend * spare / month) : Math.max(K.build * spare, -K.maxCut * y);
  C *= (1 - K.rate * (bank.felt(S) - .04)) * (1 + (h.mood - 60) * .0012);
  let need = 0; for (const c of W) need += c.floor * eq * P;
  const room = Math.max(0, cash - rent), low = Math.min(need * 1.25, room);
  const n = clamp(C - rent, low, Math.max(low, room * .97)), rel = n / eq / (K.typ * P), b = new Array(N + BK.length).fill(0);
  const cut = Math.min(1, n / (need * 1.25)), left = Math.max(0, n - need * cut); let w = 0; const ws = [];
  for (let i = 0; i < N; i++) { const c = W[i], x = Math.max(.004, c.share / sumShare - c.floor * .9 / K.typ) * Math.pow(clamp(rel, .25, 5), c.lux) * m.pull[i] * jolt(S, 'demand', { cat: CK[i] }); ws.push(x); w += x; }
  for (const k of BK) { const c = BILLS[k], x = c.share / sumShare * Math.pow(clamp(rel, .25, 5), c.lux) * (k === 'travel' ? jolt(S, 'travel', {}) : 1); ws.push(x); w += x; }
  for (let i = 0; i < b.length; i++) b[i] = Math.round((i < N ? W[i].floor * eq * P * cut : 0) + left * ws[i] / w);
  return { b, rel: +rel.toFixed(4), rent: Math.round(rent), n: Math.round(n) };
}

// Everything on sale in a category, with the parts of its appeal that are the same for everybody.
const same = (S, c, p, f) => { const age = Math.max(0, S.t - p.born); return Math.log(clamp(p.known, .01, 1)) + K.brand * (f.brand - .3) + K.rep * (p.rep - .5) + K.buzz * (p.buzz || 0) + K.fresh[c] * Math.exp(-age / K.freshFor) - Math.min(K.staleMax, K.stale * Math.max(0, age - 12)); };
export function shelf(S, c) {
  const i = CI[c], m = mk(S), P = m.P, a = [], ref = Math.log(W[i].base * P), banAll = law(S, 'ban', c), min = law(S, 'quality', c), far = K.far[c] * effect(S, 'reach*'), fond = effect(S, 'local*');
  for (const id in S.products) {
    const p = S.products[id]; if (p.cat !== c) continue; const imp = p.firm.charCodeAt(0) === 119 && p.firm.charCodeAt(1) === 58, f = imp ? null : S.firms[p.firm];
    if (banAll || (!imp && (!f || !f.alive || law(S, 'ban', null, f.id))) || p.q < min) continue;
    let price = p.price; const cap = imp ? 0 : law(S, 'cap', c, p.firm); if (cap) price = Math.max(1, Math.min(price, Math.round(cap > 20 ? cap : cap * W[i].base * P)));
    a.push({ p, f, imp, price, left: p.stock, sold: 0, got: 0, e: 0, lp: Math.log(price) - ref, q: qWorth(p.q), s: p.style, x: f ? f.x : 0, y: f ? f.y : 0, far: imp ? 0 : far, made: imp ? 0 : fond * (1 + K.made / K.local * p.local), k: imp ? K.wait + K.brand * .05 : same(S, c, p, f) });
  }
  crowd(a); return a;
}
// A second scarf just like the first does not bring in new people. Each product's pull is divided by how many near-copies stand beside it.
function crowd(a) { if (!K.dup) return; const [s, q, l] = K.near; for (const j of a) j.n = 1; for (let i = 0; i < a.length; i++) for (let m = i + 1; m < a.length; m++) { const x = a[i], y = a[m]; if (x.imp || y.imp) continue; const g = ((x.s[0] - y.s[0]) ** 2 + (x.s[1] - y.s[1]) ** 2 + (x.s[2] - y.s[2]) ** 2) / s + (x.q - y.q) ** 2 / q + (x.lp - y.lp) ** 2 / l; if (g > 5) continue; const e = Math.exp(-g) * (x.f === y.f ? 1 : K.other); x.n += e; y.n += e; } for (const j of a) j.k -= K.dup * Math.log(j.n); }
// How far the nearest shop of this company is: the main one or a branch.
const near = (j, x, y) => { let dx = j.x - x, dy = j.y - y, m = dx * dx + dy * dy; const b = j.f && j.f.branches; if (b) for (let i = 0; i < b.length; i++) { dx = b[i].x - x; dy = b[i].y - y; const q = dx * dx + dy * dy; if (q < m) m = q; } return Math.sqrt(m); };
const appeal = (B, j, sty, habit) => { const t = B.t, a = j.s[0] - t[0], b = j.s[1] - t[1], c = j.s[2] - t[2], d = a * a + b * b + c * c; let u = j.k + B.aq * j.q - B.al * j.lp - sty * (d > 3.2 ? 3.2 : d); if (!j.imp) { const w = near(j, B.x, B.y); u += K.local * B.loc * j.made - j.far * w + (w < K.street[1] ? K.street[0] * (1 - w / K.street[1]) : 0); } return j.p.id === habit ? u + K.habit : u; };

export function week(S, w) {
  const m = mk(S), due = w ? null : loanDue(S);
  if (!w) { let s = 0, n = 0; for (const c of CK) { const p = S.products['imp:' + c]; if (p) { m.p0 ||= {}; m.p0[c] ||= p.price - (p.tariff || 0); s += p.price / m.p0[c]; n++; } m.cat[c] = { spend: 0, here: 0, lost: 0, ls: 0, n: 0 }; } if (n) m.P = +(s / n).toFixed(5); }
  const sh = CK.map(c => shelf(S, c)), rail = S.firms.rail, power = S.firms.power;
  const sty = CK.map(c => K.style[c]), st = CK.map(c => m.cat[c]), home = sh.map(l => l.findIndex(j => j.imp));
  for (const h of S.hh) {
    const M = (h.mem ||= {}); if (!w) { M.b = budget(S, h, due); h.spent = {}; } const bu = M.b; if (!bu) continue;
    const B = buyer(S, h, bu.rel), id = num(h); let cash = bal(S, h.id) - bu.rent;
    if (((id + S.t) & 3) === w) for (let i = 0; i < BK.length; i++) { const c = Math.min(bu.b[N + i], cash); if (c <= 0) continue; const to = BK[i]; let g = 0; if (to === 'travel' && rail) g = earn(S, rail, h.id, c, 'sales', 'bill:travel'); else if (to === 'power' && power) g = earn(S, power, h.id, c, 'sales', 'bill:power'); else g = pay(S, h.id, 'w:away', c, 'bill:' + to); cash -= g; h.spent[to] = g; }
    for (let i = 0; i < N; i++) {
      const c = CK[i], every = K.weekly[c]; if (!every && ((id + i * 3 + S.t) & 3) !== w) continue;
      const list = sh[i], add = every ? bu.b[i] / 4 : bu.b[i]; let want = (h.want[c] || 0) + add; const top = Math.max(add * K.wantCap * (every ? 2 : 1), W[i].base * 1.6); if (want > top) want = top;
      if (!list.length) { h.want[c] = Math.round(want); continue; }
      let sum = 0; for (const j of list) { const e = Math.exp(appeal(B, j, sty[i], h.habit[c])); j.e = e; sum += e; }
      if (home[i] >= 0) { st[i].ls += Math.log(sum / list[home[i]].e); st[i].n++; }
      for (let go = 0; go < 3 && sum > 1e-9; go++) {
        let r = rnd(S, 'shop') * sum, j = null; for (const x of list) { if (!x.e) continue; j = x; r -= x.e; if (r < 0) break; }
        if (!j) break; let n = Math.floor(want / j.price); if (!n && want >= K.stretch * j.price) n = 1; if (!n) break;       // still saving up for it
        n = Math.min(n, Math.floor(cash / j.price)); if (n <= 0) break;
        const got = Math.min(n, j.left);
        if (got < n) { j.p.lost += n - got; st[i].lost += (n - got) * j.price; }
        if (got > 0) {
          let c$ = got * j.price;
          if (j.imp) c$ = trade.buyImport ? trade.buyImport(S, h, j.p, got) || 0 : pay(S, h.id, j.p.firm, c$, TAG[i]); else { c$ = earn(S, j.f, h.id, c$, 'sales', TAG[i]); j.left -= got; j.got += c$; st[i].here += c$; if (j.p.who) tally(j.p.who, h, bu, got); }
          j.sold += got; j.p.sold += got; cash -= c$; want -= c$; st[i].spend += c$; h.spent[c] = (h.spent[c] || 0) + c$; h.habit[c] = j.p.id;
        }
        if (got >= n) break; sum -= j.e; j.e = 0;                                                                            // sold out: look again
      }
      h.want[c] = Math.round(want);
    }
    if (w === 3) delete M.b;
  }
  guests(S, sh, sty);
  // The till: sales tax (prices include it), special taxes and subsidies, and the cost of what was sold.
  const t = S.council.tax.sales || 0;
  sh.forEach((list, i) => { for (const j of list) if (!j.imp && j.sold) { stockOut(S, j.f, j.p, j.sold); const x = Math.max(0, t + law(S, 'tax', CK[i], j.f.id)); if (x) spend(S, j.f, 'town', j.got * x / (1 + x), 'tax', 'tax:sales'); const g = Math.min(.5, law(S, 'subsidy', CK[i], j.f.id)); if (g) earn(S, j.f, 'town', j.got * g, 'other', 'subsidy'); } });
  if (w === 3) CK.forEach((c, i) => { const s = st[i], g = clamp(1 + K.pull * (s.n ? s.ls / s.n : 0), .8, 1.35); m.pull[i] = +(m.pull[i] + .35 * (g - m.pull[i])).toFixed(5); });
}
// Day trippers from the other towns. They come for what they can't get at home, so imports don't tempt them. Money from outside.
function guests(S, sh, sty) {
  const party = Math.max(1, Math.ceil(S.hh.length / 150)), n = Math.min(300, Math.floor(K.visitors * (K.guests + effect(S, 'visitors')) * jolt(S, 'travel', {}) * Math.min(1, S.hh.length / 200 + .3) / 4 / party + rnd(S, 'guests'))), from = ['w:oldquay', 'w:sootley', 'w:marrowfield'];
  for (let g = 0; g < n; g++) { let i = Math.floor(rnd(S, 'guests') * (N + 6)); if (i >= N) i = i % 2 ? CI.cafe : CI.treats; if (CK[i] === 'food') continue; const list = sh[i], B = { aq: .15 + .2 * rnd(S, 'guests'), al: 1.4 + 1.6 * rnd(S, 'guests'), x: 50, y: 52, loc: 1, t: [0, 1, 2].map(() => clamp(norm(S, 0, .45, 'guests'), -1, 1)) }; let sum = Math.exp(-.8); for (const j of list) { j.e = j.imp || !j.left ? 0 : Math.exp(appeal(B, j, sty[i], null)); sum += j.e; }
    let r = rnd(S, 'guests') * sum, j = null; for (const x of list) { if (!x.e) continue; r -= x.e; if (r < 0) { j = x; break; } } if (!j) continue; const u = Math.min(j.left, Math.floor(K.trip * party * mk(S).P * (.5 + rnd(S, 'guests')) / j.price)); if (u <= 0) continue; const c = earn(S, j.f, from[g % 3], u * j.price, 'sales', 'visitors'); j.left -= u; j.sold += u; j.p.sold += u; j.got += c; }
}
// Who bought it, for the screen: age, purse and children.
export const noOne = () => ({ young: 0, middle: 0, older: 0, careful: 0, comfortable: 0, 'well off': 0, families: 0 });
function tally(w, h, bu, n) { const a = h.people[0].age; w[a < 35 ? 'young' : a < 60 ? 'middle' : 'older'] += n; w[bu.rel < .75 ? 'careful' : bu.rel < 1.3 ? 'comfortable' : 'well off'] += n; for (const q of h.people) if (q.age < 18) { w.families += n; break; } }

// ---- Honest answers for the screen. These look at the town as it is and change nothing but the survey's dice. ----
// Expected sales next month, from the same model that decides them. tweak may change price, q, style, known and so on. Works for a
// product that does not exist yet: pass {firm, cat, q, style, local, price, known, rep, born}.
export function expect(S, p, tweak = {}, step = 1) {
  const c = p.cat, i = CI[c], due = loanDue(S), q = { rep: .5, buzz: 0, born: S.t, known: .3, local: 0, style: [0, 0, 0], ...p, ...tweak }, f = S.firms[q.firm] || { x: 50, y: 50, brand: .3 };
  const sh = shelf(S, c).filter(x => x.p.id !== p.id), j = { p: q, f, imp: false, price: q.price, lp: Math.log(q.price) - Math.log(W[i].base * mk(S).P), q: qWorth(q.q), s: q.style, x: f.x, y: f.y, far: K.far[c] * effect(S, 'reach*'), made: effect(S, 'local*') * (1 + K.made / K.local * q.local), k: same(S, c, q, f) }; sh.push(j); for (const x of sh) if (x !== j && x.n) x.k += K.dup * Math.log(x.n); crowd(sh);
  let money = 0, all = 0;
  for (let n = 0; n < S.hh.length; n += step) { const h = S.hh[n], bu = h.mem?.b || budget(S, h, due), B = buyer(S, h, bu.rel); let s = 0, e = 0; for (const x of sh) { const v = Math.exp(appeal(B, x, K.style[c], h.habit[c])); s += v; if (x === j) e = v; } money += bu.b[i] * e / s * step; all += bu.b[i] * step; }
  return { units: money / q.price, money, share: all ? money / all : 0, market: all };
}
// Why it sold, or didn't: how much each thing helped (+) or hurt (-) it against what people would otherwise choose, in per cent of sales.
export function why(S, pid) {
  const p = S.products[pid]; if (!p) return null; const c = p.cat, sh = shelf(S, c), j = sh.find(x => x.p.id === pid), due = loanDue(S); if (!j) return null;
  const sum = { price: 0, quality: 0, style: 0, known: 0, place: 0, name: 0, newness: 0, habit: 0 }; let T = 0;
  const parts = (h, B, x) => { const d = [0, 1, 2].reduce((a, k) => a + (x.s[k] - B.t[k]) ** 2, 0), age = S.t - x.p.born; return { price: -B.al * x.lp, quality: B.aq * x.q, style: -K.style[c] * Math.min(3.2, d), known: x.imp ? 0 : Math.log(clamp(x.p.known, .01, 1)), place: x.imp ? K.wait : K.local * B.loc * x.made - x.far * near(x, B.x, B.y) + K.street[0] * Math.max(0, 1 - near(x, B.x, B.y) / K.street[1]), name: x.imp ? .05 * K.brand : K.brand * (x.f.brand - .3) + K.rep * (x.p.rep - .5), newness: x.imp ? 0 : K.buzz * (x.p.buzz || 0) + K.fresh[c] * Math.exp(-age / K.freshFor) - Math.min(K.staleMax, K.stale * Math.max(0, age - 12)), habit: h.habit[c] === x.p.id ? K.habit : 0 }; };
  for (const h of S.hh) { const bu = h.mem?.b || budget(S, h, due), B = buyer(S, h, bu.rel), w = bu.b[CI[c]]; let s = 0; const o = []; for (const x of sh) { if (x === j) continue; const e = Math.exp(appeal(B, x, K.style[c], h.habit[c])); o.push([x, e]); s += e; } if (!s) continue; const me = parts(h, B, j); T += w; for (const [x, e] of o) { if (e / s < .02) continue; const th = parts(h, B, x); for (const k in sum) sum[k] += w * e / s * (me[k] - th[k]); } }
  const r = {}; for (const k in sum) r[k] = Math.round(100 * (Math.exp(clamp(sum[k] / (T || 1), -3, 3)) - 1)); const last = p.hist[p.hist.length - 1];
  return { parts: r, soldOut: last ? last.lost : p.lost, who: p.whoLast || p.who || null, share: +expect(S, p).share.toFixed(3) };
}
// A survey: ask n people and report what they say. Small samples mislead, and people flatter themselves a little.
export const surveySize = (S, cents) => Math.max(5, Math.min(S.hh.length, Math.floor(cents / 1500)));
export function survey(S, c, cents) {
  const n = surveySize(S, cents), pool = S.hh.slice(), ask = []; for (let i = 0; i < n && pool.length; i++) ask.push(pool.splice(Math.floor(rnd(S, 'survey') * pool.length), 1)[0]);
  const due = loanDue(S), all = ask.map(h => [h, budget(S, h, due)]), out = [];
  for (const [name, ok] of [['careful', r => r < .75], ['comfortable', r => r >= .75 && r < 1.3], ['well off', r => r >= 1.3]]) {
    const g = all.filter(x => ok(x[1].rel)); if (!g.length) continue; const av = f => g.reduce((a, x) => a + f(...x), 0) / g.length, er = sd => norm(S, 0, sd / Math.sqrt(g.length), 'survey'), two = x => +x.toFixed(2);
    out.push({ group: name, asked: g.length, spend: Math.round(av((h, b) => b.b[CI[c]]) * (1 + er(.25))), style: [0, 1, 2].map(k => two(clamp(av(h => h.taste[k]) + er(.35), -1, 1))), fussy: two(clamp(av(h => h.fuss) + .05 + er(.25), 0, 1)), thrifty: two(clamp(av(h => h.thrift) - .05 + er(.25), 0, 1)), local: two(clamp(av(h => h.local) + .05 + er(.25), 0, 1)) });
  }
  return { t: S.t, cat: c, asked: ask.length, groups: out };
}
