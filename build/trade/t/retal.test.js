import { start, step } from './lib.js';
export default async (E, log) => {
  // B exports clothes and toys to Sootley. We put a 20% tariff on Sootley at month 12 and take it off at month 30. Compare with a twin that never did.
  const T = E.trade, go = tar => { const S = start(E, 21), f = S.firms.A, ps = ['clothes', 'play'].map(c => { const p = E.state.newProduct(S, f, { cat: c, q: 6, local: 0 }); for (const t of ['sootley', 'oldquay']) p.export[t] = Math.round(E.data.CATS[c].base * .95); return p; }); const r = []; for (let i = 0; i < 60; i++) { if (tar && i === 12) S.council.tariff.sootley = .2; if (tar && i === 30) S.council.tariff = {}; step(E, S, () => { for (const p of ps) T.buyMaterials(S, f, p, Math.max(0, 260 - p.stock)); }); const n = S.world.neigh.sootley; r.push({ t: n.tariff, hit: n.hit, w: n.warmth, u: ps.map(p => p.sent.sootley || 0) }); } return { r, S }; };
  const a = go(false), b = go(true), at = m => ({ month: m + 1, theirTariff: b.r[m].t, hit: b.r[m].hit, warmth: [a.r[m].w, b.r[m].w], clothes: [a.r[m].u[0], b.r[m].u[0]], toys: [a.r[m].u[1], b.r[m].u[1]] }); for (const m of [11, 13, 15, 23, 29, 35, 44, 59]) log(at(m));
  b.S.news.filter(n => n.kind === 'trade' && /Sootley/.test(n.text)).forEach(n => log(n.t + ': ' + n.text));
  // Deals: what each town says to the same offers, and what an open deal does to warmth and tariffs.
  const S = start(E, 22); for (let i = 0; i < 6; i++) step(E, S); for (const t of Object.keys(E.data.NEIGH)) for (const d of [{ kind: 'open', ours: 0, theirs: 0 }, { kind: 'open', ours: .1, theirs: 0 }, { kind: 'quota', cat: 'food', max: 50000 }, { kind: 'supply', cat: 'treats', units: 40 }, { kind: 'siding' }]) { const r = T.forecastDeal(S, { town: t, months: 24, ...d }); log(t, d.kind, r.likely, r.why, r.lines || ''); }
};
