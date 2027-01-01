// Averages over several towns, one line a year, many numbers. node build/economy/sim.mjs engine '{"n":60,"months":84,"seeds":[1,2],"play":["cheap","trend","grow"],"check":1,"K":{"firms":{"open":0.2}}}'
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [dir, argS] = process.argv.slice(2), a = { n: 60, months: 84, seeds: [1], ...JSON.parse(argS || '{}') }, u = f => pathToFileURL(path.resolve(dir, f)).href;
const E = await import(u('index.js')), B = await import(u('bots.js')); for (const k in a.K || {}) { const M = await import(u(k + '.js')); Object.assign(M.K, a.K[k]); }
const med = x => { if (!x.length) return NaN; const s = x.slice().sort((p, q) => p - q); return s[s.length >> 1]; }, mean = x => x.length ? x.reduce((p, q) => p + q, 0) / x.length : NaN;
const out = [];
for (const seed of a.seeds) {
  const S = E.create(seed, { households: a.n, ...(a.speed !== undefined ? { speed: a.speed } : {}) }), born = {}, died = {}, pa = a.play && B.player(a.play[0], 'A', seed), pb = a.play && B.player(a.play[1], 'B', seed), pol = a.play && B.POLICIES[a.play[2]]; const years = []; let ms = 0, acc = [], seen = new Set(Object.keys(S.firms));
  for (let t = 1; t <= a.months; t++) {
    const D = a.play ? { A: pa.plan(S), B: pb.plan(S), council: pol(S) } : {}; const t0 = performance.now(); E.month(S, D, { check: !!a.check }); const dt = performance.now() - t0; ms += dt;
    for (const id in S.firms) if (!seen.has(id)) { seen.add(id); if (S.firms[id].kind === 'shop') born[id] = t; } for (const g of S.mk.graves) if (g.kind === 'shop' && !died[g.id]) died[g.id] = g.died;
    const r = S.stats[S.stats.length - 1]; let sold = 0, lost = 0; for (const id in S.products) { const p = S.products[id]; if (!p.firm.startsWith('w:') && S.firms[p.firm]?.kind === 'shop') { const h = p.hist[p.hist.length - 1]; if (h) { sold += h.sold * h.price; lost += h.lost * h.price; } } }
    acc.push({ u: r.unemployment, lost, sold, gap: r.gap, dt, infl: r.infl, sv: r.saving, late: r.late, rs: r.rentShare, goal: r.score.town });
    if (t % 12 === 0) {
      const mg = [], sm = [0, 0]; let shop = 0, anch = 0; for (const h of S.hh) for (const p of h.people) { const k = S.firms[p.job]?.kind; if (k === 'shop') shop++; if (k === 'anchor') anch++; }
      for (const id in S.firms) { const f = S.firms[id]; if (f.kind !== 'shop' || f.hist.length < 6) continue; let p = 0, s = 0; for (const h of f.hist.slice(-12)) { p += h.profit - (h.other || 0); s += (h.sales || 0) + (h.export || 0); } if (s > 0) { mg.push(p / s); sm[0] += p; sm[1] += s; } }
      const inc = S.hh.reduce((x, h) => x + h.incAvg, 0) * 12, nb = Object.values(born).filter(b => b <= t - 12).length, d1 = Object.keys(born).filter(k => born[k] <= t - 12 && died[k] && died[k] - born[k] < 12).length, yr = S.st.years[S.st.years.length - 1];
      years.push({ y: t / 12, hh: S.hh.length, un: 100 * mean(acc.map(x => x.u)), anch, shop, shops: Object.values(S.firms).filter(f => f.kind === 'shop').length, medM: 100 * med(mg), aggM: 100 * sm[0] / sm[1], res: 100 * S.bank.reserves / inc, town: 100 * S.acc.town / inc, lost: 100 * acc.reduce((p, x) => p + x.lost, 0) / acc.reduce((p, x) => p + x.lost + x.sold, 1), nb, d1, dall: Object.keys(died).length, gap: 100 * mean(acc.map(x => x.gap)), agap: 100 * mean(acc.map(x => Math.abs(x.gap))), infl: 100 * r.infl, save: 100 * mean(acc.map(x => x.sv)), late: 100 * mean(acc.map(x => x.late)), roe: 100 * (S.bank.x.prof.reduce((p, q) => p + q, 0)) / S.bank.equity, rs: 100 * r.rentShare, goal: yr?.town, wage: S.people.market / 100, ms: mean(acc.map(x => x.dt)), A: r.score.Aworth / 1e5, B: r.score.Bworth / 1e5, lots: r.lots, debt: 100 * r.townDebt / Math.max(1, S.council.x.revYear), imp: 100 * r.importShare });
      acc = [];
    }
  }
  out.push(years);
}
if (a.raw) console.log(JSON.stringify(out)); else { const ks = Object.keys(out[0][0]); console.log(ks.join('\t')); out[0].forEach((_, i) => console.log(ks.map(k => { const v = mean(out.map(o => o[i][k])); return Math.abs(v) >= 100 ? v.toFixed(0) : +v.toFixed(1); }).join('\t'))); console.log('hh per seed at end:', out.map(o => o[o.length - 1].hh).join(' ')); }
