"""Stand-in for the real host, for this laptop only. Python standard library, nothing to install.

    python server/local.py                 then open http://localhost:8710 in two different browsers (or one normal and one private window)
    python server/local.py --fresh         start again with an empty town

It prints a one-use setup code the first time. Everything is kept in build/server/local/. It listens to this computer only.
It behaves like worker.js + town.js: change them together, then run server/tests/suite.py against both. The comments about why are in those files.
--test is for the test suite: quick password hashing, a clock that can be moved, and pretend addresses. Never use it for a real town.
"""
import base64, datetime, hashlib, hmac, json, math, mimetypes, pathlib, re, secrets, shutil, sqlite3, struct, sys, threading, time, traceback, unicodedata, zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

ROOT = pathlib.Path(__file__).resolve().parent.parent
K = dict(value=102400, key=200, keys=20000, all=20_000_000, plan=102400, zip=6_000_000, state=12_000_000, part=1_000_000, keep=20, backup=45_000_000, lease=60, burst=600, refill=1,
         live=16384, frames=60, sockets=8, rounds=6, iterations=100000, free=5, first=30, longest=3600, strangers=100, setup=1800, site=43200, player=60 * 86400, silent=150)
OPEN = {'/door.js': '/web/door.js', '/fonts.css': '/web/fonts.css'}
HALL = {'/door-in.js': '/web/door-in.js', '/theme.css': '/web/theme.css'}
FILE = re.compile(r'/(web|engine)(/[\w-]+)*/[\w-]+(\.[\w-]+)*\.(html|js|css|svg|png|webp|jpg|mp3|ogg|woff2|json)', re.A)
HIDDEN = {'/web/dev.html', '/web/store-local.js', '/web/door.html', '/web/door.js', '/web/door-in.js'}
TYPES = {'.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml'}
P = 'AB'
other = lambda w: 'B' if w == 'A' else 'A'
sha = lambda x: hashlib.sha256(x.encode('utf-8', 'surrogatepass') if isinstance(x, str) else x).hexdigest()
token = lambda: secrets.token_urlsafe(32)
is_text = lambda x, a, b: isinstance(x, str) and a <= len(x) <= b
is_int = lambda x: type(x) is int and 0 <= x < 1e9
size = lambda s: len(s.encode('utf-8', 'surrogatepass'))
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
DIGITS = re.compile(r'[0-9]{4,8}')


class Stop(Exception):
    def __init__(self, status, error, **more): self.status, self.body = status, {'error': error, **more}


def no_const(x): raise ValueError(x)
def strict(s):  # JSON as browsers understand it: no NaN, no Infinity
    try: return json.loads(s, parse_constant=no_const)
    except RecursionError: raise ValueError('deep')
def gate(s, status=400, why='bad'):
    try: return strict(s)
    except (ValueError, UnicodeError): raise Stop(status, why)
def unzip(b, most):
    d = zlib.decompressobj(31)
    try: out = d.decompress(b, most + 1)
    except zlib.error: raise Stop(400, 'bad')
    if len(out) > most: raise Stop(413, 'big')
    if not d.eof or d.unused_data: raise Stop(400, 'bad')
    return out
def weak_pin(p): return len(set(p)) == 1 or p in '01234567890' or p in '09876543210'
def bad_key(k): return not is_text(k, 1, K['key']) or bool(re.search('[\x00-\x1f\x7f\ud800-\udfff]', k)) or k.startswith('only:')
def bad_name(n): return not is_text(n, 1, 40) or not n.strip() or bool(re.search('[\x00-\x1f<>]', n))
def cookie_of(h, name):
    m = re.search('; ' + name + r'=([\w-]{43})(?:;|$)', '; ' + h.get('cookie', ''), re.A); return m[1] if m else ''
def put(name, v, age): return ('set-cookie', f'{name}={v}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age={age}')


class Req:
    def __init__(self, method, target, headers, body=b'', ip='', conn=None):
        self.method, self.h, self.body, self.ip, self.conn = method, headers, body, ip, conn
        self.path, _, q = target.partition('?'); self.q = {k: v[0] for k, v in parse_qs(q).items()}
    def json(self, most=300000):
        if not self.h.get('content-type', '').startswith('application/json'): raise Stop(415, 'bad')
        if len(self.body) > most: raise Stop(413, 'big')
        try: x = gate(self.body.decode('utf-8'))
        except UnicodeError: raise Stop(400, 'bad')
        if not isinstance(x, dict): raise Stop(400, 'bad')
        return x
    def num(self, k):
        v = self.q.get(k, ''); return int(v) if re.fullmatch(r'[0-9]{1,9}', v) else -1


class Res:
    def __init__(self, status=200, body=b'', headers=(), upgrade=False): self.status, self.body, self.headers, self.upgrade = status, body, list(headers), upgrade
def reply(x, status=200, headers=()): return Res(status, dump(x).encode('utf-8', 'surrogatepass'), [('content-type', 'application/json; charset=utf-8'), ('cache-control', 'no-store'), *headers])


class Town:
    """town.js"""
    def __init__(self, db, env, build):
        self.env, self.build, self.ahead, self.lock, self.tabs, self.budget, self.frames = env, build, 0, threading.RLock(), [], {}, {}
        self.db = sqlite3.connect(db, check_same_thread=False, isolation_level=None); self.db.row_factory = sqlite3.Row
        self.db.executescript('''PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
          CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS kv(o TEXT, k TEXT, v TEXT, ver INTEGER, rev INTEGER, ops TEXT, PRIMARY KEY(o, k)) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS session(id TEXT PRIMARY KEY, level TEXT, who TEXT, made INTEGER, seen INTEGER, label TEXT) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS device(id TEXT PRIMARY KEY, who TEXT, made INTEGER) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS tries(id TEXT PRIMARY KEY, n INTEGER, at INTEGER, until INTEGER) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS plan(month INTEGER, who TEXT, body TEXT, PRIMARY KEY(month, who)) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS save(id INTEGER PRIMARY KEY, month INTEGER, at INTEGER, who TEXT, kind TEXT, hash TEXT, size INTEGER, base INTEGER, checked TEXT);
          CREATE TABLE IF NOT EXISTS part(save INTEGER, n INTEGER, b BLOB, PRIMARY KEY(save, n)) WITHOUT ROWID;
          CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY, at INTEGER, who TEXT, what TEXT);''')
        if not self.meta('epoch'): self.meta('epoch', token())
        self.recount()
    def clock(self): return int((time.time() + self.ahead) * 1000)
    def q(self, s, *a): return [dict(r) for r in self.db.execute(s, a).fetchall()]
    def one(self, s, *a): r = self.q(s, *a); return r[0] if r else None
    def meta(self, k, *v):
        if not v: r = self.one('SELECT v FROM meta WHERE k=?', k); return json.loads(r['v']) if r else None
        self.q('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, dump(v[0])); return v[0]
    def tx(self, f):
        if self.db.in_transaction: return f()
        self.db.execute('BEGIN')
        try: r = f(); self.db.execute('COMMIT'); return r
        except BaseException: self.db.execute('ROLLBACK'); raise
    def log(self, who, what): self.q('INSERT INTO log(at,who,what) VALUES(?,?,?)', self.clock(), who or '', what); self.q('DELETE FROM log WHERE id <= (SELECT max(id) FROM log) - 200')
    def slow(self, secret, rec, label):
        self.lock.release()  # others may act while this is being worked out, exactly as on the real host
        try:
            k = hmac.digest(self.env['PEPPER'].encode(), (label + '\0' + unicodedata.normalize('NFKC', secret)).encode('utf-8', 'replace'), 'sha256')
            for i in range(rec['rounds']): k = hashlib.pbkdf2_hmac('sha256', k, bytes.fromhex(rec['salt']) + bytes([i]), rec['iterations'], 32)
            return k
        finally: self.lock.acquire()
    def hash(self, secret, label): rec = dict(rounds=K['rounds'], iterations=K['iterations'], salt=secrets.token_hex(16)); rec['hash'] = self.slow(secret, rec, label).hex(); return rec
    def check(self, secret, rec, label): return hmac.compare_digest(self.slow(secret, rec, label), bytes.fromhex(rec['hash']))

    def fetch(self, req):
        with self.lock:
            try: return self.route(req)
            except Stop as e: return reply(e.body, e.status)
            except Exception: traceback.print_exc(); return reply({'error': 'broken'}, 500)

    def session(self, req):
        t = cookie_of(req.h, '__Host-s')
        if not t: return None
        i, now = sha(t), self.clock(); s = self.one('SELECT * FROM session WHERE id=?', i)
        if not s: return None
        if now - s['seen'] > K[s['level']] * 1000: self.q('DELETE FROM session WHERE id=?', i); return None
        if s['level'] == 'player' and now - s['seen'] > 864e5: self.q('UPDATE session SET seen=? WHERE id=?', now, i)
        return s
    def open(self, level, who, req, old=None):
        t, now, ua = token(), self.clock(), req.h.get('user-agent', '')
        a, b = re.search('iPhone|iPad|Android|Windows|Mac OS|Linux', ua), re.search('Edg|OPR|Firefox|Chrome|Safari', ua)
        if old: self.q('DELETE FROM session WHERE id=?', old['id'])
        for l in ('setup', 'site', 'player'): self.q('DELETE FROM session WHERE level=? AND seen<?', l, now - K[l] * 1000)
        self.q('INSERT INTO session(id,level,who,made,seen,label) VALUES(?,?,?,?,?,?)', sha(t), level, who, now, now, ((a[0] if a else 'Unknown device') + ' ' + (b[0] if b else '')).strip())
        return put('__Host-s', t, K[level])
    def tries(self, ids):
        now = self.clock()
        for i in ids:
            r = self.one('SELECT * FROM tries WHERE id=?', i)
            if r and ((now - r['at'] < 36e5 and r['n'] >= K['strangers']) if i == 'all' else now < r['until']): raise Stop(429, 'wait', wait=math.ceil(((r['at'] + 36e5 if i == 'all' else r['until']) - now) / 1000))
        for i in ids:
            r = self.one('SELECT * FROM tries WHERE id=?', i); fresh = not r or now - r['at'] > (36e5 if i == 'all' else 864e5); n = 1 if fresh else r['n'] + 1
            until = 0 if i == 'all' or n < K['free'] else now + min(K['longest'], K['first'] * 2 ** min(20, n - K['free'])) * 1000
            self.q('INSERT INTO tries(id,n,at,until) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET n=excluded.n, at=excluded.at, until=excluded.until', i, n, r['at'] if i == 'all' and not fresh else now, until)
        self.q('DELETE FROM tries WHERE at<?', now - 864e5)
    def forgive(self, ids):
        for i in ids: self.q('UPDATE tries SET n=max(0,n-1) WHERE id=?' if i == 'all' else 'DELETE FROM tries WHERE id=?', i)
    def device(self, req): t = cookie_of(req.h, '__Host-d'); return self.one('SELECT * FROM device WHERE id=?', sha(t)) if t else None
    def address(self, req):
        ip = req.ip or '?'
        if ':' in ip: a, z, _ = ip.partition('::'); ip = ':'.join((a.split(':') + (['0'] * 4 if z else []))[:4])
        return sha(self.env['PEPPER'] + '|' + ip)[:24]
    def code(self): c = self.env.get('SETUP_CODE', '').strip(); return c if len(c) >= 20 else ''
    def check_pin(self, req, who, pin):
        if not isinstance(pin, str) or not DIGITS.fullmatch(pin): raise Stop(400, 'pin')
        d = self.device(req); known = bool(d and who in d['who']); ids = [f'p:{who}:{d["id"][:24]}' if known else 'p:' + who]; self.tries(ids)
        rec = self.meta('pin:' + who)
        if not rec or not self.check(pin, rec, 'pin:' + who): raise Stop(403, 'wrong')
        self.forgive(ids); return d, known

    def route(self, req):
        at, s = req.method + ' ' + req.path, self.session(req)
        if at == 'GET /in/who': return reply({'level': s['level'] if s else ''})
        if at == 'GET /api/door':
            if not s: return reply({'level': ''})
            r = {'level': s['level'], 'names': self.meta('names')}
            if s['level'] == 'setup': r['again'] = bool(self.meta('site'))
            if s['level'] == 'player': r.update(me=s['who'], must=bool(self.meta('pin:' + s['who'])['must']))
            return reply(r)
        if at == 'POST /api/enter': return self.enter(req, s)
        if not s: raise Stop(401, 'out')
        if at == 'POST /api/leave': self.end(s['id']); return reply({'ok': 1}, headers=[put('__Host-s', '', 0)])
        if at == 'POST /api/setup': return self.setup(req, s)
        if s['level'] == 'setup': raise Stop(403, 'no')
        if at == 'POST /api/pin': return self.pin(req, s)
        if s['level'] != 'player': raise Stop(403, 'no')
        me = s['who']
        if at == 'POST /api/pin/change':
            b = req.json(); new = b.get('new')
            if not isinstance(new, str) or not DIGITS.fullmatch(new) or weak_pin(new) or new == b.get('old'): raise Stop(400, 'weak')
            self.check_pin(req, me, b.get('old')); self.meta('pin:' + me, {**self.hash(new, 'pin:' + me), 'must': False})
            for x in self.q('SELECT id FROM session WHERE who=? AND id<>?', me, s['id']): self.end(x['id'])
            self.log(me, 'changed PIN'); return reply({'ok': 1})
        if self.meta('pin:' + me)['must']: raise Stop(403, 'new-pin')
        if req.path == '/live': return self.join(req, s)
        f = {'GET /api/sessions': self.sessions, 'POST /api/sessions/end': self.end_one, 'POST /api/password': self.password, 'POST /api/name': self.name, 'GET /api/turn': self.turn_get, 'GET /api/turn/past': self.past,
             'POST /api/turn/lock': self.lock_in, 'POST /api/turn/unlock': self.unlock, 'POST /api/turn/claim': self.claim, 'POST /api/turn/renew': self.renew, 'POST /api/turn/release': self.release, 'PUT /api/turn/result': self.result,
             'POST /api/turn/confirm': self.confirm, 'GET /api/saves': self.saves, 'GET /api/save': self.save_get, 'PUT /api/save': self.save_put, 'POST /api/save/restore': self.save_back, 'GET /api/backup': self.backup,
             'POST /api/ticket': self.ticket, 'PUT /api/restore': self.restore, 'POST /api/restore/undo': self.undo}.get(at)
        if not f: raise Stop(404, 'no')
        r = f(req, me, s); return r if isinstance(r, Res) else reply(r or {'ok': 1})

    # getting in
    def enter(self, req, s):
        b = req.json(4000); w = b.get('password')
        if not is_text(w, 1, 200): raise Stop(400, 'bad')
        d = self.device(req); ids = ['e:' + d['id'][:24]] if d else ['i:' + self.address(req), 'all']; self.tries(ids)
        word, site, code, used, level = w.strip(), self.meta('site'), self.code(), '', ''
        if site and self.check(word, site, 'site'): level = 'site'
        if not level and code:
            used = sha('code|' + code)
            if hmac.compare_digest(sha('code|' + word), used) and used not in (self.meta('used') or []): level = 'setup'
        if not level: raise Stop(403, 'wrong')
        self.forgive(ids); return reply({'level': level}, headers=[self.open(level, used if level == 'setup' else '', req, s)])
    def setup(self, req, s):
        if s['level'] != 'setup': raise Stop(403, 'no')
        b = req.json(8000); again, me = bool(self.meta('site')), b.get('me'); n, p = (b.get(x) if isinstance(b.get(x), dict) else {} for x in ('names', 'pins')); w = b.get('password')
        if me not in ('A', 'B'): raise Stop(400, 'bad')
        if (w or not again) and not (isinstance(w, str) and 10 <= len(w.strip()) <= 200): raise Stop(400, 'password')
        for x in P:
            if (n.get(x) or not again) and bad_name(n.get(x)): raise Stop(400, 'names')
            if (p.get(x) or not again) and (not isinstance(p.get(x), str) or not DIGITS.fullmatch(p[x]) or weak_pin(p[x])): raise Stop(400, 'weak')
        if again and not p.get(me): raise Stop(400, 'weak')
        site = self.hash(w.strip(), 'site') if w else None; pins = {x: {**self.hash(p[x], 'pin:' + x), 'must': x != me} for x in P if p.get(x)}
        used = self.meta('used') or []
        if s['who'] in used: raise Stop(403, 'no')
        self.meta('used', used + [s['who']])
        if site: self.meta('site', site)
        for x in pins: self.meta('pin:' + x, pins[x])
        old = self.meta('names') or {}; self.meta('names', {x: (n.get(x) or old.get(x)).strip() for x in P})
        for x in self.q('SELECT id FROM session'): self.end(x['id'])
        self.q('DELETE FROM tries'); self.log(me, 'used a recovery code; changed: ' + ', '.join((['password'] if site else []) + ['PIN of ' + x for x in pins]) if again else 'set the site up')
        return self.welcome(req, None, me, None)
    def pin(self, req, s):
        b = req.json(4000)
        if b.get('who') not in ('A', 'B'): raise Stop(400, 'bad')
        d, known = self.check_pin(req, b['who'], b.get('pin'))
        if not known: self.log(b['who'], 'came in on a new device')
        return self.welcome(req, s, b['who'], d)
    def welcome(self, req, s, who, d):
        h = [self.open('player', who, req, s)]
        if d:
            if who not in d['who']: self.q('UPDATE device SET who=? WHERE id=?', d['who'] + who, d['id'])
        else: t = token(); self.q('INSERT INTO device(id,who,made) VALUES(?,?,?)', sha(t), who, self.clock()); h.append(put('__Host-d', t, 34560000))
        return reply({'level': 'player', 'me': who, 'must': bool(self.meta('pin:' + who)['must'])}, headers=h)
    def end(self, i):
        self.q('DELETE FROM session WHERE id=?', i)
        for c in self.sockets():
            if c.sid == i: c.dead = True; c.close(4001, 'signed out')
        self.say_here()
    def password(self, req, me, s):
        b = req.json(); new, old = b.get('new'), b.get('old')
        if not is_text(new, 1, 200) or len(new.strip()) < 10: raise Stop(400, 'password')
        if not is_text(old, 1, 200): raise Stop(400, 'bad')
        d = self.device(req); ids = ['e:' + (d or s)['id'][:24]]; self.tries(ids)
        if not self.check(old.strip(), self.meta('site'), 'site'): raise Stop(403, 'wrong')
        self.forgive(ids); self.meta('site', self.hash(new.strip(), 'site'))
        for x in self.q('SELECT id FROM session WHERE id<>?', s['id']): self.end(x['id'])
        self.log(me, 'changed the site password')
    def name(self, req, me, s):
        b = req.json()
        if bad_name(b.get('name')): raise Stop(400, 'names')
        n = self.meta('names'); n[me] = b['name'].strip(); self.meta('names', n); self.say({'t': 'names', 'names': n})
    def sessions(self, req, me, s):
        return {'sessions': [{**x, 'id': x['id'][:16], 'here': x['id'] == s['id']} for x in self.q("SELECT id,made,seen,label FROM session WHERE who=? AND level='player' ORDER BY seen DESC", me)], 'log': self.q('SELECT at,who,what FROM log ORDER BY id DESC LIMIT 40')}
    def end_one(self, req, me, s):
        b = req.json()
        for x in self.q('SELECT id FROM session WHERE who=?', me):
            if (x['id'] != s['id']) if b.get('id') == 'others' else x['id'][:16] == b.get('id'): self.end(x['id'])

    # live
    def join(self, req, s):
        if req.h.get('upgrade', '').lower() != 'websocket' or not req.conn: raise Stop(426, 'bad')
        mine = self.sockets(s['who'])
        while len(mine) >= K['sockets']: c = mine.pop(0); c.dead = True; c.close(4002, 'too many tabs')
        c = req.conn; c.who, c.sid, c.seen, c.dead = s['who'], s['id'], self.clock(), False; self.tabs.append(c); return Res(101, upgrade=True)
    def sockets(self, who=None): return [c for c in self.tabs if not c.dead and (who is None or c.who == who)]
    def say(self, m, who=None, but=None):
        for c in self.sockets(who):
            if c is not but: c.send(dump(m))
    def here(self): now = self.clock(); return [p for p in P if any(now - c.seen < K['silent'] * 1000 for c in self.sockets(p))]
    def say_here(self, but=None): self.say({'t': 'here', 'here': self.here()}, None, but)
    def gone(self, c):
        with self.lock:
            c.dead = True
            if c in self.tabs: self.tabs.remove(c)
            self.frames.pop(c, None); self.say_here()
    def message(self, c, text):
        with self.lock:
            if c.dead: return
            now = self.clock()
            if not isinstance(text, str) or len(text) > 2 * K['value'] + 4000: return c.send(dump({'t': 'no', 'why': 'big'}))
            try: m = strict(text)
            except ValueError: return c.send(dump({'t': 'no', 'why': 'bad'}))
            if not isinstance(m, dict): return
            if now - c.seen > 20000 or m.get('t') == 'hi': c.seen = now
            t = m.get('t')
            if t == 'h': c.send(dump({'t': 'here', 'here': self.here()}))
            elif t == 'l': self.relay(c, m, text, now)
            elif t == 'w': self.write(c, m)
            elif t == 'hi':
                epoch, since = self.meta('epoch'), m.get('since'); full = m.get('epoch') != epoch or not is_int(since) or since > self.rev
                c.send(dump({'t': 'hi', 'me': c.who, 'names': self.meta('names'), 'here': self.here(), 'build': self.build(), 'epoch': epoch, 'full': full, 'turn': self.view(c.who), 'now': now}))
                items, n = [], 0
                for r in self.q("SELECT o,k,v,ver FROM kv WHERE (o='' OR o=?) AND rev>?" + (' AND v IS NOT NULL' if full else ''), c.who, 0 if full else since):
                    items.append([1 if r['o'] else 0, r['k'], r['v'], r['ver']]); n += len(r['v'] or '') + len(r['k']) + 40
                    if n > 500000: c.send(dump({'t': 'kv', 'items': items})); items, n = [], 0
                c.send(dump({'t': 'kv', 'items': items, 'rev': self.rev, 'last': 1})); self.say_here(c)
    def relay(self, c, m, text, now):
        if len(text) > K['live'] or not isinstance(m.get('m'), list): return
        sec, x = now // 1000, self.frames.get(c, (0, 0)); x = (sec, x[1] + 1 if x[0] == sec else 1); self.frames[c] = x
        if x[1] <= K['frames']: self.say({'t': 'l', 'from': c.who, 'm': [e for e in m['m'] if isinstance(e, list) and e and is_text(e[0], 1, 100)][:50]}, None, c)
    def spend(self, who, n=1):
        now = self.clock() / 1000; b = self.budget.setdefault(who, [K['burst'], now]); b[0] = min(K['burst'], b[0] + (now - b[1]) * K['refill']); b[1] = now
        if b[0] < n: return math.ceil((n - b[0]) / K['refill'])
        b[0] -= n; return 0
    def write(self, c, m):
        i, k, v = m.get('id'), m.get('k'), m.get('v', 0)
        no = lambda why, **more: c.send(dump({'t': 'no', 'id': i, 'why': why, **more}))
        if not is_text(i, 8, 40) or re.search(r'\s', i): return no('bad')
        if bad_key(k): return no('key')
        if v is not None:
            if not isinstance(v, str): return no('bad')
            if size(v) > K['value']: return no('big')
            try: strict(v)
            except ValueError: return no('bad')
        o = c.who if m.get('mine') else ''; r = self.one('SELECT * FROM kv WHERE o=? AND k=?', o, k); ver, ops = (r['ver'], r['ops'].split(' ')) if r else (0, [])
        if i in ops: return c.send(dump({'t': 'ok', 'id': i, 'ver': ver, 'v': r['v']}))
        if 'base' in m and m['base'] != ver: return no('old', v=r['v'] if r else None, ver=ver)
        if v is None and (not r or r['v'] is None): return c.send(dump({'t': 'ok', 'id': i, 'ver': ver, 'v': None}))
        grow = len(v or '') - len((r and r['v']) or '')
        if grow > 0 and (self.bytes + grow > K['all'] or (not r and self.count >= K['keys'])): return no('full')
        wait = self.spend(c.who)
        if wait: return no('slow', wait=wait)
        self.keep(o, k, v, ver + 1, ' '.join((ops + [i])[-8:]).strip()); c.send(dump({'t': 'ok', 'id': i, 'ver': ver + 1, 'v': v, 'rev': self.rev}))
        self.say({'t': 'kv', 'items': [[1 if o else 0, k, v, ver + 1]], 'rev': self.rev}, o or None, c)
    def keep(self, o, k, v, ver, ops):
        r = self.one('SELECT length(v) n FROM kv WHERE o=? AND k=?', o, k); self.rev += 1
        self.q('INSERT INTO kv(o,k,v,ver,rev,ops) VALUES(?,?,?,?,?,?) ON CONFLICT(o,k) DO UPDATE SET v=excluded.v, ver=excluded.ver, rev=excluded.rev, ops=excluded.ops', o, k, v, ver, self.rev, ops)
        self.bytes += len(v or '') - ((r and r['n']) or 0); self.count += (0 if v is None else 1) - (1 if r and r['n'] is not None else 0)

    # turns
    def turn(self): return self.meta('turn') or {'phase': 'plan', 'last': None}
    def now(self): return self.one("SELECT id,month,at,who,kind,hash,size,base FROM save WHERE kind<>'undo' ORDER BY id DESC LIMIT 1")
    def view(self, me):
        t, s = self.turn(), self.now(); month = s['month'] + 1 if s else 0; p = {r['who']: r['body'] for r in self.q('SELECT who,body FROM plan WHERE month=?', month)}; on = t['phase'] == 'run' and self.clock() < t['until']
        return {'month': month, 'save': s, 'phase': 'ready' if t['phase'] == 'run' and not on else t['phase'], 'locked': {x: x in p for x in P}, 'mine': json.loads(p[me]) if me in p else None,
                'plans': {x: json.loads(p[x]) for x in P} if t['phase'] != 'plan' else None, 'run': {'by': t['by'], 'until': t['until']} if on else None, 'last': t['last']}
    def say_turn(self):
        for p in P: self.say({'t': 'turn', 'turn': self.view(p)}, p)
    def at(self, b, me):
        v = self.view(me)
        if type(b.get('month')) is not int or b['month'] != v['month'] or not v['save'] or b.get('base') != v['save']['id']: raise Stop(409, 'stale' if v['save'] else 'no-town', turn=v)
        return v
    def turn_get(self, req, me, s): return {'turn': self.view(me)}
    def lock_in(self, req, me, s):
        b = req.json(); v = self.at(b, me)
        if b.get('plan') is None: raise Stop(400, 'bad')
        text = dump(b['plan'])
        if size(text) > K['plan']: raise Stop(413, 'big')
        if v['phase'] != 'plan':
            if dump(v['mine']) == text: return {'turn': v}
            raise Stop(409, 'shut', turn=v)
        self.q('INSERT INTO plan(month,who,body) VALUES(?,?,?) ON CONFLICT(month,who) DO UPDATE SET body=excluded.body', v['month'], me, text)
        if v['locked'][other(me)]: self.meta('turn', {**self.turn(), 'phase': 'ready'})
        self.say_turn(); return {'turn': self.view(me)}
    def unlock(self, req, me, s):
        v = self.at(req.json(), me)
        if v['phase'] != 'plan': raise Stop(409, 'shut', turn=v)
        self.q('DELETE FROM plan WHERE month=? AND who=?', v['month'], me); self.say_turn(); return {'turn': self.view(me)}
    def claim(self, req, me, s):
        b = req.json(); v = self.at(b, me)
        if 'build' in b and b['build'] != self.build(): raise Stop(409, 'old-code', build=self.build())
        if v['phase'] != 'ready': raise Stop(409, 'waiting' if v['phase'] == 'plan' else 'taken', turn=v)
        lease = token(); self.meta('turn', {**self.turn(), 'phase': 'run', 'by': me, 'lease': lease, 'until': self.clock() + K['lease'] * 1000}); self.say_turn(); return {'lease': lease, 'seconds': K['lease'], 'turn': self.view(me)}
    def holds(self, t, lease): return t['phase'] == 'run' and isinstance(lease, str) and t['lease'] == lease
    def renew(self, req, me, s):
        t = self.turn()
        if not self.holds(t, req.json().get('lease')): raise Stop(409, 'lease', turn=self.view(me))
        self.meta('turn', {**t, 'until': self.clock() + K['lease'] * 1000}); return {'seconds': K['lease']}
    def release(self, req, me, s):
        t = self.turn()
        if not self.holds(t, req.json().get('lease')): raise Stop(409, 'lease', turn=self.view(me))
        self.meta('turn', {'phase': 'ready', 'last': t['last']}); self.say_turn()
    def upload(self, req, me):
        wait = self.spend(me, 10)
        if wait: raise Stop(429, 'wait', wait=wait)
        if len(req.body) > K['zip']: raise Stop(413, 'big')
        raw = unzip(req.body, K['state']); h = sha(raw)
        if h != req.q.get('hash'): raise Stop(400, 'hash')
        try: x = gate(raw.decode('utf-8'))
        except UnicodeError: raise Stop(400, 'bad')
        if not isinstance(x, dict): raise Stop(400, 'bad')
        return req.body, h
    def add(self, me, kind, month, up, base):
        def go():
            i = (self.one('SELECT max(id) m FROM save')['m'] or 0) + 1; self.q('INSERT INTO save(id,month,at,who,kind,hash,size,base,checked) VALUES(?,?,?,?,?,?,?,?,?)', i, month, self.clock(), me, kind, up[1], len(up[0]), base, '')
            for n in range(0, len(up[0]), K['part']): self.q('INSERT INTO part(save,n,b) VALUES(?,?,?)', i, n // K['part'], up[0][n:n + K['part']])
            self.prune(); return i
        return self.tx(go)
    def prune(self):
        seen, n, undo = set(), 0, 0
        for r in self.q('SELECT id,month,kind FROM save ORDER BY id DESC'):
            if r['kind'] == 'undo': keep = undo < 1; undo += 1
            else: keep = n < K['keep'] or r['month'] not in seen; n += 1; seen.add(r['month'])
            if not keep: self.q('DELETE FROM part WHERE save=?', r['id']); self.q('DELETE FROM save WHERE id=?', r['id'])
    def blob(self, i): return b''.join(r['b'] for r in self.q('SELECT b FROM part WHERE save=? ORDER BY n', i))
    def result(self, req, me, s):
        month, base = req.num('month'), req.num('base'); up = self.upload(req, me); t, v = self.turn(), self.view(me); l = t['last']
        if l and l['month'] == month and l['hash'] == up[1] and l['base'] == base and v['save'] and v['save']['id'] == l['save']: return {'already': 1, 'turn': v}
        if not self.holds(t, req.q.get('lease')): raise Stop(409, 'lease', turn=v)
        self.at({'month': month, 'base': base}, me); i = self.add(me, 'month', month, up, base)
        self.meta('turn', {'phase': 'plan', 'last': {'month': month, 'hash': up[1], 'by': me, 'save': i, 'base': base, 'check': None}}); self.q('DELETE FROM plan WHERE month<?', month - 24); self.say_turn(); return {'turn': self.view(me)}
    def past(self, req, me, s):
        t, m = self.turn(), req.num('month')
        if not t['last'] or t['last']['month'] != m: raise Stop(404, 'no')
        return {**t['last'], 'plans': {r['who']: json.loads(r['body']) for r in self.q('SELECT who,body FROM plan WHERE month=?', m)}}
    def confirm(self, req, me, s):
        b = req.json(); t = self.turn(); l = t['last']
        if not l or l['month'] != b.get('month'): raise Stop(409, 'stale', turn=self.view(me))
        if l['by'] == me: raise Stop(409, 'own')
        if not is_text(b.get('hash'), 64, 64): raise Stop(400, 'bad')
        l['check'] = {'who': me, 'ok': b['hash'] == l['hash'], 'hash': b['hash'], 'at': self.clock()}; self.meta('turn', t); self.q('UPDATE save SET checked=? WHERE id=?', 'same' if l['check']['ok'] else 'different', l['save']); self.say_turn(); return {'check': l['check']}

    # saves and backups
    def saves(self, req, me, s): return {'saves': self.q("SELECT id,month,at,who,kind,hash,size,base,checked FROM save WHERE kind<>'undo' ORDER BY id DESC"), 'undo': self.one("SELECT at,who FROM save WHERE kind='undo'")}
    def save_get(self, req, me, s):
        x = self.one("SELECT * FROM save WHERE id=? AND kind<>'undo'", req.num('id'))
        if not x: raise Stop(404, 'no')
        return Res(200, self.blob(x['id']), [('content-type', 'application/octet-stream'), ('cache-control', 'no-store'), ('x-hash', x['hash'])])
    def save_put(self, req, me, s):
        month, base = req.num('month'), req.num('base')
        if month < 0 or base < 0: raise Stop(400, 'bad')
        up = self.upload(req, me); v = self.view(me); x = v['save']
        if x and x['hash'] == up[1] and x['base'] == base: return {'already': 1, 'turn': v}
        if (x['id'] if x else 0) != base or (x and x['month'] != month): raise Stop(409, 'stale', turn=v)
        if v['phase'] != 'plan' or v['locked']['A'] or v['locked']['B']: raise Stop(409, 'shut', turn=v)
        self.add(me, 'edit' if x else 'start', month, up, base); self.say_turn(); return {'turn': self.view(me)}
    def go_back(self, me, i):
        x = self.one("SELECT * FROM save WHERE id=? AND kind<>'undo'", i)
        if not x: raise Stop(404, 'no')
        self.add(me, 'back', x['month'], (self.blob(i), x['hash']), i); self.q('DELETE FROM plan WHERE month>?', x['month']); self.meta('turn', {'phase': 'plan', 'last': None})
    def save_back(self, req, me, s):
        b = req.json(); self.check_pin(req, me, b.get('pin')); v = self.view(me)
        if not v['save'] or v['save']['id'] != b.get('base'): raise Stop(409, 'stale', turn=v)
        if v['phase'] == 'run': raise Stop(409, 'taken', turn=v)
        if not is_int(b.get('id')): raise Stop(400, 'bad')
        self.go_back(me, b['id']); self.log(me, f"went back to version {b['id']}"); self.say_turn(); return {'turn': self.view(me)}
    def backup(self, req, me, s):
        x = self.now(); out = [dump({'backup': 1, 'by': me, 'at': self.clock(), 'left': self.one('SELECT count(*) n FROM kv WHERE v IS NOT NULL AND o=?', other(me))['n']})]
        out += [dump({'mine': 1 if r['o'] else 0, 'k': r['k'], 'v': r['v']}) for r in self.q("SELECT o,k,v FROM kv WHERE v IS NOT NULL AND (o='' OR o=?) ORDER BY o,k", me)]
        if x: out.append(dump({'save': {'month': x['month'], 'hash': x['hash']}, 'zip': base64.b64encode(self.blob(x['id'])).decode()}))
        out.append(dump({'end': len(out)}))
        return Res(200, ('\n'.join(out) + '\n').encode('utf-8', 'surrogatepass'), [('content-type', 'application/octet-stream'), ('cache-control', 'no-store'), ('content-disposition', f'attachment; filename="backup-{datetime.date.today()}.txt"')])
    def ticket(self, req, me, s): self.check_pin(req, me, req.json().get('pin')); t = token(); self.meta('ticket', {'id': sha(t), 'who': me, 'until': self.clock() + 300000}); return {'ticket': t}
    def restore(self, req, me, s):
        k = self.meta('ticket')
        if not k or k['who'] != me or self.clock() > k['until'] or k['id'] != sha(req.h.get('x-ticket', '')): raise Stop(403, 'ticket')
        if len(req.body) > K['backup']: raise Stop(413, 'big')
        try: lines = [strict(x) for x in req.body.decode('utf-8').rstrip().split('\n')]
        except ValueError: raise Stop(400, 'bad')
        if len(lines) < 2 or not all(isinstance(x, dict) for x in lines): raise Stop(400, 'bad')
        head, end, items, seen, save = lines.pop(0), lines.pop(), [], set(), None
        if head.get('backup') != 1 or end.get('end') != len(lines) + 1: raise Stop(400, 'bad')
        if head.get('by') != me: raise Stop(403, 'other')
        for x in lines:
            if x.get('save'):
                y = x['save']
                if save or not isinstance(y, dict) or not is_int(y.get('month')) or not isinstance(x.get('zip'), str): raise Stop(400, 'bad')
                try: z = base64.b64decode(x['zip'], validate=True)
                except ValueError: raise Stop(400, 'bad')
                if len(z) > K['zip']: raise Stop(413, 'big')
                if sha(unzip(z, K['state'])) != y.get('hash'): raise Stop(400, 'hash')
                save = (z, y['hash'], y['month']); continue
            if bad_key(x.get('k')) or not isinstance(x.get('v'), str) or size(x['v']) > K['value']: raise Stop(400, 'bad')
            gate(x['v']); o = me if x.get('mine') else ''
            if (o, x['k']) in seen: raise Stop(400, 'bad')
            seen.add((o, x['k'])); items.append((o, x['k'], x['v']))
        if sum(len(x[2]) for x in items) > K['all'] or len(items) > K['keys']: raise Stop(413, 'full')
        if self.view(me)['phase'] == 'run': raise Stop(409, 'taken')
        self.q("DELETE FROM meta WHERE k='ticket'"); before = self.now()
        def go():
            self.add(me, 'undo', -1, (dump({'save': before['id'] if before else 0, 'kv': self.q('SELECT o,k,v FROM kv WHERE v IS NOT NULL')}).encode('utf-8', 'surrogatepass'), ''), 0); self.fill(['', me], items)
            if save: self.add(me, 'back', save[2], save[:2], 0); self.q('DELETE FROM plan WHERE month>?', save[2]); self.meta('turn', {'phase': 'plan', 'last': None})
        self.tx(go); self.recount(); self.log(me, 'restored a backup'); self.say({'t': 'again'}); self.say_turn()
    def fill(self, owners, items):
        want = {x[:2] for x in items}
        for r in self.q('SELECT o,k,ver FROM kv WHERE v IS NOT NULL'):
            if r['o'] in owners and (r['o'], r['k']) not in want: self.keep(r['o'], r['k'], None, r['ver'] + 1, '')
        for o, k, v in items:
            r = self.one('SELECT v,ver FROM kv WHERE o=? AND k=?', o, k)
            if not r or r['v'] != v: self.keep(o, k, v, (r['ver'] if r else 0) + 1, '')
    def recount(self): m = self.one('SELECT max(rev) r, sum(length(v)) s, count(v) c FROM kv'); self.rev, self.bytes, self.count = m['r'] or 0, m['s'] or 0, m['c'] or 0
    def undo(self, req, me, s):
        self.check_pin(req, me, req.json().get('pin')); u = self.one("SELECT id FROM save WHERE kind='undo' ORDER BY id DESC LIMIT 1")
        if not u: raise Stop(404, 'no')
        if self.view(me)['phase'] == 'run': raise Stop(409, 'taken')
        x = json.loads(self.blob(u['id']).decode('utf-8', 'surrogatepass'))
        def go():
            self.fill(['', 'A', 'B'], [(r['o'], r['k'], r['v']) for r in x['kv']])
            if x['save']: self.go_back(me, x['save'])
            self.q('DELETE FROM part WHERE save=?', u['id']); self.q('DELETE FROM save WHERE id=?', u['id'])
        self.tx(go); self.recount(); self.log(me, 'took back a restore'); self.say({'t': 'again'}); self.say_turn()


class Gate:
    """worker.js"""
    def __init__(self, data, test=False, code=None):
        data.mkdir(parents=True, exist_ok=True); f = data / 'secrets.json'
        if not f.exists(): f.write_text(json.dumps({'PEPPER': secrets.token_urlsafe(48), 'SETUP_CODE': code or '-'.join(secrets.token_hex(3) for _ in range(5))}))
        self.env, self.test = json.loads(f.read_text()), test; self.town = Town(data / 'town.db', self.env, self.build)
    def build(self):
        return sha('|'.join(f'{p.name}{p.stat().st_mtime_ns}' for d in ('web', 'engine') for p in sorted((ROOT / d).rglob('*')) if p.is_file()))[:12]
    def file(self, req, p, h, cache='private, no-cache'):
        f = (ROOT / p[1:]).resolve()
        if not f.is_file() or ROOT not in f.parents: return None
        b = f.read_bytes(); tag = '"' + sha(b)[:24] + '"'; h = [*h, ('cache-control', cache), ('etag', tag)]
        return Res(304, b'', h) if req.h.get('if-none-match') == tag else Res(200, b, [*h, ('content-type', TYPES.get(f.suffix) or mimetypes.guess_type(f.name)[0] or 'application/octet-stream')])
    def fetch(self, req):
        host = req.h.get('host', ''); mine = 'http://' + host
        h = [('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; "
              f"connect-src 'self' ws://{host}; worker-src 'self' blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"),
             ('x-content-type-options', 'nosniff'), ('x-frame-options', 'DENY'), ('referrer-policy', 'no-referrer'), ('x-robots-tag', 'noindex, nofollow, noarchive'), ('cross-origin-opener-policy', 'same-origin'),
             ('cross-origin-resource-policy', 'same-origin'), ('permissions-policy', 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)')]
        plain = lambda text, status: Res(status, text.encode(), [*h, ('content-type', 'text/plain; charset=utf-8'), ('cache-control', 'no-store')]); lost = lambda: plain('Not found', 404)
        get = req.method in ('GET', 'HEAD'); path = req.path
        if not re.fullmatch(r'(localhost|127\.0\.0\.1)(:\d+)?', host): return Res(403, b'Not here')  # another site pointing its name at this computer gets nothing
        if path == '/robots.txt' and get: return plain('User-agent: *\nDisallow: /\n', 200)
        if get and path in OPEN: return self.file(req, OPEN[path], h) or lost()
        key = cookie_of(req.h, '__Host-s')
        if path.startswith('/api/') or path == '/live':
            src = req.h.get('sec-fetch-site', '')
            if ((not get or path == '/live') and req.h.get('origin') != mine) or (src and src != 'same-origin' and not (get and src == 'none')): return plain('Not allowed', 403)
            if not key and (req.method, path) not in (('GET', '/api/door'), ('POST', '/api/enter')): return lost()
            r = self.town.fetch(req)
            if not r.upgrade: r.headers = h + r.headers
            return r
        if not get: return lost()
        level = ''
        if key: level = json.loads(self.town.fetch(Req('GET', '/in/who', {'cookie': '__Host-s=' + key})).body)['level']
        if path == '/': return (self.file(req, '/web/index.html', h, 'no-store') if level == 'player' else None) or self.file(req, '/web/door.html', h, 'no-store') or lost()
        if level and path in HALL: return self.file(req, HALL[path], h) or lost()
        if level == 'player' and FILE.fullmatch(path) and path not in HIDDEN: return self.file(req, path, h) or lost()
        return lost()
    def control(self, x):  # only with --test
        self.town.ahead = x.get('ahead', self.town.ahead)
        if 'code' in x: self.env['SETUP_CODE'] = x['code']
        if x.get('refill'): self.town.budget.clear()
        return {}
    def message(self, c, text): self.town.message(c, text)
    def gone(self, c): self.town.gone(c)


class Conn:
    """One live connection (RFC 6455), server side."""
    def __init__(self, sock): self.sock, self.lock, self.ready, self.wait, self.shut = sock, threading.Lock(), False, [], False
    def frame(self, op, b):
        n = len(b); return bytes([0x80 | op]) + (bytes([n]) if n < 126 else struct.pack('>BH', 126, n) if n < 65536 else struct.pack('>BQ', 127, n)) + b
    def push(self, f):
        with self.lock:
            if not self.ready: self.wait.append(f); return
            try: self.sock.sendall(f)
            except OSError: self.shut = True
    def send(self, text): self.push(self.frame(1, text.encode('utf-8', 'replace')))
    def close(self, code=1000, why=''): self.push(self.frame(8, struct.pack('>H', code) + why.encode())); self.shut = True
    def start(self):
        with self.lock: self.ready = True; self.sock.sendall(b''.join(self.wait)); self.wait = []
    def take(self, f, n):
        b = f.read(n)
        if len(b) < n: raise ConnectionError
        return b
    def listen(self, f, on):
        parts, kind, total = [], 0, 0
        while True:
            a, b = self.take(f, 2); op, n = a & 15, b & 127
            if not b & 128 or a & 0x70: return self.close(1002)
            if n == 126: n = struct.unpack('>H', self.take(f, 2))[0]
            elif n == 127: n = struct.unpack('>Q', self.take(f, 8))[0]
            total += n
            if total > 1_000_000: return self.close(1009)
            m = self.take(f, 4); d = self.take(f, n); d = (int.from_bytes(d, 'big') ^ int.from_bytes((m * (n // 4 + 1))[:n], 'big')).to_bytes(n, 'big') if n else b''
            if op == 8: return None if self.shut else self.close(1000)
            if op == 9: self.push(self.frame(10, d)); total -= n; continue
            if op == 10: total -= n; continue
            if op: kind = op
            parts.append(d)
            if a & 128:
                d = b''.join(parts); parts, total = [], 0
                try: on(d.decode('utf-8') if kind == 1 else d)
                except UnicodeDecodeError: return self.close(1007)


def serve(app, port, quiet=True):
    class H(BaseHTTPRequestHandler):
        protocol_version, server_version, sys_version, timeout = 'HTTP/1.1', 'web', '', 200
        def log_message(self, *a): None if quiet else BaseHTTPRequestHandler.log_message(self, *a)
        def go(self):
            h = {k.lower(): v for k, v in self.headers.items()}; n = h.get('content-length', '0'); conn = Conn(self.connection)
            if 'transfer-encoding' in h or not n.isdigit() or int(n) > K['backup'] + 1000: self.close_connection = True; return self.out(Res(413, b'Too big', [('connection', 'close')]))
            body = self.rfile.read(int(n)) if int(n) else b''; ip = h.get('cf-connecting-ip') if app.test and h.get('cf-connecting-ip') else self.client_address[0]
            if app.test and self.path == '/__test': return self.out(reply(app.control(json.loads(body))))
            r = app.fetch(Req(self.command, self.path, h, body, ip, conn if h.get('upgrade', '').lower() == 'websocket' and h.get('sec-websocket-key') else None))
            if not r.upgrade: return self.out(r)
            key = base64.b64encode(hashlib.sha1((h['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode(); self.close_connection = True
            try: self.connection.sendall(f'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {key}\r\n\r\n'.encode()); conn.start(); conn.listen(self.rfile, lambda t: app.message(conn, t))
            except (OSError, ConnectionError): pass
            finally: app.gone(conn)
        def out(self, r):
            self.send_response(r.status)
            for k, v in r.headers: self.send_header(k, v)
            if r.status != 304: self.send_header('content-length', str(len(r.body)))
            self.end_headers()
            if self.command != 'HEAD' and r.status != 304: self.wfile.write(r.body)
        do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = do_PATCH = do_OPTIONS = go
    class S(ThreadingHTTPServer):
        daemon_threads = True; request_queue_size = 64
        def handle_error(self, *a): None if isinstance(sys.exc_info()[1], OSError) else traceback.print_exc()
    return S(('127.0.0.1', port), H)


def quick(): K.update(rounds=1, iterations=1000)
if __name__ == '__main__':
    o = dict((x[2:].split('=', 1) + [''])[:2] for x in sys.argv[1:] if x.startswith('--')); data = pathlib.Path(o.get('data') or ROOT / 'build/server/local'); port = int(o.get('port') or 8710)
    if 'fresh' in o and (data / 'secrets.json').exists(): shutil.rmtree(data)
    if 'test' in o: quick()
    app = Gate(data, 'test' in o, o.get('code')); s = serve(app, port)
    print(f'Open http://localhost:{port}  (Ctrl+C stops it)', flush=True)
    if not app.town.meta('used'): print('First time: type this setup code where the page asks for a password:  ' + app.env['SETUP_CODE'], flush=True)
    try: s.serve_forever()
    except KeyboardInterrupt: pass
