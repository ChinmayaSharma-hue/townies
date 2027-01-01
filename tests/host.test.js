// Two browsers, one town: both lock in, one month runs, and both work out exactly the same town.
import { makeTown } from '/web/town.js';
export default async (E, log) => {
  const all = {}, subs = {}, tell = k => (subs[k] || []).slice().forEach(f => f(all[k]));
  const page = me => { const mine = {}, store = { get: k => all[k], set: async (k, v) => { all[k] = v; tell(k); }, patch: async (k, f) => { all[k] = f(all[k]); tell(k); }, on: (k, f) => { (subs[k] ||= []).push(f); return () => { subs[k] = subs[k].filter(x => x !== f); }; }, mine: { get: k => mine[k], set: async (k, v) => { mine[k] = v; } } }; return makeTown({ store, me, other: me === 'A' ? 'B' : 'A' }); };
  const a = page('A'), b = page('B'); await a.start({ seed: 7 });
  for (let m = 1; m <= 3; m++) {
    await a.setDraft(d => ({ ...d, plan: m === 1 ? { new: [{ cat: 'food', name: 'Jam', q: 5, style: [0, 0, 0], local: .5, price: 500, make: 50 }] } : {} }));
    await a.lockIn(); if (a.month !== m - 1) throw new Error('the month ran before both were ready');
    await b.lockIn(); if (a.month !== m || b.month !== m) throw new Error(`after month ${m}: A is at ${a.month}, B at ${b.month}`);
    if (JSON.stringify(a.S) !== JSON.stringify(b.S)) throw new Error('the two browsers have different towns');
  }
  const c = page('A'); if (JSON.stringify(c.S) !== JSON.stringify(a.S)) throw new Error('reloading gives a different town'); log('3 months, same town in both and after a reload');
};
