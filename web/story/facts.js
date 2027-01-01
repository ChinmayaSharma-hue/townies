// Turns the town (S) into plain facts that writing can use, and fills those facts into sentences.
// Nothing here invents a number. A fact that is missing is simply absent, and fill() gives back null for any sentence that needed it.
import { CATS, NEIGH } from '../../engine/data.js';
// The town's own shops name a product after its whole category ("Food and drink out"), which reads badly in a sentence: [several, one].
export const THING = { food: ['groceries', 'a bag of groceries'], cafe: ['meals out', 'a hot supper'], clothes: ['clothes', 'something to wear'], home: ['things for the house', 'something for the house'], care: ['soap and scent', 'something for the bathroom shelf'], play: ['toys and games', 'something to play with'], gadget: ['gadgets', 'a gadget'], books: ['books and magazines', 'something to read'], treats: ['cakes and presents', 'a small treat'] };

// The town's year starts in March (f.m = 1), the same as on the host page.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ok = x => typeof x === 'number' && Number.isFinite(x);
const last = a => Array.isArray(a) && a.length ? a[a.length - 1] : undefined;
const px = v => ok(v) ? v : v && ok(v.p) ? v.p : v && ok(v.last) ? v.last : undefined;
export const SEASON = m => m === 12 || m < 3 ? 'winter' : m < 6 ? 'spring' : m < 9 ? 'summer' : 'autumn';

export function facts(S = {}, names = {}) {
  const st = Array.isArray(S.stats) ? S.stats : [], r = last(st) || {}, p = st.length > 1 ? st[st.length - 2] : {}, y = st.length > 12 ? st[st.length - 13] : {}, f = {};
  for (const k in r) if (ok(r[k])) f[k] = r[k];
  const t = ok(S.t) ? S.t : ok(r.t) ? r.t : 0; f.t = t; f.m = t ? (t - 1) % 12 + 1 : 1; f.year = Math.max(1, Math.ceil(t / 12)); f.cal = (f.m + 1) % 12 + 1; f.month = MONTHS[f.cal - 1]; f.next = MONTHS[f.cal % 12]; f.prev = MONTHS[(f.cal + 10) % 12]; f.season = SEASON(f.cal);
  for (const k of ['hh', 'pop', 'wage', 'rent', 'housePrice', 'unemployment', 'infl', 'cpi', 'rate', 'gdp', 'exports', 'imports', 'townCash', 'townDebt', 'approval', 'mood', 'sharesIndex', 'vacancies', 'homes', 'empty', 'firms', 'importShare', 'saving', 'late']) if (ok(r[k]) && ok(p[k])) { f['was_' + k] = p[k]; f['d_' + k] = r[k] - p[k]; f['abs_' + k] = Math.abs(r[k] - p[k]); if (ok(y[k])) { f['yr_' + k] = y[k]; f['dy_' + k] = r[k] - y[k]; f['absy_' + k] = Math.abs(r[k] - y[k]); } }
  if (ok(f.infl)) f.inflAbs = Math.abs(f.infl);
  if (ok(r.hh) && ok(st[0]?.hh)) f.hh0 = st[0].hh;
  if (ok(r.score?.town)) f.townScore = r.score.town;
  if (ok(r.work) && ok(r.labour)) f.seeking = r.labour - r.work;
  if (ok(r.homes) && ok(r.empty)) f.emptyHomes = Math.round(r.homes * r.empty);
  if (ok(r.exports) && ok(r.imports)) { f.tradeGap = Math.abs(r.exports - r.imports); f.surplus = r.exports >= r.imports ? 1 : 0; }
  if (ok(f.townCash) && ok(f.townOut) && f.townOut > 0) f.cashMonths = f.townCash / f.townOut;
  if (ok(f.townIn) && ok(f.townOut)) { f.townGap = Math.abs(f.townIn - f.townOut); f.townPlus = f.townIn >= f.townOut ? 1 : 0; }
  { const a = st.slice(-12).map(x => x.townIn).filter(ok); if (a.length) f.revYear = Math.round(a.reduce((x, z) => x + z, 0) / a.length * 12); }
  // The two companies and CR
  const F = S.firms || {}; f.has = {}; for (const k in F) if (F[k].alive !== false) f.has[k] = 1; f.A = names.A || 'Player A'; f.B = names.B || 'Player B'; f.town = names.town || S.name || 'the town'; f.named = names.town || S.name ? 1 : 0;
  // A company's monthly books are its own business (docs/SCREENS.md): only accounts published on results day may be printed. CR is a joke, not a player, so his are fair game while nobody can buy his shares.
  for (const k of ['A', 'B', 'CR']) {
    const g = F[k]; if (!g) continue; f['co' + k] = g.name; const c = S.ex?.co?.[k]?.pub, h = last(g.hist) || {}; if (ok(r.score?.[k])) f['score' + k] = r.score[k]; const v = px(S.ex?.px?.[k]); if (g.listed && ok(v)) f['px' + k] = v;
    const pr = c && c.t === t ? c.profit : k === 'CR' && !g.listed ? h.profit : undefined; if (ok(pr)) { f['profit' + k] = pr; f['loss' + k] = -pr; }
    const fresh = (g.products || []).map(id => S.products?.[id]).filter(q => q && q.born === t && q.price > 0)[0]; if (fresh) { f['new' + k] = fresh.name; f['new' + k + 'Price'] = fresh.price; f['new' + k + 'Cat'] = CATS[fresh.cat]?.name.toLowerCase(); }
    f['n' + k] = (g.products || []).length;
  }
  for (const q of Object.values(S.products || {})) if (q?.firm === 'CR' && q.copy) { const v = S.products[q.copy]; if (v && (v.firm === 'A' || v.firm === 'B')) { f['copyOf' + v.firm] = q.name; f['copyPrice' + v.firm] = q.price; f['copied' + v.firm] = v.name; } }
  if (ok(f.scoreA) && ok(f.scoreB) && f.scoreA !== f.scoreB) { const a = f.scoreA > f.scoreB ? 'A' : 'B', b = a === 'A' ? 'B' : 'A'; Object.assign(f, { lead: a, trail: b, leader: f[a], trailer: f[b], coLead: f['co' + a], coTrail: f['co' + b], leadBy: Math.abs(f.scoreA - f.scoreB) }); }
  else if (ok(f.scoreA) && ok(f.scoreB) && t) f.level = 1;
  // Goods: what sold most, what ran out, who made it
  const P = Object.values(S.products || {}).filter(q => q && ok(q.sold) && !String(q.id).startsWith('imp:')), who = q => F[q.firm]?.name, put = (k, q) => { if (q && who(q)) Object.assign(f, { [k]: q.name === CATS[q.cat]?.name ? THING[q.cat][0] : q.name, [k + 'One']: q.name === CATS[q.cat]?.name ? THING[q.cat][1] : 'one ' + q.name, [k + 'Cafe']: q.cat === 'cafe' ? 1 : 0, [k + 'Sold']: q.sold, [k + 'Price']: q.price, [k + 'Firm']: who(q), [k + 'Cat']: CATS[q.cat]?.name.toLowerCase(), [k + 'Of']: q.firm, ...(ok(q.lost) ? { [k + 'Lost']: q.lost } : {}), ...(ok(q.stock) ? { [k + 'Stock']: q.stock } : {}) }); };
  const top = (a, g) => a.slice().sort((x, z) => g(z) - g(x) || (x.id < z.id ? -1 : 1))[0], shop = P.filter(q => !['food'].includes(q.cat));
  put('best', top(shop.filter(q => q.sold > 0), q => q.sold * q.price)); put('out', top(P.filter(q => q.lost > 0), q => q.lost * q.price)); put('glut', top(P.filter(q => q.firm !== 'A' && q.firm !== 'B' && q.stock > 3 * Math.max(1, q.sold) && q.stock > 20), q => q.stock * q.price)); for (const k of ['A', 'B']) put('own' + k, top(P.filter(q => q.firm === k && q.sold > 0), q => q.sold * q.price));
  // Exchange, council, world
  const L = Object.keys(S.ex?.px || {}).filter(id => F[id]?.listed && ok(px(S.ex.px[id]))); f.listed = L.length;
  { let up = null, dn = null; for (const id of L) { const h = (S.ex.hist?.[id] || []).filter(x => Array.isArray(x) && ok(x[2])), now = last(h), was = h.filter(x => x[0] < t).pop(); if (!now || !was || !was[2]) continue; const c = now[2] / was[2] - 1; if (!up || c > up.c) up = { c, id, p: now[2] }; if (!dn || c < dn.c) dn = { c, id, p: now[2] }; } if (up && up.c > .005) Object.assign(f, { riser: F[up.id].name, rise: up.c, riserPx: up.p }); if (dn && dn.c < -.005) Object.assign(f, { faller: F[dn.id].name, fall: -dn.c, fallerPx: dn.p }); }
  const c = S.council || {}; f.laws = (c.laws || []).length; f.builtN = Object.values(c.built || {}).reduce((a, b) => a + (b || 0), 0); f.built = c.built || {}; f.projects = (c.projects || []).length; if (ok(c.tax?.income)) f.taxIncome = c.tax.income; if (ok(c.tax?.sales)) f.taxSales = c.tax.sales; if (ok(c.tax?.property)) f.taxProperty = c.tax.property; if (ok(c.tax?.profit)) f.taxProfit = c.tax.profit;
  for (const k in c.tariff || {}) if (ok(c.tariff[k]) && c.tariff[k] > 0 && (!f.tariff || c.tariff[k] > f.tariff)) { f.tariff = c.tariff[k]; f.tariffOn = NEIGH[k]?.name || 'the neighbours'; }
  if (ok(S.world?.grumbold)) f.grumbold = S.world.grumbold; if (ok(S.world?.cycle)) f.cycle = S.world.cycle; f.deals = (S.trade?.deals || []).length;
  f.county = c.x?.county > 0 ? 1 : 0; const yr = last(S.st?.years); if (yr && yr.year * 12 === t) { f.yearMet = yr.met ? 1 : 0; if (yr.winner && F[yr.winner]) f.winnerCo = F[yr.winner].name; }
  f.ev = (S.world?.shocks || []).map(s => s.ev).filter(Boolean);
  return f;
}

const WORDS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '), comma = n => Math.round(n).toLocaleString('en-US');
export const FMT = {
  $: v => { const n = Math.round(v / 100), a = Math.abs(n); return (n < 0 ? '-' : '') + '$' + (a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + ' million' : comma(a)); },
  $$: v => '$' + (v / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d)\.)/g, ','),
  pct: v => (v * 100).toFixed(1).replace(/\.0$/, '') + '%', pct2: v => (v * 100).toFixed(2).replace(/\.?0+$/, '') + '%', pts: v => { const x = (v * 100).toFixed(1).replace(/\.0$/, ''); return x + (x === '1' ? ' point' : ' points'); },
  // A reporter counting at the till, not a look at the books: one figure of accuracy, two if it starts with a one.
  '~': v => { const d = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v)))), u = v / d < 2 ? d / 10 : d; return v < 13 ? FMT.w(Math.round(v)) : 'about ' + comma(Math.round(v / Math.max(5, u)) * Math.max(5, u)); },
  n: comma, w: v => Number.isInteger(v) && v >= 0 && v < 13 ? WORDS[v] : comma(v), W: v => { const s = FMT.w(v); return s[0].toUpperCase() + s.slice(1); }, one: v => (+v).toFixed(1).replace(/\.0$/, ''), up: v => String(v)[0].toUpperCase() + String(v).slice(1), low: v => String(v).toLowerCase(),
};
// "{rent|$} a month" -> "$391 a month". {n|s:home:homes} picks singular or plural. Any missing fact makes the whole answer null.
export function fill(text, f) {
  if (typeof text === 'function') { try { text = text(f); } catch { return null; } } if (typeof text !== 'string') return null; let bad = false;
  const out = text.replace(/\{([\w$]+)(?:\|([^}:|]+)(?::([^}:]*):([^}]*))?(\|up)?)?\}/g, (_, k, m, a, b, cap) => { const v = f[k]; if (v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) { bad = true; return ''; } if (m === 's') return v === 1 ? a : b; if (m) { if (!FMT[m] || (typeof v !== 'number' && !['up', 'low'].includes(m))) { bad = true; return ''; } return cap ? FMT.up(FMT[m](v)) : FMT[m](v); } return String(v); });
  return bad ? null : out;
}
// Small repeatable dice from a text key, so a page is the same page on both screens.
export function dice(key) { let s = 2166136261; for (let i = 0; i < key.length; i++) s = Math.imul(s ^ key.charCodeAt(i), 16777619); return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
