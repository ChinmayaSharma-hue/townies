// The town's memory: one Durable Object with its own small database. Everything both players share, and everything private, goes through here.
// Each request here may compute for 30 seconds (Durable Objects limits page, footnote 4), so the slow password check lives here, not in worker.js.
// server/local.py does the same in Python. Change both together and run server/tests/suite.py against both.
import { DurableObject } from 'cloudflare:workers';
import { BUILD } from './build-id.js';

export const K = {
  value: 102400, key: 200, keys: 20000, all: 20e6,        // bytes per value, letters per key, number of keys, bytes of all values together
  plan: 102400, zip: 6e6, state: 12e6, part: 1e6,         // a plan; a save squeezed and unsqueezed; size of the pieces a save is cut into
  keep: 20, backup: 45e6, lease: 60,                      // versions kept besides the monthly ones; biggest backup; seconds to run a month
  burst: 600, refill: 1,                                  // writes at once, then writes per second, per player: keeps a runaway tab under 100,000 rows a day
  live: 16384, frames: 60, sockets: 8,                    // bytes per live batch, batches a second, open tabs per player
  rounds: 6, iterations: 100000,                          // password hashing: the host allows at most 100,000 per call, so six calls in a row
  free: 5, first: 30, longest: 3600, strangers: 100,      // free wrong tries, first wait, longest wait (seconds), tries an hour for all unknown devices together
  setup: 1800, site: 43200, player: 60 * 86400, silent: 150, // how long each kind of sign-in lasts, seconds; silence after which a tab counts as gone
};
const P = ['A', 'B'], other = w => (w === 'A' ? 'B' : 'A'), enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
class Stop extends Error { constructor(status, error, more) { super(error); this.status = status; this.body = { error, ...more }; } }
const stop = (status, error, more) => { throw new Stop(status, error, more); };
const json = (body, status = 200, more = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...more } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => new Uint8Array((s.match(/../g) || []).map(x => parseInt(x, 16)));
const sha = async x => hex(await crypto.subtle.digest('SHA-256', typeof x === 'string' ? enc.encode(x) : x));
const token = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const equal = (a, b) => a.byteLength === b.byteLength && crypto.subtle.timingSafeEqual(a, b); // both sides are always 32-byte hashes
const cookieOf = (req, name) => { const m = ('; ' + (req.headers.get('cookie') || '')).match(new RegExp('; ' + name + '=([\\w-]{43})(?:;|$)')); return m ? m[1] : ''; };
const put = (name, v, age) => `${name}=${v}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`;
const isText = (x, min, max) => typeof x === 'string' && x.length >= min && x.length <= max;
const isInt = x => Number.isInteger(x) && x >= 0 && x < 1e9;
const parse = (s, why = 'bad') => { try { return JSON.parse(s); } catch { stop(400, why); } };
const size = s => enc.encode(s).byteLength;

async function slow(secret, rec, pepper, label) { // label ties a hash to its use, pepper lives outside the database
  const mac = await crypto.subtle.importKey('raw', enc.encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  let k = await crypto.subtle.sign('HMAC', mac, enc.encode(label + '\0' + secret.normalize('NFKC')));
  for (let i = 0; i < rec.rounds; i++) {
    const key = await crypto.subtle.importKey('raw', k, 'PBKDF2', false, ['deriveBits']);
    k = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array([...unhex(rec.salt), i]), iterations: rec.iterations }, key, 256);
  }
  return new Uint8Array(k);
}
async function gather(stream, max) {
  const r = stream.getReader(), out = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.byteLength; if (n > max) { r.cancel().catch(() => {}); stop(413, 'big'); } out.push(value); }
  const all = new Uint8Array(n); let at = 0; for (const c of out) { all.set(c, at); at += c.byteLength; } return all;
}
async function bytes(req, max) { if (+(req.headers.get('content-length') || 0) > max) stop(413, 'big'); return req.body ? gather(req.body, max) : new Uint8Array(); }
async function body(req, max = 300000) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) stop(415, 'bad');
  const b = await bytes(req, max); let x; try { x = JSON.parse(dec.decode(b)); } catch { stop(400, 'bad'); }
  if (!x || typeof x !== 'object' || Array.isArray(x)) stop(400, 'bad'); return x;
}
async function unzip(b, max) { try { return await gather(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')), max); } catch (e) { if (e instanceof Stop) throw e; stop(400, 'bad'); } }
const weakPin = p => /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);
const badKey = k => !isText(k, 1, K.key) || /[\u0000-\u001f\u007f\ud800-\udfff]/.test(k.replace(/[\ud800-\udbff][\udc00-\udfff]/g, '')) || k.startsWith('only:');

export class Town extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS kv(o TEXT, k TEXT, v TEXT, ver INTEGER, rev INTEGER, ops TEXT, PRIMARY KEY(o, k)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS session(id TEXT PRIMARY KEY, level TEXT, who TEXT, made INTEGER, seen INTEGER, label TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS device(id TEXT PRIMARY KEY, who TEXT, made INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS tries(id TEXT PRIMARY KEY, n INTEGER, at INTEGER, until INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS plan(month INTEGER, who TEXT, body TEXT, PRIMARY KEY(month, who)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS save(id INTEGER PRIMARY KEY, month INTEGER, at INTEGER, who TEXT, kind TEXT, hash TEXT, size INTEGER, base INTEGER, checked TEXT);
      CREATE TABLE IF NOT EXISTS part(save INTEGER, n INTEGER, b BLOB, PRIMARY KEY(save, n)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY, at INTEGER, who TEXT, what TEXT);`);
    if (!this.meta('epoch')) this.meta('epoch', token());
    const m = this.one('SELECT max(rev) r, sum(length(v)) s, count(v) c FROM kv'); this.rev = m.r || 0; this.bytes = m.s || 0; this.count = m.c || 0; // kept in memory: saves a row per write
    this.budget = {};
  }
  // small helpers
  q(s, ...a) { return this.sql.exec(s, ...a).toArray(); }
  one(s, ...a) { return this.q(s, ...a)[0]; }
  meta(k, v) { if (v === undefined) { const r = this.one('SELECT v FROM meta WHERE k=?', k); return r ? JSON.parse(r.v) : null; } this.q('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)); return v; }
  tx(f) { if (this.inside) return f(); this.inside = true; try { return this.ctx.storage.transactionSync(f); } finally { this.inside = false; } } // all or nothing, and safe to use inside itself
  log(who, what) { this.q('INSERT INTO log(at,who,what) VALUES(?,?,?)', Date.now(), who || '', what); this.q('DELETE FROM log WHERE id <= (SELECT max(id) FROM log) - 200'); }
  async hash(secret, label) { const rec = { rounds: K.rounds, iterations: K.iterations, salt: hex(crypto.getRandomValues(new Uint8Array(16))) }; rec.hash = hex(await slow(secret, rec, this.env.PEPPER, label)); return rec; }
  async check(secret, rec, label) { return equal(await slow(secret, rec, this.env.PEPPER, label), unhex(rec.hash)); }

  async fetch(req) { try { return await this.route(req); } catch (e) { if (e instanceof Stop) return json(e.body, e.status); console.error(e && e.stack || e); return json({ error: 'broken' }, 500); } }

  async session(req) {
    const t = cookieOf(req, '__Host-s'); if (!t) return null;
    const id = await sha(t), s = this.one('SELECT * FROM session WHERE id=?', id), now = Date.now(); if (!s) return null;
    if (now - s.seen > K[s.level] * 1000) { this.q('DELETE FROM session WHERE id=?', id); return null; }
    if (s.level === 'player' && now - s.seen > 864e5) this.q('UPDATE session SET seen=? WHERE id=?', now, id); // once a day, so using the site keeps you signed in
    return s;
  }
  async open(level, who, req, old) { // a new token every time somebody gets further in, so an older one is worth nothing
    const t = token(), now = Date.now(), ua = req.headers.get('user-agent') || '', id = await sha(t);
    const label = [/iPhone|iPad|Android|Windows|Mac OS|Linux/.exec(ua)?.[0] || 'Unknown device', /Edg|OPR|Firefox|Chrome|Safari/.exec(ua)?.[0] || ''].join(' ').trim();
    if (old) this.q('DELETE FROM session WHERE id=?', old.id);
    this.q('DELETE FROM session WHERE (level=? AND seen<?) OR (level=? AND seen<?) OR (level=? AND seen<?)', 'setup', now - K.setup * 1e3, 'site', now - K.site * 1e3, 'player', now - K.player * 1e3);
    this.q('INSERT INTO session(id,level,who,made,seen,label) VALUES(?,?,?,?,?,?)', id, level, who, now, now, label);
    return ['set-cookie', put('__Host-s', t, K[level])];
  }

  // Guessing. A wrong try is counted before the slow check starts, so sending many at once gains nothing. Devices that have signed in before have
  // their own count, so a stranger can use up the strangers' tries but can never shut out a device the players already use.
  async tries(ids) {
    const now = Date.now();
    for (const id of ids) {
      const r = this.one('SELECT * FROM tries WHERE id=?', id); if (!r) continue;
      if (id === 'all' ? now - r.at < 36e5 && r.n >= K.strangers : now < r.until) stop(429, 'wait', { wait: Math.ceil(((id === 'all' ? r.at + 36e5 : r.until) - now) / 1000) });
    }
    for (const id of ids) {
      const r = this.one('SELECT * FROM tries WHERE id=?', id), fresh = !r || now - r.at > (id === 'all' ? 36e5 : 864e5), n = fresh ? 1 : r.n + 1;
      const until = id === 'all' || n < K.free ? 0 : now + Math.min(K.longest, K.first * 2 ** (n - K.free)) * 1000;
      this.q('INSERT INTO tries(id,n,at,until) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET n=excluded.n, at=excluded.at, until=excluded.until', id, n, id === 'all' && !fresh ? r.at : now, until);
    }
    this.q('DELETE FROM tries WHERE at<?', now - 864e5);
  }
  forgive(ids) { for (const id of ids) id === 'all' ? this.q('UPDATE tries SET n=max(0,n-1) WHERE id=?', id) : this.q('DELETE FROM tries WHERE id=?', id); }
  async device(req) { const t = cookieOf(req, '__Host-d'), id = t && await sha(t); return (id && this.one('SELECT * FROM device WHERE id=?', id)) || null; }
  async address(req) { // never stored as it is. An IPv6 home has many addresses, so only its first half counts
    let ip = req.headers.get('cf-connecting-ip') || '?'; if (ip.includes(':')) { const [a, b] = ip.split('::'), x = a.split(':'); ip = (b === undefined ? x : [...x, 0, 0, 0, 0]).slice(0, 4).join(':'); }
    return (await sha(this.env.PEPPER + '|' + ip)).slice(0, 24);
  }
  code() { const c = (this.env.SETUP_CODE || '').trim(); return c.length >= 20 ? c : ''; }
  async checkPin(req, who, pin) { // returns the device, if it has been used by this player before
    if (!isText(pin, 4, 8) || !/^\d+$/.test(pin)) stop(400, 'pin');
    const d = await this.device(req), known = d && d.who.includes(who), ids = [known ? `p:${who}:${d.id.slice(0, 24)}` : 'p:' + who]; await this.tries(ids);
    const rec = this.meta('pin:' + who); if (!rec || !(await this.check(pin, rec, 'pin:' + who))) stop(403, 'wrong');
    this.forgive(ids); return { d, known };
  }

  async route(req) {
    const url = new URL(req.url), at = req.method + ' ' + url.pathname, s = await this.session(req);
    if (at === 'GET /in/who') return json({ level: s ? s.level : '' });
    if (at === 'GET /api/door') {
      if (!s) return json({ level: '' });
      const more = s.level === 'setup' ? { again: !!this.meta('site'), names: this.meta('names') } : { names: this.meta('names') };
      return json({ level: s.level, ...more, ...(s.level === 'player' ? { me: s.who, must: !!this.meta('pin:' + s.who).must } : {}) });
    }
    if (at === 'POST /api/enter') return this.enter(req, s);
    if (!s) stop(401, 'out');
    if (at === 'POST /api/leave') { this.end(s.id); return json({ ok: 1 }, 200, { 'set-cookie': put('__Host-s', '', 0) }); }
    if (at === 'POST /api/setup') return this.setup(req, s);
    if (s.level === 'setup') stop(403, 'no');
    if (at === 'POST /api/pin') return this.pin(req, s);
    if (s.level !== 'player') stop(403, 'no');
    const me = s.who;
    if (at === 'POST /api/pin/change') {
      const b = await body(req); if (!isText(b.new, 4, 8) || !/^\d+$/.test(b.new) || weakPin(b.new) || b.new === b.old) stop(400, 'weak');
      await this.checkPin(req, me, b.old); this.meta('pin:' + me, { ...(await this.hash(b.new, 'pin:' + me)), must: false });
      for (const x of this.q('SELECT id FROM session WHERE who=? AND id<>?', me, s.id)) this.end(x.id); this.log(me, 'changed PIN'); return json({ ok: 1 });
    }
    if (this.meta('pin:' + me).must) stop(403, 'new-pin'); // somebody else chose this PIN, so it opens nothing until it has been changed
    if (url.pathname === '/live') return this.join(req, s);
    const m = { 'GET /api/sessions': 'sessions', 'POST /api/sessions/end': 'endOne', 'POST /api/password': 'password', 'POST /api/name': 'name', 'GET /api/turn': 'turnGet', 'GET /api/turn/past': 'past',
      'POST /api/turn/lock': 'lock', 'POST /api/turn/unlock': 'unlock', 'POST /api/turn/claim': 'claim', 'POST /api/turn/renew': 'renew', 'POST /api/turn/release': 'release', 'PUT /api/turn/result': 'result', 'POST /api/turn/confirm': 'confirm',
      'GET /api/saves': 'saves', 'GET /api/save': 'saveGet', 'PUT /api/save': 'savePut', 'POST /api/save/restore': 'saveBack', 'GET /api/backup': 'backup', 'POST /api/ticket': 'ticket', 'PUT /api/restore': 'restore', 'POST /api/restore/undo': 'undo' }[at];
    if (!m) stop(404, 'no'); const r = await this[m](req, me, url.searchParams, s); return r instanceof Response ? r : json(r || { ok: 1 });
  }

  // ---- getting in
  async enter(req, s) {
    const b = await body(req, 4000); if (!isText(b.password, 1, 200)) stop(400, 'bad');
    const d = await this.device(req), ids = d ? ['e:' + d.id.slice(0, 24)] : ['i:' + await this.address(req), 'all']; await this.tries(ids);
    const word = b.password.trim(), site = this.meta('site'), code = this.code();
    let level = site && await this.check(word, site, 'site') ? 'site' : '', used = '';
    if (!level && code) { used = await sha('code|' + code); const same = equal(unhex(await sha('code|' + word)), unhex(used)); if (same && !(this.meta('used') || []).includes(used)) level = 'setup'; }
    if (!level) stop(403, 'wrong');
    this.forgive(ids); const c = await this.open(level, level === 'setup' ? used : '', req, s); return json({ level }, 200, Object.fromEntries([c]));
  }
  async setup(req, s) { // first time, and later to recover with a new code: then it only changes what is filled in
    if (s.level !== 'setup') stop(403, 'no');
    const b = await body(req, 8000), again = !!this.meta('site'), n = b.names || {}, p = b.pins || {}, me = b.me;
    if (!P.includes(me)) stop(400, 'bad');
    if ((b.password || !again) && !isText((b.password || '').trim?.(), 10, 200)) stop(400, 'password');
    for (const w of P) { if ((n[w] || !again) && (!isText(n[w], 1, 40) || !n[w].trim() || /[\u0000-\u001f<>]/.test(n[w]))) stop(400, 'names'); if ((p[w] || !again) && (!isText(p[w], 4, 8) || !/^\d+$/.test(p[w]) || weakPin(p[w]))) stop(400, 'weak'); }
    if (again && !p[me]) stop(400, 'weak');
    const site = b.password && await this.hash(b.password.trim(), 'site'), pins = {}; for (const w of P) if (p[w]) pins[w] = { ...(await this.hash(p[w], 'pin:' + w)), must: w !== me };
    const used = this.meta('used') || []; if (used.includes(s.who)) stop(403, 'no'); // two people finishing at once: only the first counts
    this.meta('used', [...used, s.who]); if (site) this.meta('site', site); for (const w in pins) this.meta('pin:' + w, pins[w]);
    const old = this.meta('names') || {}; this.meta('names', { A: (n.A || old.A).trim(), B: (n.B || old.B).trim() });
    for (const x of this.q('SELECT id FROM session')) this.end(x.id); this.q('DELETE FROM tries');
    this.log(me, again ? 'used a recovery code; changed: ' + [site && 'password', ...Object.keys(pins).map(w => 'PIN of ' + w)].filter(Boolean).join(', ') : 'set the site up');
    return this.welcome(req, null, me, null);
  }
  async pin(req, s) {
    const b = await body(req, 4000); if (!P.includes(b.who)) stop(400, 'bad'); const { d, known } = await this.checkPin(req, b.who, b.pin);
    if (!known) this.log(b.who, 'came in on a new device'); return this.welcome(req, s, b.who, d);
  }
  async welcome(req, s, who, d) {
    const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); h.append(...(await this.open('player', who, req, s)));
    if (d) { if (!d.who.includes(who)) this.q('UPDATE device SET who=? WHERE id=?', d.who + who, d.id); } else { const t = token(); this.q('INSERT INTO device(id,who,made) VALUES(?,?,?)', await sha(t), who, Date.now()); h.append('set-cookie', put('__Host-d', t, 34560000)); }
    return new Response(JSON.stringify({ level: 'player', me: who, must: !!this.meta('pin:' + who).must }), { headers: h });
  }
  end(id) { this.q('DELETE FROM session WHERE id=?', id); for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && a.sid === id && !a.dead) { ws.serializeAttachment({ ...a, dead: 1 }); try { ws.close(4001, 'signed out'); } catch {} } } this.sayHere(); }
  async password(req, me, q, s) {
    const b = await body(req); if (!isText(b.new, 1, 200) || b.new.trim().length < 10) stop(400, 'password'); if (!isText(b.old, 1, 200)) stop(400, 'bad');
    const d = await this.device(req), ids = ['e:' + (d ? d.id.slice(0, 24) : s.id.slice(0, 24))]; await this.tries(ids);
    if (!(await this.check(b.old.trim(), this.meta('site'), 'site'))) stop(403, 'wrong'); this.forgive(ids);
    this.meta('site', await this.hash(b.new.trim(), 'site')); for (const x of this.q('SELECT id FROM session WHERE id<>?', s.id)) this.end(x.id); this.log(me, 'changed the site password');
  }
  async name(req, me) { const b = await body(req); if (!isText(b.name, 1, 40) || !b.name.trim() || /[\u0000-\u001f<>]/.test(b.name)) stop(400, 'names'); const n = this.meta('names'); n[me] = b.name.trim(); this.meta('names', n); this.say({ t: 'names', names: n }); }
  async sessions(req, me, q, s) { return { sessions: this.q('SELECT id,made,seen,label FROM session WHERE who=? AND level=? ORDER BY seen DESC', me, 'player').map(x => ({ ...x, id: x.id.slice(0, 16), here: x.id === s.id })), log: this.q('SELECT at,who,what FROM log ORDER BY id DESC LIMIT 40') }; }
  async endOne(req, me, q, s) { const b = await body(req); for (const x of this.q('SELECT id FROM session WHERE who=?', me)) if (b.id === 'others' ? x.id !== s.id : x.id.slice(0, 16) === b.id) this.end(x.id); }

  // ---- live connection, and the store that rides on it
  async join(req, s) {
    if ((req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') stop(426, 'bad');
    const mine = this.ctx.getWebSockets(s.who).filter(w => !w.deserializeAttachment()?.dead); while (mine.length >= K.sockets) { const w = mine.shift(); w.serializeAttachment({ ...w.deserializeAttachment(), dead: 1 }); try { w.close(4002, 'too many tabs'); } catch {} }
    const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1], [s.who]); pair[1].serializeAttachment({ who: s.who, sid: s.id, seen: Date.now() });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  sockets(who) { return this.ctx.getWebSockets(who).filter(w => { const a = w.deserializeAttachment(); return a && !a.dead; }); }
  send(ws, m) { try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch {} }
  say(m, who, but) { const t = JSON.stringify(m); for (const ws of this.sockets(who)) if (ws !== but) this.send(ws, t); }
  here() { const now = Date.now(); return P.filter(p => this.sockets(p).some(w => now - w.deserializeAttachment().seen < K.silent * 1000)); }
  sayHere(but) { this.say({ t: 'here', here: this.here() }, undefined, but); }
  async webSocketClose(ws) { const a = ws.deserializeAttachment(); if (a) ws.serializeAttachment({ ...a, dead: 1 }); try { ws.close(); } catch {} this.sayHere(ws); }
  async webSocketError(ws) { return this.webSocketClose(ws); }
  async webSocketMessage(ws, text) {
    const a = ws.deserializeAttachment(); if (!a || a.dead) return; const now = Date.now();
    if (typeof text !== 'string' || text.length > 2 * K.value + 4000) return this.send(ws, { t: 'no', why: 'big' });
    let m; try { m = JSON.parse(text); } catch { return this.send(ws, { t: 'no', why: 'bad' }); } if (!m || typeof m !== 'object') return;
    if (now - a.seen > 20000 || m.t === 'hi') { a.seen = now; ws.serializeAttachment(a); }
    if (m.t === 'h') return this.send(ws, { t: 'here', here: this.here() });
    if (m.t === 'l') return this.relay(ws, a, m, text, now);
    if (m.t === 'w') return this.write(ws, a, m);
    if (m.t === 'hi') {
      const epoch = this.meta('epoch'), full = m.epoch !== epoch || !isInt(m.since) || m.since > this.rev, since = full ? 0 : m.since;
      this.send(ws, { t: 'hi', me: a.who, names: this.meta('names'), here: this.here(), build: BUILD, epoch, full, turn: this.view(a.who), now });
      let items = [], n = 0; const rows = this.q(`SELECT o,k,v,ver,rev FROM kv WHERE (o='' OR o=?) AND rev>?${full ? ' AND v IS NOT NULL' : ''}`, a.who, since);
      for (const r of rows) { items.push([r.o ? 1 : 0, r.k, r.v, r.ver]); n += (r.v || '').length + r.k.length + 40; if (n > 500000) { this.send(ws, { t: 'kv', items }); items = []; n = 0; } }
      this.send(ws, { t: 'kv', items, rev: this.rev, last: 1 }); this.sayHere(ws);
    }
  }
  relay(ws, a, m, text, now) { // cursors and the like: passed on, never stored
    if (text.length > K.live || !Array.isArray(m.m)) return; const f = (this.frames ||= new Map()), x = f.get(ws) || { s: 0, n: 0 }, sec = Math.floor(now / 1000); if (x.s !== sec) { x.s = sec; x.n = 0; } f.set(ws, x); if (++x.n > K.frames) return;
    this.say({ t: 'l', from: a.who, m: m.m.filter(e => Array.isArray(e) && isText(e[0], 1, 100)).slice(0, 50) }, undefined, ws);
  }
  spend(who, n = 1) { const now = Date.now() / 1000, b = (this.budget[who] ||= { n: K.burst, t: now }); b.n = Math.min(K.burst, b.n + (now - b.t) * K.refill); b.t = now; if (b.n < n) return Math.ceil((n - b.n) / K.refill); b.n -= n; return 0; }
  write(ws, a, m) { // m: id, mine, k, v (text, or null to remove), base (only for patch: the version the change was made from)
    const no = (why, more) => this.send(ws, { t: 'no', id: m.id, why, ...more }); if (!isText(m.id, 8, 40) || /\s/.test(m.id)) return no('bad'); if (badKey(m.k)) return no('key');
    if (m.v !== null) { if (typeof m.v !== 'string') return no('bad'); if (size(m.v) > K.value) return no('big'); try { JSON.parse(m.v); } catch { return no('bad'); } }
    const o = m.mine ? a.who : '', r = this.one('SELECT * FROM kv WHERE o=? AND k=?', o, m.k), ver = r ? r.ver : 0, ops = r ? r.ops.split(' ') : [];
    if (ops.includes(m.id)) return this.send(ws, { t: 'ok', id: m.id, ver, v: r.v }); // sent twice because the answer got lost: done already
    if (m.base !== undefined && m.base !== ver) return no('old', { v: r ? r.v : null, ver });
    if (m.v === null && (!r || r.v === null)) return this.send(ws, { t: 'ok', id: m.id, ver, v: null });
    const grow = (m.v || '').length - ((r && r.v) || '').length; if (grow > 0 && (this.bytes + grow > K.all || (!r && this.count >= K.keys))) return no('full');
    const wait = this.spend(a.who); if (wait) return no('slow', { wait });
    this.keep(o, m.k, m.v, ver + 1, [...ops, m.id].slice(-8).join(' ').trim()); this.send(ws, { t: 'ok', id: m.id, ver: ver + 1, v: m.v, rev: this.rev });
    this.say({ t: 'kv', items: [[o ? 1 : 0, m.k, m.v, ver + 1]], rev: this.rev }, o || undefined, ws);
  }
  keep(o, k, v, ver, ops) { // the only place that writes the store
    const r = this.one('SELECT length(v) n FROM kv WHERE o=? AND k=?', o, k); this.rev++;
    this.q('INSERT INTO kv(o,k,v,ver,rev,ops) VALUES(?,?,?,?,?,?) ON CONFLICT(o,k) DO UPDATE SET v=excluded.v, ver=excluded.ver, rev=excluded.rev, ops=excluded.ops', o, k, v, ver, this.rev, ops);
    this.bytes += (v || '').length - ((r && r.n) || 0); this.count += (v === null ? 0 : 1) - (r && r.n !== null ? 1 : 0);
  }

  // ---- turns. phase: plan (waiting for both) -> ready (both in, plans open) -> run (one tab holds the lease) -> plan of the next month
  turn() { return this.meta('turn') || { phase: 'plan', last: null }; }
  now() { return this.one("SELECT id,month,at,who,kind,hash,size,base FROM save WHERE kind<>'undo' ORDER BY id DESC LIMIT 1") || null; }
  view(me) {
    const t = this.turn(), s = this.now(), month = s ? s.month + 1 : 0, p = Object.fromEntries(this.q('SELECT who,body FROM plan WHERE month=?', month).map(r => [r.who, r.body])), open = t.phase !== 'plan', on = t.phase === 'run' && Date.now() < t.until;
    return { month, save: s, phase: t.phase === 'run' && !on ? 'ready' : t.phase, locked: { A: !!p.A, B: !!p.B }, mine: p[me] ? JSON.parse(p[me]) : null, plans: open ? { A: JSON.parse(p.A), B: JSON.parse(p.B) } : null, run: on ? { by: t.by, until: t.until } : null, last: t.last };
  }
  sayTurn() { for (const p of P) this.say({ t: 'turn', turn: this.view(p) }, p); }
  at(b, me) { const v = this.view(me); if (b.month !== v.month || !v.save || b.base !== v.save.id) stop(409, v.save ? 'stale' : 'no-town', { turn: v }); return v; } // an old tab learns here that the world has moved on
  async turnGet(req, me) { return { turn: this.view(me) }; }
  async lock(req, me) {
    const b = await body(req), v = this.at(b, me); if (b.plan === undefined || b.plan === null) stop(400, 'bad'); const text = JSON.stringify(b.plan); if (size(text) > K.plan) stop(413, 'big');
    if (v.phase !== 'plan') { if (JSON.stringify(v.mine) === text) return { turn: v }; stop(409, 'shut', { turn: v }); }
    this.q('INSERT INTO plan(month,who,body) VALUES(?,?,?) ON CONFLICT(month,who) DO UPDATE SET body=excluded.body', v.month, me, text);
    if (v.locked[other(me)]) this.meta('turn', { ...this.turn(), phase: 'ready' }); this.sayTurn(); return { turn: this.view(me) };
  }
  async unlock(req, me) { const b = await body(req), v = this.at(b, me); if (v.phase !== 'plan') stop(409, 'shut', { turn: v }); this.q('DELETE FROM plan WHERE month=? AND who=?', v.month, me); this.sayTurn(); return { turn: this.view(me) }; }
  async claim(req, me) { // two clicks at once: the database sees one first, and the other is told who has it
    const b = await body(req), v = this.at(b, me); if (b.build !== undefined && b.build !== BUILD) stop(409, 'old-code', { build: BUILD });
    if (v.phase === 'plan') stop(409, 'waiting', { turn: v }); if (v.phase === 'run') stop(409, 'taken', { turn: v });
    const lease = token(); this.meta('turn', { ...this.turn(), phase: 'run', by: me, lease, until: Date.now() + K.lease * 1000 }); this.sayTurn(); return { lease, seconds: K.lease, turn: this.view(me) };
  }
  holds(t, lease) { return t.phase === 'run' && typeof lease === 'string' && t.lease === lease; }
  async renew(req, me) { const b = await body(req), t = this.turn(); if (!this.holds(t, b.lease)) stop(409, 'lease', { turn: this.view(me) }); this.meta('turn', { ...t, until: Date.now() + K.lease * 1000 }); return { seconds: K.lease }; }
  async release(req, me) { const b = await body(req), t = this.turn(); if (!this.holds(t, b.lease)) stop(409, 'lease', { turn: this.view(me) }); this.meta('turn', { phase: 'ready', last: t.last }); this.sayTurn(); }
  async upload(req, me, q) {
    const wait = this.spend(me, 10); if (wait) stop(429, 'wait', { wait }); const zip = await bytes(req, K.zip), raw = await unzip(zip, K.state), hash = await sha(raw);
    if (hash !== q.get('hash')) stop(400, 'hash'); let x; try { x = JSON.parse(dec.decode(raw)); } catch { stop(400, 'bad'); } if (!x || typeof x !== 'object' || Array.isArray(x)) stop(400, 'bad'); return { zip, hash };
  }
  add(me, kind, month, { zip, hash }, base) {
    return this.tx(() => {
      const id = (this.one('SELECT max(id) m FROM save').m || 0) + 1; this.q('INSERT INTO save(id,month,at,who,kind,hash,size,base,checked) VALUES(?,?,?,?,?,?,?,?,?)', id, month, Date.now(), me, kind, hash, zip.byteLength, base, '');
      for (let n = 0; n * K.part < zip.byteLength; n++) this.q('INSERT INTO part(save,n,b) VALUES(?,?,?)', id, n, zip.slice(n * K.part, (n + 1) * K.part)); this.prune(); return id;
    });
  }
  prune() { // the last 20 versions, and the last version of every month for good
    const seen = new Set(); let n = 0, undo = 0;
    for (const r of this.q('SELECT id,month,kind FROM save ORDER BY id DESC')) { const keep = r.kind === 'undo' ? undo++ < 1 : n++ < K.keep || !seen.has(r.month); if (r.kind !== 'undo') seen.add(r.month); if (!keep) { this.q('DELETE FROM part WHERE save=?', r.id); this.q('DELETE FROM save WHERE id=?', r.id); } }
  }
  blob(id) { const p = this.q('SELECT b FROM part WHERE save=? ORDER BY n', id).map(r => new Uint8Array(r.b)), all = new Uint8Array(p.reduce((a, b) => a + b.length, 0)); let at = 0; for (const x of p) { all.set(x, at); at += x.length; } return all; }
  async result(req, me, q) {
    const month = +q.get('month'), base = +q.get('base'), up = await this.upload(req, me, q), t = this.turn(), v = this.view(me); // nothing below waits, so nobody can slip in between
    if (t.last && t.last.month === month && t.last.hash === up.hash && t.last.base === base && v.save && v.save.id === t.last.save) return { already: 1, turn: v };
    if (!this.holds(t, q.get('lease'))) stop(409, 'lease', { turn: v }); this.at({ month, base }, me);
    const id = this.add(me, 'month', month, up, base); this.meta('turn', { phase: 'plan', last: { month, hash: up.hash, by: me, save: id, base, check: null } }); this.q('DELETE FROM plan WHERE month<?', month - 24); this.sayTurn(); return { turn: this.view(me) };
  }
  async past(req, me, q) { const t = this.turn(), m = +q.get('month'); if (!t.last || t.last.month !== m) stop(404, 'no'); const p = Object.fromEntries(this.q('SELECT who,body FROM plan WHERE month=?', m).map(r => [r.who, JSON.parse(r.body)])); return { ...t.last, plans: p }; }
  async confirm(req, me) {
    const b = await body(req), t = this.turn(); if (!t.last || t.last.month !== b.month) stop(409, 'stale', { turn: this.view(me) }); if (t.last.by === me) stop(409, 'own'); if (!isText(b.hash, 64, 64)) stop(400, 'bad');
    t.last.check = { who: me, ok: b.hash === t.last.hash, hash: b.hash, at: Date.now() }; this.meta('turn', t); this.q('UPDATE save SET checked=? WHERE id=?', t.last.check.ok ? 'same' : 'different', t.last.save); this.sayTurn(); return { check: t.last.check };
  }

  // ---- saves, backups
  async saves() { return { saves: this.q("SELECT id,month,at,who,kind,hash,size,base,checked FROM save WHERE kind<>'undo' ORDER BY id DESC"), undo: this.q("SELECT at,who FROM save WHERE kind='undo'")[0] || null }; }
  async saveGet(req, me, q) { const s = this.one("SELECT * FROM save WHERE id=? AND kind<>'undo'", +q.get('id') || 0); if (!s) stop(404, 'no'); return new Response(this.blob(s.id), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-hash': s.hash } }); }
  async savePut(req, me, q) { // founding the town, and changes between months that need no turn
    const month = +q.get('month'), base = +q.get('base'); if (!isInt(month) || !isInt(base)) stop(400, 'bad'); const up = await this.upload(req, me, q), v = this.view(me), s = v.save;
    if (s && s.hash === up.hash && s.base === base) return { already: 1, turn: v }; if ((s ? s.id : 0) !== base || (s && s.month !== month)) stop(409, 'stale', { turn: v }); if (v.phase !== 'plan' || v.locked.A || v.locked.B) stop(409, 'shut', { turn: v });
    this.add(me, s ? 'edit' : 'start', month, up, base); this.sayTurn(); return { turn: this.view(me) };
  }
  goBack(me, id) { const s = this.one("SELECT * FROM save WHERE id=? AND kind<>'undo'", id); if (!s) stop(404, 'no'); const n = this.add(me, 'back', s.month, { zip: this.blob(id), hash: s.hash }, id); this.q('DELETE FROM plan WHERE month>?', s.month); this.meta('turn', { phase: 'plan', last: null }); return n; }
  async saveBack(req, me) { // an old version is added again on top, so this can itself be taken back
    const b = await body(req); await this.checkPin(req, me, b.pin); const v = this.view(me); if (!v.save || v.save.id !== b.base) stop(409, 'stale', { turn: v }); if (v.phase === 'run') stop(409, 'taken', { turn: v }); if (!isInt(b.id)) stop(400, 'bad');
    this.goBack(me, b.id); this.log(me, 'went back to version ' + b.id); this.sayTurn(); return { turn: this.view(me) };
  }
  async backup(req, me) { // one line per thing. Holds what is shared and what this player can read; of the other's private keys only how many there are
    const rows = this.q("SELECT o,k,v FROM kv WHERE v IS NOT NULL AND (o='' OR o=?) ORDER BY o,k", me), s = this.now(), out = [JSON.stringify({ backup: 1, by: me, at: Date.now(), left: this.one("SELECT count(*) n FROM kv WHERE v IS NOT NULL AND o=?", other(me)).n })];
    for (const r of rows) out.push(JSON.stringify({ mine: r.o ? 1 : 0, k: r.k, v: r.v }));
    if (s) { const b = this.blob(s.id); let t = ''; for (let i = 0; i < b.length; i += 30000) t += btoa(String.fromCharCode(...b.subarray(i, i + 30000))); out.push(JSON.stringify({ save: { month: s.month, hash: s.hash }, zip: t })); }
    out.push(JSON.stringify({ end: out.length })); return new Response(out.join('\n') + '\n', { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="backup-${new Date().toISOString().slice(0, 10)}.txt"` } });
  }
  async ticket(req, me) { const b = await body(req); await this.checkPin(req, me, b.pin); const t = token(); this.meta('ticket', { id: await sha(t), who: me, until: Date.now() + 3e5 }); return { ticket: t }; }
  async restore(req, me) {
    const k = this.meta('ticket'); if (!k || k.who !== me || Date.now() > k.until || k.id !== await sha(req.headers.get('x-ticket') || '')) stop(403, 'ticket');
    let lines; try { lines = dec.decode(await bytes(req, K.backup)).trimEnd().split('\n').map(x => JSON.parse(x)); } catch (e) { if (e instanceof Stop) throw e; stop(400, 'bad'); }
    const head = lines.shift(), end = lines.pop(), items = [], seen = new Set(); let save = null, total = 0; if (!head || head.backup !== 1 || !end || end.end !== lines.length + 1) stop(400, 'bad'); if (head.by !== me) stop(403, 'other');
    for (const x of lines) {
      if (x && x.save) { if (save || !isInt(x.save.month) || typeof x.zip !== 'string') stop(400, 'bad'); let zip; try { zip = Uint8Array.from(atob(x.zip), c => c.charCodeAt(0)); } catch { stop(400, 'bad'); } if (zip.length > K.zip) stop(413, 'big'); const raw = await unzip(zip, K.state); if (await sha(raw) !== x.save.hash) stop(400, 'hash'); save = { zip, hash: x.save.hash, month: x.save.month }; continue; }
      if (!x || badKey(x.k) || typeof x.v !== 'string' || size(x.v) > K.value) stop(400, 'bad'); parse(x.v); const id = (x.mine ? me : '') + '\0' + x.k; if (seen.has(id)) stop(400, 'bad'); seen.add(id); total += x.v.length; items.push([x.mine ? me : '', x.k, x.v]);
    }
    if (total > K.all || items.length > K.keys) stop(413, 'full'); if (this.view(me).phase === 'run') stop(409, 'taken'); if (this.meta('ticket')?.id !== k.id) stop(403, 'ticket'); this.q("DELETE FROM meta WHERE k='ticket'");
    const before = this.now(); this.tx(() => {
      const all = enc.encode(JSON.stringify({ save: before ? before.id : 0, kv: this.q('SELECT o,k,v FROM kv WHERE v IS NOT NULL') })); this.add(me, 'undo', -1, { zip: all, hash: '' }, 0);
      this.fill(['', me], items); if (save) { this.add(me, 'back', save.month, save, 0); this.q('DELETE FROM plan WHERE month>?', save.month); this.meta('turn', { phase: 'plan', last: null }); }
    }); this.recount(); this.log(me, 'restored a backup'); this.say({ t: 'again' }); this.sayTurn();
  }
  fill(owners, items) { // make these owners' keys exactly the given ones
    const want = new Set(items.map(x => x[0] + '\0' + x[1])); for (const r of this.q('SELECT o,k,ver FROM kv WHERE v IS NOT NULL')) if (owners.includes(r.o) && !want.has(r.o + '\0' + r.k)) this.keep(r.o, r.k, null, r.ver + 1, '');
    for (const [o, k, v] of items) { const r = this.one('SELECT v,ver FROM kv WHERE o=? AND k=?', o, k); if (!r || r.v !== v) this.keep(o, k, v, (r ? r.ver : 0) + 1, ''); }
  }
  recount() { const m = this.one('SELECT max(rev) r, sum(length(v)) s, count(v) c FROM kv'); this.rev = m.r || 0; this.bytes = m.s || 0; this.count = m.c || 0; }
  async undo(req, me) {
    const b = await body(req); await this.checkPin(req, me, b.pin); const u = this.one("SELECT id FROM save WHERE kind='undo' ORDER BY id DESC LIMIT 1"); if (!u) stop(404, 'no'); if (this.view(me).phase === 'run') stop(409, 'taken');
    const x = JSON.parse(dec.decode(this.blob(u.id))); this.tx(() => { this.fill(['', 'A', 'B'], x.kv.map(r => [r.o, r.k, r.v])); if (x.save) this.goBack(me, x.save); this.q('DELETE FROM part WHERE save=?', u.id); this.q('DELETE FROM save WHERE id=?', u.id); });
    this.recount(); this.log(me, 'took back a restore'); this.say({ t: 'again' }); this.sayTurn();
  }
}
