// The only file allowed to change a bank balance. All money is whole cents.
// Everyone in town banks at the one bank. Its balance sheet always satisfies, exactly:
//     sum of deposits  =  loans + reserves - bank equity
// Ids starting 'w:' are outside the town. Paying them drains the bank's reserves; being paid by them adds to reserves.
// So a town that buys more than it sells really does run short of money. Only lending creates deposits.
export const out = id => id.charCodeAt(0) === 119 && id.charCodeAt(1) === 58;
export const bal = (S, id) => S.acc[id] || 0;
export const open = (S, id) => { if (S.acc[id] === undefined) S.acc[id] = 0; };
const whole = c => { c = Math.round(c); if (!Number.isFinite(c)) throw new Error('bad amount'); return c; };
const note = (S, tag, c) => { S.flow[tag] = (S.flow[tag] || 0) + c; };

// Pays up to what the payer has, and returns what was really paid. Check the result if it matters.
export function pay(S, from, to, cents, tag) {
  cents = whole(cents); if (cents <= 0 || from === to) return 0;
  const fo = out(from), ou = out(to);
  if (!fo) { const b = S.acc[from]; if (b === undefined) throw new Error('no account ' + from); if (cents > b) cents = b > 0 ? b : 0; if (!cents) return 0; }
  if (!ou && S.acc[to] === undefined) throw new Error('no account ' + to);
  if (!tag) throw new Error('payment needs a tag');
  if (fo) S.bank.reserves += cents; else S.acc[from] -= cents;
  if (ou) S.bank.reserves -= cents; else S.acc[to] += cents;
  note(S, tag, cents);
  if (fo !== ou) { const k = (fo ? 'in:' : 'out:') + tag.split(':')[0]; S.world.bop[k] = (S.world.bop[k] || 0) + cents; }
  return cents;
}
// Bank income and bank spending (interest, fees, its own wages and dividends).
export function toBank(S, from, cents, tag) { cents = Math.min(whole(cents), bal(S, from)); if (cents <= 0) return 0; S.acc[from] -= cents; S.bank.equity += cents; note(S, tag, cents); return cents; }
export function fromBank(S, to, cents, tag) { cents = whole(cents); if (cents <= 0) return 0; if (out(to)) S.bank.reserves -= cents; else { if (S.acc[to] === undefined) throw new Error('no account ' + to); S.acc[to] += cents; } S.bank.equity -= cents; note(S, tag, cents); return cents; }
// Interest the bank pays to, or gets from, the central bank on its reserves.
export function reserveInterest(S, cents) { cents = whole(cents); S.bank.reserves += cents; S.bank.equity += cents; note(S, 'reserve-interest', cents); }

// A loan makes new money: the borrower's deposit and the debt appear together.
// kind: 'firm' | 'overdraft' | 'mortgage' | 'household' | 'bond' (the town borrowing from the bank). spread is added to the policy rate.
export function lend(S, who, cents, { kind, spread = .03, months = 60, home = null }) {
  cents = whole(cents); if (cents <= 0) return null; if (S.acc[who] === undefined) throw new Error('no account ' + who);
  const L = { id: 'l' + S.n++, who, kind, bal: cents, was: cents, spread, months, left: months, home, late: 0, t: S.t };
  S.bank.loans.push(L); S.acc[who] += cents; note(S, 'lend:' + kind, cents); return L;
}
export function repay(S, L, cents) { cents = Math.min(whole(cents), L.bal, bal(S, L.who)); if (cents <= 0) return 0; S.acc[L.who] -= cents; L.bal -= cents; note(S, 'repay:' + L.kind, cents); return cents; }
export function writeOff(S, L, cents = L.bal) { cents = Math.min(whole(cents), L.bal); L.bal -= cents; S.bank.equity -= cents; note(S, 'default:' + L.kind, cents); return cents; }
export const debt = (S, who) => { let d = 0; for (const L of S.bank.loans) if (L.who === who) d += L.bal; return d; };
export const clearLoans = S => { S.bank.loans = S.bank.loans.filter(L => L.bal > 0); };

export function auditMoney(S) {
  let dep = 0, loans = 0; for (const k in S.acc) { const v = S.acc[k]; if (!Number.isInteger(v)) return 'not whole cents: ' + k; if (v < 0) return 'overdrawn: ' + k + ' ' + v; dep += v; }
  for (const L of S.bank.loans) { if (L.bal < 0) return 'negative loan'; loans += L.bal; }
  const gap = dep - (loans + S.bank.reserves - S.bank.equity); return gap ? 'bank books out by ' + gap : null;
}
