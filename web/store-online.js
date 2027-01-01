// The real shared store, for two computers. Same shape as store-local.js; the other half is server/home.py.
// Everything small is loaded first, so get() answers at once. A change shows here straight away, goes to the server in order, and if the other player
// changed the same thing first, the change is worked out again on top of theirs (patch functions must be safe to run twice).
// town: and council: keys decide what happens to the town, so those only show once the server has agreed.
const SURE = /^(town|council):/, LAZY = /^(library:snd|post:words):/, sleep = ms => new Promise(r => setTimeout(r, ms)), txt = v => v === undefined ? null : JSON.stringify(v), val = s => s === null || s === undefined ? undefined : JSON.parse(s);
export async function onlineStore() {
  const first = await (await fetch('/api/all')).json(), me = first.me, tab = Math.random().toString(36).slice(2) + Date.now().toString(36), boxes = [new Map(), new Map()], subs = {}, hear = {}, hereSubs = []; let skew = first.now - Date.now(), rev = first.rev, who = [me], down = false, left = 0, note = null;
  const key = (m, k) => (m ? 'm' : 's') + k, tell = (m, k) => { const s = boxes[m].get(k)?.shown ?? null; (subs[key(m, k)] || []).slice().forEach(f => { try { f(val(s)); } catch (e) { console.error(e); } }); };
  const slot = (m, k) => { let c = boxes[m].get(k); if (!c) boxes[m].set(k, c = { v: null, ver: 0, shown: null, ops: [], busy: false }); return c; };
  const redo = c => { let s = c.v; for (const op of c.ops) if (!op.sure && !op.in) { op.from = s; s = op.out = op.f(s); } return s; };
  function take(x) { const m = x.m ? 1 : 0, c = slot(m, x.k); if (x.ver <= c.ver && !(x.ver === 0 && c.ver === 0)) return; if (c.ops[0] && x.op === c.ops[0].id) c.ops[0].in = true;   // our own change, heard back before the answer
    c.ver = x.ver; c.v = x.gone ? null : x.lazy ? '""' : x.v; c.lazy = !!x.lazy; show(m, x.k, c); }
  function show(m, k, c) { const s = redo(c); if (s !== c.shown) { c.shown = s; tell(m, k); } }
  const banner = (t, reload) => { if (!note) { note = document.createElement('div'); note.setAttribute('role', 'status'); note.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:99;background:#7c2016;color:#fff5e1;padding:8px 16px;border-radius:10px;font-weight:700;max-width:92vw'; document.body.append(note); } note.hidden = !t; note.textContent = t || ''; if (reload) { const b = document.createElement('button'); b.className = 'btn alt'; b.style.marginLeft = '12px'; b.textContent = 'Load it'; b.onclick = () => location.reload(); note.append(b); } };
  let old = false; const state = () => { if (!old) banner(down ? (left ? 'Not connected. Your changes are waiting here, so keep this page open.' : 'Not connected. Trying again.') : ''); };
  async function post(path, body) { for (let wait = 400; ; wait = Math.min(8000, wait * 1.7)) { try { const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (r.status === 401) { location.reload(); await sleep(1e9); } if (r.status < 500) return [r.status, await r.json()]; } catch {} down = true; state(); await sleep(wait); } }
  async function flush(m, k, c) {
    if (c.busy) return; c.busy = true; left++;
    while (c.ops.length) { const op = c.ops[0]; let out; try { out = op.sure || op.from !== c.v ? op.f(c.v) : op.out; } catch (e) { c.ops.shift(); show(m, k, c); op.no(e); continue; }
      if (out === c.v && !c.lazy) { c.ops.shift(); show(m, k, c); op.yes(val(out)); continue; }
      const base = op.force ? -1 : c.ver, [code, r] = await post('/api/put', { k, m, v: out, base, op: op.id });
      if (code === 200) { c.ops.shift(); if (r.ver > c.ver) { c.ver = r.ver; c.lazy = LAZY.test(k); c.v = c.lazy && out !== null ? '""' : out; } show(m, k, c); op.yes(val(out)); }
      else if (code === 409) { c.ver = r.ver; c.v = r.gone ? null : r.v; op.id = tab + (++n); show(m, k, c); }
      else { c.ops.shift(); show(m, k, c); const e = new Error(r.why === 'big' ? 'That is too big to keep.' : r.why === 'full' ? 'The town has no room left.' : 'The server would not keep that.'); e.name = code === 413 ? 'QuotaExceededError' : 'Error'; op.no(e); } }
    c.busy = false; left--; state();
  }
  let n = 0; const write = (m, k, f, force) => new Promise((yes, no) => { const c = slot(m, k), op = { f, force, yes, no, id: tab + (++n), sure: !m && SURE.test(k) }; if (!op.sure) { op.from = c.shown; try { op.out = f(c.shown); } catch (e) { return no(e); } } c.ops.push(op); if (!op.sure && op.out !== c.shown) { c.shown = op.out; tell(m, k); } flush(m, k, c); });
  const on = (bag, k, f) => { (bag[k] ||= []).push(f); return () => { bag[k] = bag[k].filter(x => x !== f); }; };
  const get = (m, k) => { const c = boxes[m].get(k); if (c?.lazy && c.shown !== null) return fetch('/api/get?' + (m ? 'm=1&' : '') + 'k=' + encodeURIComponent(k)).then(r => { if (!r.ok) throw new Error('Could not fetch that.'); return r.json(); }).then(r => val(r.v)); return val(c?.shown); };
  const side = m => ({ get: k => get(m, k), set: (k, v) => { const s = txt(v); return write(m, k, () => s, true); }, on: (k, f) => on(subs, key(m, k), f) });
  const store = { ...side(0), patch: (k, f) => write(0, k, s => { const r = f(val(s)); return r === undefined ? s : txt(r); }), keys: async p => [...boxes[0]].filter(([k, c]) => k.startsWith(p) && c.shown !== null).map(([k]) => k), remove: k => write(0, k, () => null, true).then(() => {}), mine: side(1) };
  let out = [], timer = 0; const live = { send: (topic, data) => { out.push([topic, data]); timer ||= setTimeout(() => { const all = out.slice(-60); out = []; timer = 0; fetch('/api/live', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tab, all }) }).catch(() => {}); }, 60); }, on: (t, f) => on(hear, t, f), here: () => who.slice(), onHere: f => { hereSubs.push(f); return () => hereSubs.splice(hereSubs.indexOf(f) >>> 0, 1); } };
  const setHere = a => { const b = [...new Set([...a, me])].sort(); if (b.join() !== who.join()) { who = b; hereSubs.slice().forEach(f => f()); } };
  first.items.forEach(take); let heard = Date.now(), es = null;
  function connect() { es?.close(); heard = Date.now(); es = new EventSource(`/api/live?tab=${tab}&since=${rev}`); const got = (kind, f) => es.addEventListener(kind, e => { heard = Date.now(); if (e.lastEventId) rev = Math.max(rev, +e.lastEventId || 0); f(JSON.parse(e.data)); });
    got('hello', h => { skew = h.now - Date.now(); down = false; h.items.forEach(take); if (h.build !== first.build) { old = true; banner('There is a newer version of the town.', true); } else state(); }); got('kv', take); got('live', ([t, d, from]) => (hear[t] || []).slice().forEach(f => f(d, from))); got('here', setHere);
    es.onerror = () => { down = true; setHere([]); state(); if (es.readyState === 2) setTimeout(connect, 3000); }; }
  connect(); addEventListener('online', connect); addEventListener('beforeunload', e => { if (left) e.preventDefault(); }); addEventListener('visibilitychange', () => { if (!document.hidden && es.readyState !== 1) connect(); });
  return { me, store, live, now: () => Date.now() + skew };
}
