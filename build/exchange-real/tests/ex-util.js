// a town for exchange tests: size households, exchange forced open
export function town(E, seed, size = 60, open = true) { const S = E.create(seed); while (S.hh.length < size) { const h = E.state.newHousehold(S); for (const p of h.people) if (p.stage === 'adult' && p.age < 66) p.wage = Math.round(260000 * p.skill); } S.ex.on = open; return S; }
export function check(E, S, where) { const e = E.money.auditMoney(S) || E.books.auditFirms(S) || E.exchange.audit(S); if (e) throw new Error(where + ': ' + e); }
