// Forecasts for the page: ask(S, me, plan) -> rehearsals, run in a worker (or here, if workers are not allowed).
import * as E from '/engine/index.js'; import { once, digest } from './rehearse.js';
export function forecaster(onDone, { runs = 16 } = {}) {
  let w = null, id = 0, sent = '', timer = 0, here = false, asked = null;
  const finish = (k, r) => { if (k !== id) return; if (r.error) { console.error('rehearsal', r.error); onDone({ error: r.error }); } else onDone(digest(r.runs)); };
  const local = async q => { const out = []; try { for (let k = 0; k < runs; k++) { out.push(once(E, q.json, q.me, JSON.parse(q.plan), k)); if (k % 2) await new Promise(r => setTimeout(r)); if (q.id !== id) return; } finish(q.id, { runs: out }); } catch (e) { finish(q.id, { error: String(e) }); } };
  const begin = () => { try { w = new Worker('/web/screens/worker.js', { type: 'module' }); w.onmessage = e => { if (!e.data.ready) finish(e.data.id, e.data); }; w.onerror = e => { e.preventDefault?.(); w = null; here = true; if (asked) local(asked); }; } catch { here = true; } };
  begin();
  return {
    ask(S, me, plan, wait = 220) { const my = ++id; clearTimeout(timer); timer = setTimeout(() => { const json = JSON.stringify(S), q = asked = { id: my, json, me, plan: JSON.stringify(plan) }; if (here || !w) return local(q); const key = S.seed + ':' + S.t; w.postMessage({ id: my, town: key === sent ? undefined : json, me, plan: q.plan, runs }); sent = key; }, wait); },
    stop() { id++; clearTimeout(timer); w?.terminate(); w = null; },
  };
}
