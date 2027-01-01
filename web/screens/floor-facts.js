// Checks for orders and share sales before they go into the plan, with a reason for every refusal. No page code, so it can be tested alone.
// The engine trims or drops bad orders silently, so the player has to be told here.
const usd = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const same = (a, b) => a.replace('p', '') === b.replace('p', '');
// What an order would cost at its limit, broker and town duty included.
export const cost = (E, S, o) => Math.ceil(o.n * o.limit * (1 + E.exchange.K.fee + Math.min(.1, Math.max(0, S.council.tax.shares || 0))));
// o = { who, firm, side, n, limit, week }, rest = the other orders already in the plan. Returns reasons, none when it is fine.
export function refuse(E, S, o, rest = []) {
  const f = S.firms[o.firm], px = S.ex.px[o.firm], K = E.exchange.K, no = []; if (!f || !f.listed || !px) return ['That company is not on the exchange.'];
  if (!Number.isInteger(o.n) || o.n < 1) no.push('Say how many shares: a whole number, one or more.'); if (!(o.limit >= 1)) no.push('Say what price you would accept.'); if (no.length) return no;
  if (o.who === o.firm) return ['A company can’t trade its own shares here. Use a buyback, under My company.'];
  const mine = rest.filter(r => r.who === o.who), lo = Math.ceil(px * (1 - K.halt)), hi = Math.floor(px * (1 + K.halt));
  if (o.side === 'buy') { const other = mine.filter(r => r.side === 'buy').reduce((a, r) => a + cost(E, S, r), 0), need = cost(E, S, o), have = S.acc[o.who] || 0; if (need + other > have) no.push(`That could cost ${usd(need)} with fees${other ? `, on top of ${usd(other)} in your other orders` : ''}, and there is ${usd(have)}.`); if (o.limit < lo) no.push(`Prices can’t fall more than ${Math.round(K.halt * 100)}% in a week, so an order under ${usd(lo)} could never be filled.`); }
  else { const held = E.exchange.held(S, o.who, o.firm), out = mine.filter(r => r.side === 'sell' && r.firm === o.firm).reduce((a, r) => a + r.n, 0), keep = o.who === 'p' + o.firm ? Math.ceil(f.shares * K.founderMin) : 0, free = Math.max(0, held - out - keep); if (o.n > free) no.push(held ? `You can sell ${free.toLocaleString('en-US')} at most: ${held.toLocaleString('en-US')} held${out ? `, ${out.toLocaleString('en-US')} already for sale` : ''}${keep ? `, and a founder must keep ${Math.round(K.founderMin * 100)}%` : ''}.` : 'You don’t own any of these.'); if (o.limit > hi) no.push(`Prices can’t rise more than ${Math.round(K.halt * 100)}% in a week, so an order over ${usd(hi)} could never be filled.`); }
  // Judge Chappy calls this a wash trade. The engine cancels it and raises a flag.
  const cross = rest.find(r => r.firm === o.firm && r.side !== o.side && (r.week || 0) === (o.week || 0) && same(r.who, o.who) && (o.side === 'buy' ? o.limit >= r.limit : r.limit >= o.limit)); if (cross) no.push('You would be buying from yourself. That is against the rules, and it would be noticed.');
  return no;
}
// Tries a share sale on a copy of the town. part = how much of the company new owners would hold; min = lowest price, in today's shares.
// A dear company's shares are split inside the engine, which converts sell and min itself. split says how many each became. Luck will differ on the day.
export function tryListing(E, S, me, part, min = 0) {
  const can = E.exchange.canList(S, me); if (!can.ok) return can; const was = S.firms[me].shares, sell = Math.floor(was * part / (1 - part)), Z = JSON.parse(JSON.stringify(S)), r = E.exchange.list(Z, me, { sell, min });
  const after = Z.firms[me].shares, split = Math.max(1, Math.round((after - (r.ok ? r.sold : 0)) / was)); return { ...r, sell, split, shares: after, today: r.ok ? r.price * split : 0 };
}
