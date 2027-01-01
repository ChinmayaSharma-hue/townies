// The town's one bank, and the regional rate setter it answers to.
// Every loan is repaid in level monthly payments at the bank's base rate plus a spread for risk. Risk comes from the firm's real
// statements. The bank lends only as far as its own capital allows, so losses today mean tighter credit tomorrow.
// The base rate follows the policy rate with a lag (most real loans are fixed for a while), which is why a rate rise bites slowly.
import { lend, repay, writeOff, toBank, fromBank, reserveInterest, clearLoans, bal, debt, pay } from './money.js';
import { spendBank, forgive, buyPlant, raise, stockVal } from './books.js';
import { hhOf, homeOf, staffOf, touch, say, clamp } from './state.js';

export const K = {
  neutral: .015, target: .02, smooth: .2, step: .0025, floor: .0025, top: .12, ratesEvery: 3,   // 1.5% real neutral rate, 2% inflation goal, quarter-point moves each quarter, .8 carried over
  townLow: .04, townHigh: .14,         // how much the region listens to us, at 60 and at 1,000 households
  pass: .11,                           // share of a rate change that reaches existing loans each month (half in six months)
  depShare: .35, depFloor: .003, depMax: .8,   // savers start on about a third of the policy rate, and get more when the bank is doing too well
  earn: [.07, .13],                    // yearly profit the bank wants on its capital. Below it charges more, above it gives some back
  short: .22, tide: .7,                // families with under 22% of a month's pay in hand may borrow 70% of a month's pay
  spread: { mortgage: .02, household: .075, bond: .01, overdraft: .05 }, firmLow: .02, firmHigh: .075,   // REAL.md rows 29 and 30
  weight: { mortgage: .5, bond: .2, firm: 1, overdraft: 1, household: 1 },            // capital each kind of loan needs (Basel-like)
  capMin: .05, capGood: .095, capRich: .14,                                          // capital / weighted loans: no new lending below min, pays its owners above rich
  cover: 2.4, plantLoan: .55, landLoan: .72, stockLoan: .3, startLoan: .7,           // what a firm can borrow against
  payShare: .33, deposit: .1, mortgageMonths: 300, runCost: .003,                    // a mortgage may take a third of take-home pay
  lateFirm: 3, lateHome: 6, lateOther: 4,
};
const B = S => (S.bank.x ||= { base: S.bank.rate, want: S.bank.rate, dep: .012, margin: 0, prof: [], note: '', inj: 0, out: 0, lost: 0, record: {} });
export function init(S) { B(S); S.bank.rateHist = [S.bank.rate]; }
export const rateOf = (S, L) => B(S).base + L.spread;      // yearly rate this loan pays now
export const felt = S => B(S).base;                        // the rate as families and firms feel it: the policy rate, a few months late. Use this for spending

// ---- how safe is a borrower -------------------------------------------------------------------------------------------
// Yearly cash profit before interest, wear and one-off gains, from up to twelve real months; a short record counts for less.
export function cashProfit(f) { const h = f.hist.slice(-12); if (!h.length) return 0; let t = 0; for (const m of h) t += m.profit - (m.interest || 0) - (m.wear || 0) - (m.other || 0); return t / h.length * 12 * Math.min(1, h.length / 4); }
export const wageBill = (S, f) => { let t = 0; for (const s of staffOf(S, f.id)) t += s.p.wage; return t; };
const solid = f => f.eq - f.inv * .5;                     // shares in other firms count for half
export function capital(S) { let w = 0; for (const L of S.bank.loans) w += L.bal * (K.weight[L.kind] ?? 1); return w > 0 ? S.bank.equity / w : 1; }
export const openness = S => clamp((capital(S) - K.capMin) / (K.capGood - K.capMin), 0, 1);      // 1 lending freely, 0 closed to new business
export function score(S, f) {
  const d = debt(S, f.id), cp = cashProfit(f), r = S.bank.rate + .04, cover = d > 0 ? cp / Math.max(1, d * r) : cp > 0 ? 6 : 1, own = solid(f), lev = d / Math.max(1, own + d), age = Math.min(36, S.t - f.born), rec = B(S).record[f.id] || 0;
  const sc = Math.round(clamp(40 + clamp(cover, -3, 6) * 6 - clamp(lev, 0, 1.5) * 34 + age * .35 + (own > 0 ? 6 : -25) + (f.kind === 'land' ? 16 : 0) - rec * 14, 0, 100));
  const why = rec >= 1 ? 'missed payments before' : own <= 0 ? 'owes more than it owns' : lev > .65 ? 'already carrying a lot of debt' : cp < 0 ? 'losing money' : age < 6 ? 'too new to judge' : cover > 4 ? 'earns its interest many times over' : 'steady enough';
  return { score: sc, spread: +(K.firmHigh - (K.firmHigh - K.firmLow) * sc / 100).toFixed(4), cover: +cover.toFixed(2), leverage: +lev.toFixed(2), why };
}
const bondsOut = S => { let t = 0; for (const b of S.council.bonds) t += b.bal; return t; };
// What the bank would do today. max = further borrowing in cents, rate = yearly. kind: firm, overdraft, mortgage, household, bond.
export function quote(S, who, kind = 'firm') {
  const open = openness(S), base = S.bank.rate + B(S).margin, branch = S.council.built.branch ? .003 : 0;
  if (kind === 'bond') { const r = Math.max(1, S.council.x?.revYear || 1), d = (debt(S, who) + bondsOut(S)) / r, sp = K.spread.bond + Math.max(0, d - .6) * .025; return { max: Math.round(Math.max(0, 2.5 - d) * r), rate: +(S.bank.rate + sp).toFixed(4), spread: +sp.toFixed(4), load: +d.toFixed(2), why: d > 1.5 ? 'the town owes a lot already' : 'towns rarely fail' }; }
  const f = S.firms[who];
  if (f) {
    const s = score(S, f), d = debt(S, who), cp = Math.max(0, cashProfit(f));
    if (kind === 'overdraft') { let od = 0; for (const L of S.bank.loans) if (L.who === who && L.kind === 'overdraft') od += L.bal; const lim = (wageBill(S, f) * 1.3 + Math.max(0, solid(f)) * .12) * (s.score > 22 ? 1 : .5) * (.35 + .65 * open), sp = K.spread.overdraft + s.spread * .4; return { max: Math.max(0, Math.round(lim - od)), rate: +(base + sp).toFixed(4), spread: +(sp + B(S).margin).toFixed(4), why: s.why, score: s.score }; }
    const col = f.plant * (f.kind === 'land' ? K.landLoan : K.plantLoan) + stockVal(S, f) * K.stockLoan, start = Math.max(0, Math.min(solid(f), f.cap)) * K.startLoan * Math.max(0, 1 - (S.t - f.born) / 24);
    const lim = Math.max(col + cp * .6, start, Math.min(cp * K.cover, Math.max(0, solid(f)) * 1.5 + col)) * clamp((s.score - 12) / 30, 0, 1) * open * (branch ? 1.1 : 1), sp = s.spread + B(S).margin - branch;
    return { max: Math.max(0, Math.round(lim - d)), rate: +(S.bank.rate + sp).toFixed(4), spread: +sp.toFixed(4), months: f.kind === 'land' ? 300 : 60, why: open < .3 ? 'the bank is short of capital' : s.why, score: s.score };
  }
  const h = hhOf(S, who), inc = h ? h.incAvg || h.inc : 0, sp = (K.spread[kind] ?? .06) + B(S).margin - branch, rate = S.bank.rate + sp; let now = 0; for (const L of S.bank.loans) if (L.who === who) now += payment(S, L);
  if (kind === 'mortgage') { const room = Math.max(0, inc * K.payShare - now), m = (rate + .005) / 12; return { max: Math.round(room * (1 - Math.pow(1 + m, -K.mortgageMonths)) / m * (open > 0 ? .3 + .7 * open : 0)), rate: +rate.toFixed(4), spread: +sp.toFixed(4), months: K.mortgageMonths, deposit: K.deposit, why: open < .3 ? 'the bank is short of capital' : 'based on take-home pay' }; }
  return { max: Math.round(Math.max(0, inc * 1.5 * open - debt(S, who))), rate: +rate.toFixed(4), spread: +sp.toFixed(4), months: 24, why: 'based on take-home pay' };
}
export function payment(S, L) { const m = Math.max(.0002, rateOf(S, L) / 12), n = Math.max(1, L.left); return Math.ceil(L.bal * m / (1 - Math.pow(1 + m, -n))); }    // level payment, interest included
export function borrow(S, f, cents) { cents = Math.floor(+cents); if (!(cents > 0)) return 0; const q = quote(S, f.id, 'firm'), c = Math.min(cents, q.max); if (c < 50000) return 0; lend(S, f.id, c, { kind: 'firm', spread: q.spread, months: q.months }); return c; }
export function overdraft(S, f, cents) { const q = quote(S, f.id, 'overdraft'), c = Math.ceil(Math.min(cents, q.max)); if (!(c > 0)) return 0; lend(S, f.id, c, { kind: 'overdraft', spread: q.spread, months: 12 }); return c; }
// How much of this a firm may pay its owners. Banks forbid it while payments are late, or if it would leave the firm owing too much.
export function mayPayOut(S, f, cents) { let d = 0; for (const L of S.bank.loans) if (L.who === f.id) { if (L.late > 0 || L.kind === 'overdraft') return 0; d += L.bal; } return Math.max(0, Math.floor(Math.min(cents, bal(S, f.id) - wageBill(S, f), solid(f) - d * .5))); }

// ---- the month --------------------------------------------------------------------------------------------------------
export function month(S) {
  const x = B(S), loans = S.bank.loans, n = loans.length; let income = 0, lost = 0; x.inj = 0; x.out = 0;
  setRate(S); x.base = +(x.base + K.pass * (S.bank.rate - x.base)).toFixed(6);
  for (let i = 0; i < n; i++) {
    const L = loans[i]; if (!(L.bal > 0)) continue;
    if (S.acc[L.who] === undefined) { lost += writeOff(S, L); continue; }
    const f = S.firms[L.who], int = Math.round(L.bal * (rateOf(S, L) + Math.min(.03, L.late * .005)) / 12), got = f ? spendBank(S, f, int, 'interest', 'interest:' + L.kind) : toBank(S, L.who, int, 'interest:' + L.kind);
    income += got; let ok = got >= int;
    if (L.kind === 'overdraft') {       // cleared as soon as there is money to spare, and it cannot go on for ever
      const spare = bal(S, L.who) - (f ? wageBill(S, f) * .9 : 0), due = Math.ceil(L.was / 12); if (spare > 0) repay(S, L, spare); if (L.bal > 0 && S.t - L.t > 6) ok = repay(S, L, due) >= Math.min(due, L.bal) && ok;
    } else if (ok) { const due = Math.min(L.bal, Math.max(0, payment(S, L) - int)); ok = repay(S, L, due) >= due; }
    L.left = Math.max(1, L.left - 1);
    if (ok || L.bal <= 0) { if (L.late > 0) L.late--; } else { L.late++; if (f) x.record[f.id] = Math.min(4, (x.record[f.id] || 0) + .25); }
    if (L.bal > 0 && L.late >= (f ? K.lateFirm : L.kind === 'mortgage' ? K.lateHome : K.lateOther)) lost += f ? trouble(S, f, L) : L.kind === 'mortgage' ? repossess(S, L) : L.who === 'town' ? 0 : writeOff(S, L);
  }
  // Families caught short (out of work, usually) borrow to get through, if their record allows. Some of it is never seen again.
  if (openness(S) > .1) { const has = {}; for (const L of loans) if (L.kind === 'household') has[L.who] = 1; for (const h of S.hh) { if (has[h.id] || !(h.incAvg > 60000) || S.acc[h.id] > h.incAvg * K.short) continue; const q = quote(S, h.id, 'household'), c = Math.floor(Math.min(q.max, h.incAvg * K.tide)); if (c > 20000) lend(S, h.id, c, { kind: 'household', spread: q.spread, months: 24 }); } }
  for (const k in x.record) { x.record[k] = +(x.record[k] * .97).toFixed(4); if (x.record[k] < .05 || !S.firms[k]) delete x.record[k]; }      // old sins fade: half gone in two years
  clearLoans(S); let book = 0; for (const L of S.bank.loans) book += L.bal;
  // Savers. Firms' current accounts earn nothing, as in real life.
  let dep = 0; const dr = x.dep / 12; for (const h of S.hh) { const b = S.acc[h.id]; if (b > 50000) dep += fromBank(S, h.id, b * dr, 'interest:deposit'); } for (const a of ['town', 'pA', 'pB']) dep += fromBank(S, a, bal(S, a) * dr, 'interest:deposit');
  // Reserves earn a little under the policy rate. If the town has run out of them, the bank borrows at a little over it.
  const R = S.bank.reserves, ri = Math.round(R * (R >= 0 ? S.bank.rate - .001 : S.bank.rate + .005) / 12); if (ri) reserveInterest(S, ri); income += ri;
  const run = fromBank(S, 'w:away', book * K.runCost / 12, 'bank-costs'); x.out += run;
  const prof = income - dep - run - (S.flow['wage:bank'] || 0) - lost; if (prof > 0) fromBank(S, 'town', prof * S.council.tax.profit, 'tax:profit');
  x.prof.push(Math.round(prof)); if (x.prof.length > 12) x.prof.shift(); x.lost = lost;
  // Prices and staff adjust slowly, so the bank neither bleeds nor gouges.
  const avg = x.prof.reduce((a, b) => a + b, 0) / x.prof.length * 12, eq = Math.max(1, S.bank.equity), dir = avg < eq * K.earn[0] ? 1 : avg > eq * K.earn[1] ? -1 : 0;
  x.margin = +clamp(x.margin + (dir ? dir * .0004 : -Math.sign(x.margin) * .0001), -.006, .015).toFixed(5); x.give = +clamp((x.give ?? K.depShare) - dir * .012, .15, K.depMax).toFixed(4);
  x.dep = +Math.max(K.depFloor, x.base * x.give).toFixed(5);
  if (S.t % 6 === 0) { const w = Math.max(1, Math.round(1.4 + (S.hh.length - 60) / 95)); S.bank.jobs += Math.sign(w - S.bank.jobs); }
  const c = capital(S);
  if (c > K.capRich && avg > 0 && S.t % 3 === 0) x.out += fromBank(S, 'w:owners', Math.min(avg / 4 * (c > K.capRich * 1.5 ? 1.3 : .8), S.bank.equity * (1 - K.capRich / c)), 'dividend:bank');
  // Owners far away put money in rather than let the town's only bank fail. They get it back later, through dividends.
  if (c < .03 && book > 0) { let w = 0; for (const L of S.bank.loans) w += L.bal * (K.weight[L.kind] ?? 1); const add = Math.round(w * .06 - S.bank.equity); if (add > 0) { S.bank.reserves += add; S.bank.equity += add; x.inj = add; S.flow['bank-rescue'] = add; say(S, 'bank', 'The bank had to ask its owners for more money. It will be lending carefully for a while.'); } }
}
// A firm that can't pay. The two founders signed for their debts, so their own pockets are asked first (this is what stops borrowing,
// paying it all out and walking away). After that the loan is rewritten to what the firm can bear. Ordinary shops are marked to close.
function trouble(S, f, L) {
  if (f.kind === 'player') { const ask = Math.min(bal(S, 'p' + f.id), L.bal); if (ask > 0) { raise(S, f, 'p' + f.id, ask, 'guarantee'); repay(S, L, ask); } if (L.bal <= 0) { L.late = 0; return 0; } }
  B(S).record[f.id] = Math.min(4, (B(S).record[f.id] || 0) + 1);
  if (f.kind === 'shop' || f.kind === 'anchor') { f.mem.broke = true; return 0; }        // firms.close winds it up and calls settleFailure
  const can = Math.max(f.plant * .4 + stockVal(S, f) * .3, cashProfit(f) * 1.5, L.bal * .5), cut = Math.round(L.bal - can), lost = cut > 0 ? forgive(S, f, L, cut) : 0;
  if (L.kind === 'overdraft') L.kind = 'firm'; L.was = L.bal; L.left = f.kind === 'land' ? 300 : 72; L.late = 0; L.spread = +Math.min(.1, L.spread + .01).toFixed(4);
  say(S, 'bank', `${f.name} could not pay, so the bank has rewritten the loan. It will remember.`, { firm: f.id }); return lost;
}
// When a firm closes: loans are paid from whatever cash is left, and the bank loses the rest.
export function settleFailure(S, f) { let lost = 0; for (const L of S.bank.loans) if (L.who === f.id && L.bal > 0) { repay(S, L, bal(S, f.id)); if (L.bal > 0) lost += forgive(S, f, L, L.bal); } clearLoans(S); B(S).lost += lost; return lost; }
// The home is sold quickly and cheaply. The family stays on as tenants.
function repossess(S, L) {
  const h = hhOf(S, L.who), k = h && homeOf(S, L.home || h.home); if (!h || !k || k.owner !== h.id) return writeOff(S, L);
  const price = Math.round(k.value * .82), land = S.firms.land, mine = land && bal(S, 'land') > price * 1.5; const got = mine ? buyPlant(S, land, h.id, price, 'repossession') : pay(S, 'w:homes', h.id, price, 'repossession');
  repay(S, L, got); k.owner = mine ? 'land' : 'w:homes'; if (k.hh === h.id) h.tenure = 'rent'; h.mood = clamp(h.mood - 18, 0, 100); touch(S);
  say(S, 'bank', `The bank sold the ${h.name} house. They are renting it back.`, { hh: h.id }); return L.bal > 0 ? writeOff(S, L) : 0;
}

// ---- the rate setter --------------------------------------------------------------------------------------------------
// Ottoline Sterne sets one rate for four towns. Smoothed Taylor rule: neutral + inflation + .5 x (inflation - target) + .5 x slack.
export function setRate(S) {
  const x = B(S); if (S.t % K.ratesEvery) return;
  const last = S.stats[S.stats.length - 1] || {}, w = clamp(K.townLow + (S.hh.length - 60) / 940 * (K.townHigh - K.townLow), K.townLow, K.townHigh), ok = Number.isFinite;
  const infl = (1 - w) * S.world.infl + w * (ok(last.infl) ? clamp(last.infl, -.05, .15) : S.world.infl), gap = (1 - w) * S.world.cycle * .03 + w * clamp(.05 - (ok(last.unemployment) ? last.unemployment : .05), -.06, .03);
  x.want = +(x.want + K.smooth * (clamp(K.neutral + infl + .5 * (infl - K.target) + .5 * gap, K.floor, K.top) - x.want)).toFixed(6);
  const move = clamp(Math.round((x.want - S.bank.rate) / K.step) * K.step, -.005, .005), pct = v => +(v * 100).toFixed(2) + '%', keep = () => { S.bank.rateHist.push(S.bank.rate); if (S.bank.rateHist.length > 24) S.bank.rateHist.shift(); };
  if (Math.abs(move) < K.step / 2) { x.note = `Ottoline Sterne left the rate at ${pct(S.bank.rate)} and declined to smile.`; return keep(); }
  S.bank.rate = +clamp(S.bank.rate + move, K.floor, K.top).toFixed(4); keep();
  const why = move > 0 ? infl > K.target + .003 ? `prices across the four towns are rising ${pct(infl)} a year, which she finds untidy` : 'the region is busy and she would rather lean early than late' : infl < K.target - .003 ? `prices are barely moving, at ${pct(infl)} a year` : gap < 0 ? 'there is too little work about' : 'the danger has passed';
  x.note = `Ottoline Sterne ${move > 0 ? 'raised' : 'cut'} the rate to ${pct(S.bank.rate)}, because ${why}.`; say(S, 'rate', x.note, { rate: S.bank.rate });
}
