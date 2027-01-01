// Invariants after every month, with random and silly player decisions. arg {seeds, months}
export default async (E, log, a) => {
  const junk = [NaN, -5, 1e18, 'x', null, undefined, {}, [], Infinity, 0]; let offers = 0, yes = 0, fired = 0; const why = {}; let warn = null, wmax = 0;
  for (const seed of [11, 12, 13]) {
    const S = E.create(seed); S.test = { grow: seed === 12 ? .05 : 0 }; if (seed === 12) S.map.districts.push({ id: 1, name: 'N', x: 30, y: 25, zone: 'homes', lots: 400 }); let r = seed; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, J = () => junk[Math.floor(R() * junk.length)];
    for (let t = 1; t <= 120; t++) {
      const all = S.hh.flatMap(h => h.people.map(p => [p, h])), pk = () => all[Math.floor(R() * all.length)], plan = k => { const mine = E.state.staffOf(S, k); return { fire: R() < .1 && mine.length ? [mine[0].p.id, J()] : R() < .05 ? J() : undefined, raise: R() < .2 && mine.length ? { [mine[0].p.id]: mine[0].p.wage * 1.1, r1: J() } : J(), poach: R() < .5 ? { person: pk()[0].id, wage: R() < .2 ? J() : (pk()[0].wage || 200000) * (1 + R() * .6) } : R() < .2 ? [J(), { person: J(), wage: J() }] : J() }; };
      S.firms.A.jobs = 6; S.firms.B.jobs = 4; if (t % 12 === 0) for (const k of ['A', 'B']) E.books.raise(S, S.firms[k], 'w:away', 9000000);
      if (t === 60) { S.council.services.school = 0; S.council.services.clinic = 0; } if (t === 70) S.council.minWage = 260000; if (t === 90) { const x = Object.values(S.firms).find(f => f.kind === 'shop' && f.alive); if (x) x.alive = false; }
      E.month(S, { A: plan('A'), B: plan('B') }, { check: true });
      for (const o of S.people.talk) { if (o.kind === 'offer') { offers++; if (o.yes) yes++; if (Object.keys(why).length < 400) why[o.why.replace(/^[A-Z]\w+ /, '')] = 1; } else fired++; }
      const H = new Set(S.hh.map(h => h.id)), K = {}; for (const k of S.homes) { K[k.id] = k; if (k.hh && !H.has(k.hh)) throw new Error('ghost tenant'); if (/^h\d/.test(k.owner) && !H.has(k.owner)) throw new Error('ghost owner ' + k.owner); if (/^h\d/.test(k.owner) && k.owner !== k.hh) throw new Error('owner elsewhere'); if (!Number.isInteger(k.value) || !Number.isInteger(k.rent) || k.rent < 0) throw new Error('home numbers ' + JSON.stringify(k)); }
      for (const h of S.hh) { if (!h.people.length) throw new Error('empty household'); if (h.home && K[h.home].hh !== h.id) throw new Error('home mismatch'); if (h.tenure === 'own' && K[h.home]?.owner !== h.id) throw new Error('tenure'); if (!(h.mood >= 0 && h.mood <= 100)) throw new Error('mood'); for (const p of h.people) { if (p.job && p.job !== 'away' && p.job !== 'town' && p.job !== 'bank' && !S.firms[p.job]?.alive) throw new Error('ghost job'); if (p.job && !(p.wage > 0) || !Number.isFinite(p.wage) || !(p.skill > .4)) throw new Error('wage ' + JSON.stringify(p)); wmax = Math.max(wmax, p.wage); if (p.job && p.stage !== 'adult') throw new Error('working ' + p.stage); } }
      for (const id in S.acc) if (/^h\d/.test(id) && !H.has(id)) throw new Error('ghost account'); for (const L of S.bank.loans) if (L.bal > 0 && /^h\d/.test(L.who) && !H.has(L.who)) throw new Error('ghost loan'); if (JSON.stringify(S).includes('null,null,null,null')) warn = 'nulls';
    }
  }
  Object.keys(why).filter((_, i) => i % 9 === 0).slice(0, 14).forEach(w => log(w)); return { offers, yes, fired, wmax, warn };
};
