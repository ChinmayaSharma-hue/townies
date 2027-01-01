// Long quiet runs: does the town hold together with nobody playing, and do the accounts agree?
export default async (E, log, arg) => {
  const { seed = 1, months = 120, speed = 0 } = arg || {}; const S = E.create(seed, { speed }); const t0 = performance.now(); let worst = 0;
  for (let i = 0; i < months; i++) { const a = performance.now(); E.month(S, {}, { check: true }); worst = Math.max(worst, performance.now() - a); }
  const keys = ['hh', 'gdp', 'gap', 'cpi', 'infl', 'rate', 'unemployment', 'vacancies', 'wage', 'saving', 'mood', 'rentMedian', 'owners', 'empty', 'firms', 'losing', 'margin', 'exports', 'imports', 'townCash', 'townDebt', 'townIn', 'townOut', 'approval', 'reserves', 'loans', 'mortgages', 'late', 'losses', 'bankCapital', 'labourShare', 'openness'];
  for (const r of S.stats.filter((r, i) => (i + 1) % 12 === 0 || i < 2)) log(r.t + ' ' + keys.map(k => k + '=' + (Math.abs(r[k]) >= 100000 ? (r[k] / 100000).toFixed(0) + 'k' : r[k])).join(' '));
  const last = S.stats[S.stats.length - 1]; log('balance', last.balance, 'missing max', Math.max(...S.stats.map(r => Math.abs(r.balance.missing))), 'gap max', Math.max(...S.stats.slice(1).map(r => Math.abs(r.gap))));
  log('flow', Object.fromEntries(Object.entries(S.flow).map(([k, v]) => [k, Math.round(v / 100)]))); log('bop', Object.fromEntries(Object.entries(S.world.bop).map(([k, v]) => [k, Math.round(v / 100)])));
  return { ms: (performance.now() - t0) / months, worst, quality: S.council.quality, years: S.st.years.map(y => [y.town, y.met]) };
};
