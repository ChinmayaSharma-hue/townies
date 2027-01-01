// Shares and money are never made or lost, whatever the players send.
import { town, check } from './ex-util.js';
export default async (E, log, a) => {
  const out = []; for (let seed = 1; seed <= 6; seed++) {
    const S = town(E, seed * 31, seed % 2 ? 60 : 250), R = (() => { let s = seed * 77; return () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9E3779B9 | 0, (s >>> 0) / 4294967296); })(); const who = ['pA', 'pB', 'A', 'B', 'h3', 'w:funds', null], val = () => [1, 5, 50, 400, 3000, -5, NaN, 1e15, '7', null, Infinity, .5][Math.floor(R() * 12)];
    for (const k of ['pA', 'pB']) E.money.pay(S, 'w:away', k, 2e8, 'gift'); for (const k of ['A', 'B']) E.books.raise(S, S.firms[k], 'pA' === 'p' + k ? 'pA' : 'pB', 8e7); S.ex.cost.pA.A = S.firms.A.cap; let kinds = {};
    for (let m = 0; m < 240; m++) {
      const ids = Object.keys(S.firms).concat('nobody', '__proto__'), orders = Array.from({ length: Math.floor(R() * 14) }, () => { const f = ids[Math.floor(R() * ids.length)], px = S.ex.px[f] || 500; return { who: who[Math.floor(R() * 7)], firm: f, side: ['buy', 'sell', 'sell', 'buy', R() < .2 ? 'bid' : 'buy', 'x'][Math.floor(R() * 6)], n: val(), limit: R() < .8 ? px * (.7 + R() * .8) : val(), week: Math.floor(R() * 5), keep: R() < .3 }; });
      const plan = () => ({ dividend: R() < .1 ? 1e5 * R() * 50 : val(), founderPay: R() < .1 ? 3e5 : undefined, buyback: R() < .2 ? 1e6 * R() : undefined, split: R() < .01 ? 3 : undefined, list: R() < .1 ? { sell: R() * 6000, old: R() * 2000, min: val() } : undefined, bid: R() < .03 ? { who: 'pA', firm: 'tea', price: 3000 * R() } : undefined });
      if (m % 60 === 59) { const f = S.firms[['paper', 'grocer', 'store', 'tea'][m / 60 | 0]]; f.alive = false; }               // a failure now and then
      if (m % 25 === 24 && S.hh.length > 40) { const h = S.hh[3]; E.exchange.handover(S, h.id); E.money.pay(S, h.id, 'w:away', E.money.bal(S, h.id), 'moved-out'); delete S.acc[h.id]; S.hh.splice(3, 1); E.state.touch(S); }
      E.month(S, { A: plan(), B: plan(), orders }, { check: true }); check(E, S, 'seed ' + seed + ' month ' + m); if (m === 120) { const c = JSON.parse(JSON.stringify(S)); if (JSON.stringify(c) !== JSON.stringify(S)) throw new Error('not plain'); }
    } for (const g of S.ex.flags) kinds[g.kind] = (kinds[g.kind] || 0) + 1; out.push({ seed, listed: Object.values(S.firms).filter(f => f.listed).length, kinds, unfilled: S.last.unfilled || 0, inv: Object.values(S.firms).filter(f => f.inv).map(f => f.id + ':' + f.inv / 100) });
  } const a1 = town(E, 5), b1 = town(E, 5); for (let i = 0; i < 30; i++) { E.month(a1, {}); E.month(b1, {}); } if (JSON.stringify(a1) !== JSON.stringify(b1)) throw new Error('not repeatable'); return out;
};
