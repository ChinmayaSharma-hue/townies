// One untouched town, summed up by year.
export default async (E, log, a) => { a ||= {};
  const S = E.create(a.seed || 1), yr = [], n = a.months || 120, { staffOf } = E.state; const t0 = performance.now(); let acc = {};
  const add = (k, v) => acc[k] = (acc[k] || 0) + v;
  for (let i = 0; i < n; i++) { const c0 = S.hh.reduce((x, h) => x + S.acc[h.id], 0), r0 = S.bank.reserves; E.month(S, {}, { check: true });
    const F = Object.values(S.firms), sh = F.filter(f => f.kind === 'shop'), sum = (g) => sh.reduce((x, f) => x + g(f.hist.at(-1) || {}), 0); const inc = S.hh.reduce((x, h) => x + h.inc, 0);
    add('save%', 100 * (S.hh.reduce((x, h) => x + S.acc[h.id], 0) - c0) / inc / 12); add('res', (S.bank.reserves - r0) / 100); const cats = Object.values(S.mk.cat); add('local%', 100 * cats.reduce((x, c) => x + c.here, 0) / cats.reduce((x, c) => x + c.spend, 0) / 12); add('lost%', 100 * cats.reduce((x, c) => x + c.lost, 0) / cats.reduce((x, c) => x + c.spend, 0) / 12);
    add('sales', sum(h => h.sales || 0) / 100 / 12); add('net%', 100 * sum(h => h.profit) / Math.max(1, sum(h => h.sales || 0)) / 12); add('gross%', 100 * sum(h => (h.sales || 0) + (h.cogs || 0)) / Math.max(1, sum(h => h.sales || 0)) / 12);
    if (S.t % 12 === 0) { const w = S.hh.flatMap(h => h.people).filter(p => p.stage === 'adult'); yr.push({ y: S.t / 12, ...Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, Math.round(v * 10) / 10])), un: +(100 * w.filter(p => !p.job).length / w.length).toFixed(1), shops: sh.length, staff: sh.map(f => staffOf(S, f.id).length).join(''), anchor: F.filter(f => f.kind === 'anchor').map(f => staffOf(S, f.id).length + '$' + Math.round(S.acc[f.id] / 1e5)).join(' '), svc: ['rail', 'power', 'build', 'land', 'CR'].map(k => S.firms[k] ? staffOf(S, k).length + '$' + Math.round(S.acc[k] / 1e5) : '-').join(' '), P: +S.mk.P.toFixed(3), hhk: Math.round(S.hh.reduce((x, h) => x + S.acc[h.id], 0) / S.hh.length / 1e5), dead: S.mk.graves.length }); acc = {}; } }
  if (!a.quiet) yr.forEach(y => log(y)); log('ms a month', +((performance.now() - t0) / n).toFixed(1)); return a.quiet ? yr : S.mk.graves.slice(-12).map(g => `${g.name} ${g.born}-${g.died}`);
};
