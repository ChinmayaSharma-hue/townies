// Long runs over several seeds. arg: {seeds, months, grow, hh}
export default async (E, log, a = {}) => {
  a = { seeds: [1, 2, 3, 4, 5, 6], months: 120, ...(a || {}) }; const tot = {}, add = (k, v) => { (tot[k] ||= []).push(v); }, line = [];
  for (const s of a.seeds) {
    const S = E.create(s); if (a.grow) { S.test = { grow: a.grow }; S.map.districts.push({ id: 1, name: 'North', x: 30, y: 25, zone: 'homes', lots: 500 }, { id: 2, name: 'South', x: 70, y: 78, zone: 'homes', lots: 600 }); } const path = []; let t0 = performance.now(), cut = 0, same = 0, stay = 0, prev = null;
    if (a.big) { S.test = { ...(S.test || {}), big: a.big }; S.map.districts.push({ id: 3, name: 'East', x: 72, y: 40, zone: 'homes', lots: 130 * a.big }); S.firms.mill.jobs *= a.big; S.firms.farm.jobs *= a.big; }
    for (let t = 1; t <= a.months; t++) {
      if (a.stop && t > a.stop) S.test.grow = 0;
      E.month(S, {}, { check: t < 20 || t % 20 === 0 }); const P = S.people, X = S.housing, jobs = Math.max(1, P.work);
      if (t % 12 === 0) { const now = {}; for (const h of S.hh) for (const p of h.people) if (p.job) { now[p.id] = [p.job, p.wage]; const o = prev?.[p.id]; if (o && o[0] === p.job) { stay++; if (p.wage < o[1]) cut++; else if (p.wage === o[1]) same++; } } prev = now; path.push(`${S.hh.length}hh u${(P.uAvg * 100).toFixed(0)} v${(X.vac * 100).toFixed(0)} r${X.rent.toFixed(2)} p${X.price.toFixed(2)}`); }
      if (t > (a.skip || 12)) { add('u', P.u); add('sep', (P.quits + P.laid + P.moves) / jobs); add('layoffs', P.laid / jobs); add('hires', (P.hires + P.moves) / jobs); add('vacRate', P.unfilled / (jobs + P.unfilled)); add('empty', X.vac); add('own', X.owners); add('mood', S.hh.reduce((n, h) => n + h.mood, 0) / S.hh.length); add('came', P.came / S.hh.length); add('went', P.went / S.hh.length);
        const r = S.hh.filter(h => h.tenure === 'rent' && h.inc > 0).map(h => E.state.homeOf(S, h.home)?.rent / (h.incAvg / .86)).filter(Number.isFinite).sort((x, y) => x - y); add('rentShare', r[r.length >> 1] || 0); const i = S.hh.map(h => h.incAvg / .86 * 12).sort((x, y) => x - y)[S.hh.length >> 1]; const v = S.homes.map(k => k.value).sort((x, y) => x - y)[S.homes.length >> 1]; add('pti', v / i); add('mom', Math.abs(X.mom)); add('started', X.started / S.homes.length); }
    }
    line.push(`seed ${s}: ${((performance.now() - t0) / a.months).toFixed(1)}ms/mo  ${path.filter((_, i) => i % (a.every || 2) === 0 || i === path.length - 1).join(' | ')}  cuts ${(cut / stay * 100).toFixed(1)}% same ${(same / stay * 100).toFixed(0)}%  pop ${S.hh.reduce((n, h) => n + h.people.length, 0)} kids ${S.hh.reduce((n, h) => n + h.people.filter(p => p.stage === 'child').length, 0)} old ${S.hh.reduce((n, h) => n + h.people.filter(p => p.stage === 'retired').length, 0)} res ${(S.bank.reserves / 1e8).toFixed(1)}M`);
  }
  line.forEach(l => log(l)); const o = {}; for (const k in tot) { const v = tot[k], m = v.reduce((x, y) => x + y, 0) / v.length; o[k] = +m.toFixed(4); } return o;
};
