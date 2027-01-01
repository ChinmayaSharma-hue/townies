import { start, step, check } from './lib.js';
export default async (E, log, arg) => {
  const T = E.trade, CK = E.data.CK, towns = ['oldquay', 'sootley', 'marrowfield'], bad = [NaN, -1, 1e99, Infinity, null, undefined, '5', 'x', {}, [], '__proto__', 'constructor', 0, .1, .3, 5000, true]; let months = 0; const t0 = performance.now(); let signed = 0, broke = 0;
  for (const seed of arg || [1, 2, 3, 4, 5, 6]) {
    const S = start(E, seed); let r = seed * 9973; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, B = () => bad[Math.floor(R() * bad.length)], any = a => a[Math.floor(R() * a.length)]; const ps = CK.slice(0, 6).map(c => E.state.newProduct(S, S.firms[any(['A', 'B', 'CR', 'store'])], { cat: c, q: 1 + R() * 9, local: R() }));
    for (let m = 0; m < 240; m++) step(E, S, () => {
      months++; for (const p of ps) { T.buyMaterials(S, S.firms[p.firm], p, R() < .2 ? B() : Math.floor(R() * 300)); check(E, S, 'materials'); for (const t of towns) p.export[t] = R() < .3 ? B() : p.price * (.5 + R()); if (R() < .05) p.export = B() === null ? null : {}; p.export ||= {}; }
      for (const h of S.hh.slice(0, 12)) T.buyImport(S, h, S.products['imp:' + any(CK)], R() < .1 ? B() : Math.ceil(R() * 4)); check(E, S, 'imports'); for (const h of S.hh.slice(0, 12)) E.money.pay(S, 'w:away', h.id, 20000, 'test');
      if (R() < .15) S.council.tariff[any([...towns, 'all', ...CK])] = R() < .3 ? B() : R() * .4; if (R() < .1) S.council.tariff = {};
      if (R() < .3) { const d = { town: R() < .9 ? any(towns) : B(), kind: any(['open', 'quota', 'supply', 'siding', B()]), months: B(), ours: R() < .5 ? .05 : B(), theirs: R() < .5 ? .02 : B(), cat: R() < .9 ? any(CK) : B(), max: B(), units: R() < .5 ? 20 : B() }; T.forecastDeal(S, d); if (T.sign(S, d).ok) signed++; check(E, S, 'sign'); }
      if (R() < .05 && S.trade.deals.length) { T.breakDeal(S, any(S.trade.deals).id); broke++; } T.breakDeal(S, B()); for (const t of [...towns, B()]) { T.mood(S, t); T.quoteExport(S, any(ps).id, t, B()); T.landed(S, any(CK), t); T.forecastTariff(S, t, B()); } T.materialCost(S, any(CK), B(), B());
      if (R() < .004) { S.firms.rail.alive = false; } if (R() < .004) S.firms.farm.alive = false;
    });
  }
  return { months, signed, broke, ms_per_month_with_checks: +((performance.now() - t0) / months).toFixed(2) };
};
