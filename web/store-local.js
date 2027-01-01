// Pretend server for testing: everything stays in this browser, and two tabs (?me=A and ?me=B) act as the two players.
export function localStore(me) {
  const K = 'our-town:', subs = {}, here = {}, hear = {}, bc = new BroadcastChannel('our-town');
  const read = k => { const v = localStorage.getItem(K + k); return v === null ? undefined : JSON.parse(v); };
  const tell = (k, v) => (subs[k] || []).forEach(f => f(v));
  const set = async (k, v) => { localStorage.setItem(K + k, JSON.stringify(v)); tell(k, v); bc.postMessage({ k, v }); return v; };
  bc.onmessage = e => { const d = e.data; if (d.k) tell(d.k, d.v); else if (d.topic) (hear[d.topic] || []).forEach(f => f(d.data, d.from)); else if (d.here) { here[d.here] = Date.now(); if (d.ask) bc.postMessage({ here: me }); (subs['#here'] || []).forEach(f => f()); } };
  const on = (bag, k, f) => { (bag[k] ||= []).push(f); return () => { bag[k] = bag[k].filter(x => x !== f); }; };
  const store = { get: read, set, patch: async (k, f) => set(k, f(read(k))), on: (k, f) => on(subs, k, f), keys: async p => Object.keys(localStorage).filter(k => k.startsWith(K + p)).map(k => k.slice(K.length)), remove: async k => { localStorage.removeItem(K + k); tell(k, undefined); } };
  const mine = k => 'only:' + me + ':' + k; store.mine = { get: k => read(mine(k)), set: (k, v) => set(mine(k), v), on: (k, f) => on(subs, mine(k), f) };
  const live = { send: (topic, data) => bc.postMessage({ topic, data, from: me }), on: (t, f) => on(hear, t, f), here: () => ['A', 'B'].filter(p => p === me || Date.now() - (here[p] || 0) < 9000), onHere: f => on(subs, '#here', f) };
  bc.postMessage({ here: me, ask: 1 }); setInterval(() => bc.postMessage({ here: me }), 4000); return { store, live };
}
