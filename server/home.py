"""The game's own small server, for a computer the two players can both reach privately (Tailscale, or a home network). Python 3.9+, nothing to install.

  python3 server/home.py --bind 127.0.0.1 --names localhost       then open http://localhost:8710
  options: --port 8710   --data DIR (default server/local)   --names a,b (the addresses people type; anything else is refused)
  python3 server/home.py --data DIR --codes       show each player's sign-in code
  python3 server/home.py --data DIR --new-town    keep a backup, then empty the town (stop the server first)

Each player signs in once with their own code, made at random on the first run and kept in DIR/codes.json. The code decides who they are, and private
keys are only ever sent to their owner. Traffic is plain http: use it only where the network itself is private and encrypted, never on the open internet.
Browser side: web/store-online.js. The Cloudflare version (worker.js, town.js, local.py) is a separate, unfinished road."""
import argparse, gzip, hashlib, hmac, html, json, os, pathlib, queue, re, secrets, sqlite3, sys, threading, time, traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit
ROOT = pathlib.Path(__file__).resolve().parent.parent
FILE = re.compile(r'/(web|engine)(/[\w-]+)*/[\w-]+(\.[\w-]+)*\.(html|js|css)', re.A); HIDDEN = {'/web/dev.html', '/web/store-local.js'}
TYPES = {'js': 'text/javascript', 'css': 'text/css', 'html': 'text/html'}
MAX = dict(value=200_000, key=200, keys=30_000, all=200_000_000, body=500_000, live=20_000, streams=6)
LAZY = ('library:snd:', 'post:words:')                     # big or sealed: only the name is sent until somebody asks for the value
CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
sha = lambda s: hashlib.sha256(s.encode()).hexdigest()
DOOR = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#102a4c;color:#14203a;font:18px/1.45 system-ui,sans-serif}form{background:#fff5e1;border-radius:16px;padding:26px 28px;width:min(380px,86vw)}h1{font-size:26px;margin:0 0 12px}input,button{font:inherit;width:100%%;box-sizing:border-box;padding:11px 14px;border-radius:10px}input{border:2px solid #cdb98d;margin:4px 0 14px}button{border:0;background:#c93a2a;color:#fff5e1;font-weight:700}p{color:#7c2016;font-weight:700}</style><form method="post" action="%s"><h1>%s</h1>%s</form></html>'''

class Town:
    def __init__(self, data):
        self.dir = pathlib.Path(data); self.dir.mkdir(parents=True, exist_ok=True); os.chmod(self.dir, 0o700); self.lock = threading.RLock(); self.streams = []; self.fails = {}
        self.db = sqlite3.connect(self.dir / 'town.db', check_same_thread=False, isolation_level=None); self.db.executescript('''PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
          CREATE TABLE IF NOT EXISTS kv(o TEXT, k TEXT, v TEXT, ver INTEGER, rev INTEGER, op TEXT, PRIMARY KEY(o, k)) WITHOUT ROWID; CREATE INDEX IF NOT EXISTS byrev ON kv(rev);
          CREATE TABLE IF NOT EXISTS session(id TEXT PRIMARY KEY, who TEXT, made INTEGER) WITHOUT ROWID;''')
        os.chmod(self.dir / 'town.db', 0o600); self.rev, self.n, self.size = self.db.execute('SELECT coalesce(max(rev),0), count(v), coalesce(sum(length(v)),0) FROM kv').fetchone()
        p = self.dir / 'codes.json'
        if not p.exists():
            word = lambda: '-'.join(''.join(secrets.choice('abcdefghjkmnpqrstuvwxyz23456789') for _ in range(4)) for _ in range(4))
            fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600); os.write(fd, json.dumps({'A': word(), 'B': word()}).encode()); os.close(fd)
        self.codes = json.loads(p.read_text())
    def backup(self, name=None):
        d = self.dir / 'backups'; d.mkdir(exist_ok=True); f = d / f"{name or time.strftime('%Y-%m-%d')}.db"
        if f.exists(): return
        with self.lock: self.db.execute('VACUUM INTO ?', (str(f),))
        for old in sorted(d.glob('20*.db'))[:-14]: old.unlink()
    # One connection is shared by every thread, so each use takes the lock and fetches everything before letting go.
    def q(self, sql, *a):
        with self.lock: return self.db.execute(sql, a).fetchall()
    def who(self, token): r = self.q('SELECT who FROM session WHERE id=? AND made>?', sha(token), time.time() - 180 * 86400) if token else None; return r[0][0] if r else None
    def enter(self, code, ip):
        now = time.time(); code = re.sub(r'[\s-]', '', code.lower())[:64]
        with self.lock:
            f = self.fails[ip] = [t for t in self.fails.get(ip, []) if now - t < 600]
            if len(f) >= 10: return None, 'Too many tries. Wait ten minutes.'
            for w, c in self.codes.items():
                if hmac.compare_digest(code.encode(), c.replace('-', '').encode()): t = secrets.token_urlsafe(32); self.db.execute('INSERT INTO session VALUES(?,?,?)', (sha(t), w, int(now))); return t, ''
            f.append(now); return None, 'That is not one of the codes.'
    def row(self, r, lazy=True):
        o, k, v, ver, rev, op = r; x = {'k': k, 'ver': ver, 'rev': rev, 'op': op}
        if o: x['m'] = 1
        if v is None: x['gone'] = 1
        elif lazy and k.startswith(LAZY): x['lazy'] = 1
        else: x['v'] = v
        return x
    def all(self, me, since=-1): return [self.row(r) for r in self.q("SELECT o,k,v,ver,rev,op FROM kv WHERE rev>? AND o IN ('',?) ORDER BY rev", since, me)]
    def put(self, me, m):
        k, v, o, base, op = m.get('k'), m.get('v'), me if m.get('m') else '', m.get('base'), m.get('op')
        if not isinstance(k, str) or not 0 < len(k) <= MAX['key'] or type(base) is not int or not isinstance(op, str) or len(op) > 60: return 400, {}
        if v is not None:
            if not isinstance(v, str): return 400, {}
            if len(v) > MAX['value']: return 413, {'why': 'big'}
            try: json.loads(v)
            except (ValueError, RecursionError): return 400, {}
        with self.lock:
            r = self.db.execute('SELECT o,k,v,ver,rev,op FROM kv WHERE o=? AND k=?', (o, k)).fetchone(); ver = r[3] if r else 0; old = r[2] if r else None
            if r and r[5] == op: return 200, {'ver': ver, 'rev': r[4]}                                  # the answer got lost and the page asked again
            if base >= 0 and base != ver: return 409, self.row(r, False) if r else {'k': k, 'ver': 0, 'rev': 0, 'gone': 1}
            grow = len(v or '') - len(old or ''); more = (v is not None) - (old is not None)
            if (grow > 0 and self.size + grow > MAX['all']) or (more > 0 and self.n >= MAX['keys']): return 413, {'why': 'full'}
            rev = self.rev + 1; self.db.execute('INSERT INTO kv VALUES(?,?,?,?,?,?) ON CONFLICT(o,k) DO UPDATE SET v=excluded.v, ver=excluded.ver, rev=excluded.rev, op=excluded.op', (o, k, v, ver + 1, rev, op)); self.rev = rev; self.size += grow; self.n += more
            self.say('kv', self.row((o, k, v, ver + 1, rev, op)), only=o or None, id=rev); return 200, {'ver': ver + 1, 'rev': rev}
    def say(self, kind, data, only=None, but=None, id=None):
        b = (f'id: {id}\n' if id is not None else '') + f'event: {kind}\ndata: {json.dumps(data, separators=(",", ":"))}\n\n'
        with self.lock:
            for s in list(self.streams):
                if (only and s['me'] != only) or (but and s['tab'] == but): continue
                try: s['q'].put_nowait(b)
                except queue.Full: self.leave(s)                                                       # fell far behind: it will reconnect and catch up
    def here(self): self.say('here', sorted({s['me'] for s in self.streams}))
    def join(self, me, tab, since):
        with self.lock:
            mine = [s for s in self.streams if s['me'] == me]
            for s in [s for s in mine if s['tab'] == tab] or (mine[:1] if len(mine) >= MAX['streams'] else []): self.leave(s)
            s = {'me': me, 'tab': tab, 'q': queue.Queue(4000)}; items = self.all(me, since); self.streams.append(s); rev = self.rev
        return s, items, rev
    def leave(self, s):
        with self.lock:
            if s in self.streams: self.streams.remove(s)
            try: s['q'].put_nowait(None)
            except queue.Full: s['dead'] = 1

class Files:
    def __init__(self): self.memo = {}; self.lock = threading.Lock(); self.build = self.stamp()
    def stamp(self): h = hashlib.sha256(); [h.update(str(p.relative_to(ROOT)).encode() + p.read_bytes()) for d in ('engine', 'web') for p in sorted((ROOT / d).rglob('*')) if p.is_file() and not p.name.startswith('.')]; return h.hexdigest()[:16]
    def get(self, path):
        if not FILE.fullmatch(path) or path in HIDDEN: return None
        p = (ROOT / path[1:]).resolve()
        if ROOT not in p.parents or not p.is_file(): return None
        t = p.stat().st_mtime_ns; r = self.memo.get(path)
        if not r or r[0] != t: b = p.read_bytes(); r = self.memo[path] = (t, b, gzip.compress(b, 6, mtime=0), '"' + hashlib.sha256(b).hexdigest()[:24] + '"', TYPES[path.rsplit('.', 1)[1]] + '; charset=utf-8')
        return r

def handler(town, files, names, port):
    hosts = {n + e for n in names for e in (f':{port}', '')}
    class H(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'; server_version = 'town'; sys_version = ''; timeout = 60
        def log_message(self, *a): pass
        def out(self, code, body=b'', kind='application/json', *more):
            if isinstance(body, (dict, list)): body = json.dumps(body, separators=(',', ':')).encode()
            elif isinstance(body, str): body = body.encode()
            z = len(body) > 1500 and 'gzip' in self.headers.get('accept-encoding', '') and not any(k == 'content-encoding' for k, _ in more)
            if z: body = gzip.compress(body, 5); more += (('content-encoding', 'gzip'),)
            self.send_response(code); self.safe()
            if code != 304: self.send_header('content-type', kind); self.send_header('content-length', str(len(body)))
            if not any(k == 'cache-control' for k, _ in more): self.send_header('cache-control', 'no-store')
            for k, v in more: self.send_header(k, v)
            self.end_headers()
            if code != 304 and self.command != 'HEAD': self.wfile.write(body)
        def safe(self):
            for k, v in (('content-security-policy', CSP), ('x-content-type-options', 'nosniff'), ('x-frame-options', 'DENY'), ('referrer-policy', 'same-origin'), ('x-robots-tag', 'noindex'), ('cross-origin-resource-policy', 'same-origin')): self.send_header(k, v)
        def me(self): m = re.search(r'(?:^|; )town=([\w-]{43})(?:;|$)', self.headers.get('cookie', '')); self.token = m and m[1]; return town.who(self.token)
        def door(self, msg='', code=200): return self.out(code, DOOR % ('/login', 'Who goes there?', (f'<p role="alert">{html.escape(msg)}</p>' if msg else '') + '<label>Your code<input name="code" autocomplete="current-password" autocapitalize="none" autofocus></label><button>Come in</button>'), 'text/html; charset=utf-8')
        def ok(self): return self.headers.get('host', '') in hosts
        def do_HEAD(self): self.do_GET()
        def do_GET(self):
            if not self.ok(): return self.out(421, {})
            u = urlsplit(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}; me = self.me(); path = '/web/index.html' if u.path == '/' else u.path
            if u.path == '/robots.txt': return self.out(200, 'User-agent: *\nDisallow: /\n', 'text/plain')
            if u.path == '/favicon.ico': return self.out(204, b'', 'image/x-icon')
            if not me: return self.door() if path == '/web/index.html' else self.out(401, {})
            if path == '/logout': return self.out(200, DOOR % ('/logout', 'Sign out on this computer?', '<button>Sign out</button>'), 'text/html; charset=utf-8')
            if path == '/api/all':
                with town.lock: return self.out(200, {'me': me, 'now': int(time.time() * 1000), 'build': files.build, 'rev': town.rev, 'items': town.all(me)})
            if path == '/api/get': r = town.q('SELECT v FROM kv WHERE o=? AND k=?', me if q.get('m') else '', q.get('k', '')); return self.out(200, {'v': r[0][0] if r else None})
            if path == '/api/live': return self.stream(me, q)
            f = files.get(path)
            if not f: return self.out(404, {})
            if path == '/web/index.html': return self.out(200, f[1].replace(b'<html lang="en">', b'<html lang="en" data-me="%s">' % me.encode(), 1), f[4])
            if self.headers.get('if-none-match') == f[3]: return self.out(304, b'', f[4], ('etag', f[3]), ('cache-control', 'private, no-cache'))
            z = 'gzip' in self.headers.get('accept-encoding', ''); return self.out(200, f[2] if z else f[1], f[4], ('etag', f[3]), ('vary', 'accept-encoding'), ('cache-control', 'private, no-cache'), *([('content-encoding', 'gzip')] if z else [('x-plain', '1')]))
        def stream(self, me, q):
            last = self.headers.get('last-event-id') or q.get('since', '0'); since = int(last) if last.isdigit() else 0; s, items, rev = town.join(me, q.get('tab', '')[:40], since); self.close_connection = True
            try:
                self.send_response(200); self.safe(); self.send_header('content-type', 'text/event-stream'); self.send_header('cache-control', 'no-store'); self.send_header('connection', 'close'); self.end_headers()
                self.wfile.write(f'retry: 1500\nid: {rev}\nevent: hello\ndata: {json.dumps({"items": items, "rev": rev, "build": files.build, "now": int(time.time() * 1000)})}\n\n'.encode()); self.wfile.flush(); town.here()
                while not s.get('dead'):
                    try: b = s['q'].get(timeout=12)
                    except queue.Empty: b = ': still here\n\n'
                    if b is None: break
                    self.wfile.write(b.encode()); self.wfile.flush()
            except OSError: pass
            finally: town.leave(s); town.here()
        def do_POST(self):
            n = self.headers.get('content-length', ''); n = int(n) if n.isdigit() else -1
            if not self.ok() or self.headers.get('origin') != 'http://' + self.headers.get('host', '') or not 0 <= n <= MAX['body']: self.close_connection = True; return self.out(413 if n > MAX['body'] else 403, {})
            body = self.rfile.read(n); me = self.me()
            if self.path == '/login':
                t, why = town.enter(parse_qs(body.decode('utf-8', 'replace')).get('code', [''])[0], self.client_address[0]); return self.out(303, b'', 'text/plain', ('location', '/'), ('set-cookie', f'town={t}; Path=/; HttpOnly; SameSite=Strict; Max-Age={180 * 86400}')) if t else self.door(why, 403)
            if not me: return self.out(401, {})
            if self.path == '/logout': town.q('DELETE FROM session WHERE id=?', sha(self.token)); return self.out(303, b'', 'text/plain', ('location', '/'), ('set-cookie', 'town=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'))
            try: m = json.loads(body); assert isinstance(m, dict)
            except (ValueError, AssertionError, RecursionError): return self.out(400, {})
            if self.path == '/api/put': return self.out(*town.put(me, m))
            if self.path == '/api/live':
                if n > MAX['live'] or not isinstance(m.get('all'), list): return self.out(400, {})
                for x in m['all'][:60]:
                    if isinstance(x, list) and len(x) == 2 and isinstance(x[0], str): town.say('live', [x[0], x[1], me], but=str(m.get('tab'))[:40])
                return self.out(200, {})
            return self.out(404, {})
    return H

class Server(ThreadingHTTPServer):
    daemon_threads = True; request_queue_size = 64
    def handle_error(self, *a):
        if not isinstance(sys.exc_info()[1], OSError): traceback.print_exc()

def main():
    a = argparse.ArgumentParser(); a.add_argument('--bind', default='127.0.0.1'); a.add_argument('--port', type=int, default=8710); a.add_argument('--names', default='localhost,127.0.0.1'); a.add_argument('--data', default=str(ROOT / 'server/local')); a.add_argument('--codes', action='store_true'); a.add_argument('--new-town', action='store_true'); o = a.parse_args(); town = Town(o.data)
    if o.codes: return print('First player: ', town.codes['A'], '\nSecond player:', town.codes['B'], sep='')
    if o.new_town: town.backup(time.strftime('before-new-town-%Y%m%d-%H%M%S')); town.db.execute('UPDATE kv SET v=NULL, op=NULL, ver=ver+1, rev=rev+(SELECT max(rev) FROM kv)'); return print('Emptied. The old town is in', town.dir / 'backups')
    s = Server((o.bind, o.port), handler(town, Files(), [n.strip() for n in o.names.split(',') if n.strip()], o.port))
    def daily():
        while True:
            try: town.backup()
            except Exception: traceback.print_exc()
            time.sleep(3600)
    threading.Thread(target=daily, daemon=True).start(); print(time.strftime('%Y-%m-%d %H:%M:%S'), f'open on {o.bind}:{o.port}', flush=True); s.serve_forever()
if __name__ == '__main__': main()
