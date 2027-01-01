// The front gate. Every request comes here first, files included. It does the cheap checks (path, where the request comes from, is there
// a cookie at all) and asks the town (town.js) about everything else. The free plan allows 10 ms of computing here, so nothing heavy.
// server/local.py is the same gate in Python: change both together, then run server/tests/suite.py against both.
export { Town } from './town.js';

const OPEN = { '/door.js': '/web/door.js', '/fonts.css': '/web/fonts.css' };      // before the password. Nothing else, ever
const HALL = { '/door-in.js': '/web/door-in.js', '/theme.css': '/web/theme.css' }; // after the password, before a PIN
const FILE = /^\/(web|engine)(\/[\w-]+)*\/[\w-]+(\.[\w-]+)*\.(html|js|css|svg|png|webp|jpg|mp3|ogg|woff2|json)$/; // no % and no ..
const HIDDEN = new Set(['/web/dev.html', '/web/store-local.js', '/web/door.html', '/web/door.js', '/web/door-in.js']);

export function headers(url) {
  const safe = url.protocol === 'https:';
  return {
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; " +
      `media-src 'self' data: blob:; connect-src 'self' ${safe ? 'wss' : 'ws'}://${url.host}; worker-src 'self' blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
    'x-robots-tag': 'noindex, nofollow, noarchive', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin',
    'permissions-policy': 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)',
    ...(safe ? { 'strict-transport-security': 'max-age=31536000' } : {}),
  };
}
const plain = (text, status, h) => new Response(text, { status, headers: { ...h, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
const cookie = (req, name) => { const m = ('; ' + (req.headers.get('cookie') || '')).match(new RegExp('; ' + name + '=([\\w-]{43})(?:;|$)')); return m ? m[1] : ''; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), h = headers(url), path = url.pathname, get = req.method === 'GET' || req.method === 'HEAD';
    const lost = () => plain('Not found', 404, h); // the same answer for everything that is missing, hidden or not allowed
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) return get ? new Response(null, { status: 301, headers: { location: 'https://' + url.host + '/' } }) : plain('Use https', 403, h);
    if (!env.PEPPER || env.PEPPER.length < 32) return plain('Not ready yet', 503, h);
    if (path === '/robots.txt' && get) return plain('User-agent: *\nDisallow: /\n', 200, h);

    const file = async (p, cache = 'private, no-cache') => {
      const ask = new Headers(), tag = req.headers.get('if-none-match'); if (tag) ask.set('if-none-match', tag);
      const r = await env.ASSETS.fetch(new Request(new URL(p, url), { method: req.method, headers: ask }));
      if (r.status !== 200 && r.status !== 304) return null;
      const out = new Response(r.body, r); for (const k in h) out.headers.set(k, h[k]); out.headers.set('cache-control', cache); return out;
    };
    if (get && OPEN[path]) return (await file(OPEN[path])) || lost();

    const key = cookie(req, '__Host-s'), town = env.TOWN.getByName('town');
    if (path.startsWith('/api/') || path === '/live') {
      // Another website must not be able to act through a player's browser. Browsers always send Origin on writes and on live connections.
      const from = req.headers.get('sec-fetch-site');
      if (((!get || path === '/live') && req.headers.get('origin') !== url.origin) || (from && from !== 'same-origin' && !(get && from === 'none'))) return plain('Not allowed', 403, h);
      if (!key && !(path === '/api/door' && get) && !(path === '/api/enter' && req.method === 'POST')) return lost();
      const r = await town.fetch(req); if (r.status === 101) return r;
      const out = new Response(r.body, r); for (const k in h) out.headers.set(k, h[k]); return out;
    }
    if (!get) return lost();
    const level = key ? (await (await town.fetch('https://town/in/who', { headers: { cookie: '__Host-s=' + key } })).json()).level : '';
    if (path === '/') return (level === 'player' && await file('/web/index.html', 'no-store')) || (await file('/web/door.html', 'no-store')) || lost();
    if (level && HALL[path]) return (await file(HALL[path])) || lost();
    if (level === 'player' && FILE.test(path) && !HIDDEN.has(path)) return (await file(path)) || lost();
    return lost();
  },
};
