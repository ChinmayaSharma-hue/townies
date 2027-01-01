// Company accounts. A firm's money only moves through these functions, so its statements are always right:
//     cash + stock + plant + shares owned (at cost) - loans  =  f.eq      (checked every month, to the cent)
// When both sides of a payment are firms, both sets of books are written here. Callers do nothing extra, and must not book it twice.
// f.m holds this month's profit and loss, income positive and costs negative:
//     sales, export, other, cogs, wages, rent, ads, power, interest, wear, tax, design, fees
import { pay, toBank, bal, debt, lend, repay, writeOff } from './money.js';
// Amounts that never touch the bank still have to be real numbers and never below nothing.
const sum = c => { c = Math.round(c); if (!Number.isFinite(c)) throw new Error('bad amount'); return Math.max(0, c); };
const put = (f, line, c) => { if (!c) return; f.m[line] = (f.m[line] || 0) + c; f.eq += c; };
const got = (S, to, c, line = 'sales') => { const g = S.firms[to]; if (g) put(g, line, c); };     // the receiving firm's side
// theirs = the line on the other firm's books, when the other side is a firm
export const earn = (S, f, from, cents, line, tag, theirs = 'fees') => { const c = pay(S, from, f.id, cents, tag || line); put(f, line, c); const g = S.firms[from]; if (g && g !== f) put(g, theirs, -c); return c; };
export const spend = (S, f, to, cents, line, tag, theirs = 'sales') => { const c = pay(S, f.id, to, cents, tag || line); put(f, line, -c); got(S, to, c, theirs); return c; };
export const spendBank = (S, f, cents, line, tag) => { const c = toBank(S, f.id, cents, tag || line); put(f, line, -c); return c; };
// Materials go into stock at cost, and become a cost (cogs) only when the goods are sold or thrown away.
// If the firm cannot afford all of it, it gets fewer units. Returns what was paid; the units bought are the change in p.stock.
export const stockIn = (S, f, p, to, units, cents, tag = 'materials') => { const b = bal(S, f.id); cents = Math.round(cents); if (cents > b) { const n = Math.floor(units * b / cents); cents = Math.round(cents * n / units); units = n; } if (!(units > 0)) return 0; const c = pay(S, f.id, to, cents, tag); p.val += c; p.stock += units; got(S, to, c); return c; };
export const addValue = (S, f, p, to, cents, tag = 'materials') => { const c = p.stock > 0 ? pay(S, f.id, to, cents, tag) : 0; p.val += c; got(S, to, c); return c; };
export const stockOut = (S, f, p, units) => { units = Math.min(units, p.stock); if (!(units > 0)) return 0; const v = units >= p.stock ? p.val : Math.round(p.val * units / p.stock); p.stock -= units; p.val -= v; put(f, 'cogs', -v); return v; };
export const buyPlant = (S, f, to, cents, tag = 'plant') => { const c = pay(S, f.id, to, cents, tag); f.plant += c; got(S, to, c); return c; };
export const wear = (S, f, cents) => { const c = Math.min(sum(cents), f.plant); f.plant -= c; put(f, 'wear', -c); return c; };
export const sellPlant = (S, f, from, cents, book) => { book = Math.min(sum(book), f.plant); const c = pay(S, from, f.id, cents, 'plant-sale'); f.plant -= book; put(f, 'other', c - book); const g = S.firms[from]; if (g) g.plant += c; return c; };
// Owners' money: shares sold (in), dividends and buybacks (out). Not profit.
export const raise = (S, f, from, cents, tag = 'issue') => { if (S.firms[from]) return payShares(S, from, f.id, cents, f.id, 0, tag); const c = pay(S, from, f.id, cents, tag); f.eq += c; f.cap += c; return c; };
export const payout = (S, f, to, cents, tag = 'dividend') => { const c = pay(S, f.id, to, cents, tag); f.eq -= c; f.cap -= c; got(S, to, c, 'other'); return c; };
// Money side of every share deal. issuer = the firm whose shares they are. cost = what the seller's shares stood at in its books (firms only).
// Issuer selling = new shares (raise). Issuer buying = a buyback. A firm owning another's shares carries them in f.inv at cost.
export function payShares(S, buyer, seller, cents, issuer, cost = 0, tag = 'shares') {
  if (buyer === seller) return 0; cost = sum(cost);
  const c = pay(S, buyer, seller, cents, tag), b = S.firms[buyer], s = S.firms[seller];
  if (b) { if (buyer === issuer) { b.eq -= c; b.cap -= c; } else b.inv += c; }
  if (s) { if (seller === issuer) { s.eq += c; s.cap += c; } else { cost = Math.min(cost, s.inv); s.inv -= cost; put(s, 'other', c - cost); } }
  return c;
}
// Shares a firm owns that are now worthless.
export const loseShares = (S, f, cost) => { const c = Math.min(sum(cost), f.inv); f.inv -= c; put(f, 'other', -c); return c; };
export const forgive = (S, f, L, cents) => { const c = writeOff(S, L, cents); put(f, 'other', c); return c; };
export const stockVal = (S, f) => { let v = 0; for (const id of f.products) v += S.products[id].val; return v; };
export const worth = (S, f) => bal(S, f.id) + stockVal(S, f) + f.plant + f.inv - debt(S, f.id);
export const profit = f => { let t = 0; for (const k in f.m) t += f.m[k]; return t; };
// Close the month: keep the last 36 statements and start a clean one.
export function closeBooks(S, f) { f.hist.push({ t: S.t, ...f.m, profit: profit(f), cash: bal(S, f.id), stock: stockVal(S, f), plant: f.plant, inv: f.inv, debt: debt(S, f.id), eq: f.eq }); if (f.hist.length > 36) f.hist.shift(); f.m = {}; }
export function auditFirms(S) { for (const id in S.firms) { const f = S.firms[id]; const w = worth(S, f); if (w !== f.eq) return `${f.name} books out by ${w - f.eq}`; for (const q of f.products) { const p = S.products[q]; if (p.stock < 0 || p.val < 0 || (p.stock === 0 && p.val)) return `${p.name} stock ${p.stock} value ${p.val}`; } } return null; }
