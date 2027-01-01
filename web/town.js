// The one running town, shared by every screen. See docs/HOST.md.
// Both browsers hold the same seed and the same log of decisions, and each works the town out for itself: the engine gives the same answer every time.
import * as E from '/engine/index.js';
const K = { start: 'town:start', log: t => 'town:log:' + t, lock: t => 'town:lock:' + t, council: t => 'town:council:' + t, draft: 'town:draft' };
export function makeTown({ store, me, other }, preset) {
  let S = null, begun = '', told = -1; const subs = new Set();
  const start = () => store.get(K.start) || preset || { seed: 1 };
  const tell = why => subs.forEach(f => { try { f(S, why); } catch (e) { console.error(e); } });
  function build() { const o = start(); S = E.create(o.seed, o.households ? { households: o.households } : {}); for (let i = 0; i < (o.skip || 0); i++) E.month(S, {}); begun = JSON.stringify(o); }
  function catchUp(why) {
    if (!S || begun !== JSON.stringify(start())) build();
    for (let D; (D = store.get(K.log(S.t + 1)));) E.month(S, JSON.parse(JSON.stringify(D)));
    watch(); if (told !== S.t || why === 'start') { told = S.t; tell(why || 'month'); }
  }
  let offs = [];
  function watch() { offs.forEach(f => f()); const t = S.t + 1; offs = [store.on(K.log(t), () => catchUp('month')), store.on(K.lock(t), () => { tell('lock'); settle(); }), store.on(K.council(t), () => tell('council'))]; }
  const clean = d => ({ plan: d?.plan || {}, orders: d?.orders || [] });
  // Runs when both are in. Both browsers may get here at once: the first decision written stays.
  async function settle(alone) {
    const t = S.t + 1, l = store.get(K.lock(t)) || {}; if (store.get(K.log(t)) || !(l.A && l.B || alone && l[me])) return;
    const D = { A: clean(l.A).plan, B: clean(l.B).plan, council: store.get(K.council(t)) || {}, orders: [...clean(l.A).orders, ...clean(l.B).orders] };
    await store.patch(K.log(t), v => v || D); catchUp('month');
  }
  const draft = () => { const d = store.mine.get(K.draft); return d && d.t === S.t + 1 ? d : { t: S.t + 1, plan: {}, orders: [] }; };
  const town = {
    E, get S() { return S; }, get month() { return S.t; },
    on: f => (subs.add(f), () => subs.delete(f)),
    draft, setDraft: fn => { if (town.locked()[me]) return Promise.resolve(false); const d = fn(JSON.parse(JSON.stringify(draft()))); d.t = S.t + 1; const r = store.mine.set(K.draft, d); tell('draft'); return r; },
    locked: () => { const l = store.get(K.lock(S.t + 1)) || {}; return { A: !!l.A, B: !!l.B }; },
    lockIn: () => { const d = clean(draft()); return store.patch(K.lock(S.t + 1), l => ({ ...(l || {}), [me]: d })); },
    unlock: () => store.patch(K.lock(S.t + 1), l => { const n = { ...(l || {}) }; if (!n[other]) delete n[me]; return n; }),
    council: () => store.get(K.council(S.t + 1)) || {}, setCouncil: fn => store.patch(K.council(S.t + 1), c => fn({ ...(c || {}) })),
    alone: () => settle(true),
    start: o => store.patch(K.start, v => v || o).then(() => { build(); catchUp('start'); }), started: () => !!store.get(K.start),
  };
  store.on(K.start, () => catchUp('start')); catchUp('start'); return town;
}
