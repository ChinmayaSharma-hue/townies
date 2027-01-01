import { start, step } from './lib.js';
export default async (E, log) => {
  const T = E.trade, S = start(E, 31); let id = null; const r = [];
  for (let i = 0; i < 40; i++) { if (i === 8) { S.world.neigh.marrowfield.warmth = 75; id = T.sign(S, { town: 'marrowfield', kind: 'quota', cat: 'food', max: 300000, months: 24 }); } const p = S.products['imp:food']; step(E, S, () => { const u = 250 * Math.pow(p.price / 2400, -2.5) / 60; S.hh.forEach((h, k) => { E.money.pay(S, 'w:away', h.id, 20000, 'test'); T.buyImport(S, h, p, Math.floor(u + ((k * 7 + i) % 10) / 10)); }); }); r.push([p.from, p.price, Math.round(S.trade.flow[p.from].shop.food / 100), +(S.trade.deals[0]?.premium || 0).toFixed(2)]); }
  log(id); for (const i of [6, 9, 12, 16, 22, 28, 31, 33, 39]) log(i + 1, r[i]); S.news.filter(n => n.kind === 'trade').forEach(n => log(n.t + ': ' + n.text));
};
