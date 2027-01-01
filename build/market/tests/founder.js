// Can one person with $30,000 and an idea make a living? Simple, sensible play; no cleverness.
export default async (E, log, a) => {
  a ||= {}; const [s0, s1] = a.seeds || [1, 6], out = {};
  const ideas = { cafe: { q: 6, mark: 1.5 }, treats: { q: 6, mark: 1.5 }, play: { q: 6, mark: 1.5 }, clothes: { q: 6, mark: 1.5 }, books: { q: 6, mark: 1.5 }, home: { q: 6, mark: 1.5 }, 'cafe cheap': { cat: 'cafe', q: 3, mark: 1.3 }, 'cafe silly price': { cat: 'cafe', q: 6, mark: 4 }, 'cafe odd style': { cat: 'cafe', q: 6, mark: 1.5, style: [1, 1, -1] }, 'play odd style': { cat: 'play', q: 6, mark: 1.5, style: [1, 1, -1] } };
  for (const name in ideas) { const I = ideas[name], cat = I.cat || name, pf = [], cash = []; for (let sd = s0; sd <= s1; sd++) { const S = E.create(sd), f = S.firms.A, t = [0, 1, 2].map(i => S.hh.reduce((x, h) => x + h.taste[i], 0) / S.hh.length);
      const u = E.firms.unitCost(S, f, { cat, q: I.q, local: .2, products: [] }).mat * 1 + E.data.CATS[cat].hrs * E.data.hrsQ(I.q) / .7 * 1625, D = { A: { new: [{ cat, name: 'Thing', q: I.q, style: I.style || t, price: Math.round(u * I.mark * 1.06), make: 'auto', ads: 15000 }], pitch: { Thing: 2 } } };
      for (let i = 0; i < 12; i++) { E.month(S, D, { check: true }); delete D.A; const p = S.products[f.products[0]]; if (p && i > 1 && !D.A) D.A = { products: { [p.id]: { ads: i < 4 ? 15000 : 5000 } } }; }
      pf.push(f.hist.map(h => Math.round(h.profit / 100))); cash.push(S.acc.A / 100); }
    out[name] = pf[0].map((_, i) => Math.round(pf.reduce((x, r) => x + r[i], 0) / pf.length)).join(' ') + ' | cash ' + Math.round(cash.reduce((x, y) => x + y, 0) / cash.length); }
  for (const k in out) log(k.padEnd(18), out[k]);
};
