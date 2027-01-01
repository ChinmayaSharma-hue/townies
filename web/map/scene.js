// Turns the town (S) and where things stand (L) into what the painter needs, plus the lists for cards, search and walking.
// Nothing here is saved, and nothing here keeps a piece of S.
import { ROWS, RB, RAIL, PITCH, LOTS, GAPS, LOT, W, MID, rowY, baseY, chunkOf, common, hash, hashS } from './geo.js';
import { network, table, spot } from './layout.js';
import { building, EDGE, chimneys } from './paint.js';
import { light } from './light.js';
// A pen that draws nothing: used once per building to learn its height.
const noop = () => {}, blank = new Proxy({}, { get: () => noop, set: () => true });
const DAY = light(12, 'summer');
const quiet = { g: blank, P: DAY, fine: false }; for (const k of 'r R d p pd path o O dome win'.split(' ')) quiet[k] = noop;

const firmKind = f => f.kind === 'player' ? 'player' : f.kind === 'rival' ? 'rival' : f.kind === 'shop' ? 'shop' : ['rail', 'power', 'build', 'land'].includes(f.kind) ? f.kind : f.id === 'mill' ? 'mill' : f.good === 'crops' ? 'farm' : 'works';
export const placeOf = (id, kind, me, open) => id.startsWith('p:') ? id.slice(2) : id === 'hall' ? 'council' : id === 'exchange' ? (open ? 'floor' : null) : id === me ? 'desk' : kind === 'theatre' || kind === 'library' ? kind : null;

export function scene(S, L, { me, open } = {}) {
  const net = network(L), T = table(L), rows = [], trees = [], stakes = [], busy = [], byId = {}, staff = {};
  for (let r = 0; r <= ROWS; r++) { rows[r] = []; trees[r] = []; stakes[r] = []; busy[r] = {}; }
  for (const h of S.hh) for (const p of h.people) if (p.job) staff[p.job] = (staff[p.job] || 0) + 1;
  const streetOf = (r, i) => r < ROWS && T.st[r][i] >= 0 ? L.streets[T.st[r][i]] : null;
  const add = (id, o) => { const p = spot(L, id); if (!p) return; const st = streetOf(p.r, p.i), b = { id, seed: hashS(id), look: st ? (hash(st.id, 31) * 6 | 0) : 0, ...p, no: st ? p.i - st.a + 1 : 0, street: st ? st.name : '', ...o }; b.h = building(quiet, b) || 40; b.place = placeOf(id, b.kind, me, open); rows[p.r].push(byId[id] = b); };
  for (const k of S.homes) add(k.id, { kind: 'home', rooms: Math.min(4, Math.max(1, k.rooms)), q: k.q, empty: !k.hh, hh: k.hh });
  for (const s of S.housing?.sites || []) { const id = 's:' + [s.d, s.x, s.y, s.rooms, s.q].join('|'); add(id, { kind: 'site', done: Math.min(1, s.paid / Math.max(1, s.cost)), roomsLater: s.rooms }); }
  for (const id in S.firms) { const f = S.firms[id], n = staff[id] || 0; add(id, { kind: firmKind(f), cat: f.cats[0], level: Math.min(4, 1 + Math.floor(Math.log2(1 + n / 3))), staff: n }); }
  for (const id in S.firms) for (const b of S.firms[id].branches || []) add(id + '/' + b.d, { kind: 'shop', own: id, part: b.d, cat: S.firms[id].cats[0], staff: 0, level: 1 });
  const C = S.council; for (const p of C.projects) add(p.id, { kind: 'site', project: p.kind, done: 1 - p.left / Math.max(1, p.cost) });
  for (const p of S.map.places || []) add(p.id, { kind: p.kind });
  for (const id of ['hall', 'exchange', 'p:cafe', 'p:post', 'p:work', 'p:theatre', 'p:library', 'p:house']) if (L.at[id]) add(id, { kind: id, size: S.hh.length });
  for (const id in L.at) if (id.startsWith('green:')) add(id, { kind: 'green' });
  L.old.forEach(([r, i, n]) => { const x = (LOTS[r][i] + LOTS[r][i + n - 1]) / 2, id = 'old:' + r + ':' + i, b = { id, kind: 'shop', shut: 1, seed: hashS(id), look: 0, r, i, n, x, y: baseY(r, x), w: n * LOT, h: 40, street: streetOf(r, i)?.name || '' }; rows[r].push(byId[id] = b); });
  // A finished civic theatre or library takes over from the small one.
  for (const k of ['theatre', 'library']) if (Object.values(byId).some(b => b.kind === k) && byId['p:' + k]) byId['p:' + k].lesser = true;
  rows.forEach(a => a.sort((p, q) => p.x - q.x));
  const farm = byId.farm ? [byId.farm.x, byId.farm.r] : [600, 12];
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < LOTS[r].length; i++) if (T.st[r][i] >= 0 || T.full[r][i]) busy[r][chunkOf(r, LOTS[r][i])] = 1;
  // Trees: behind the houses, on empty ground, and thick at both ends of the world.
  const plant = (r, x, lo, hi, k, s) => { const top = r ? (r === RAIL ? rowY(r, x) - 62 : rowY(r - 1, x) + 9) : rowY(0, x) - 62, bot = baseY(r, x) - 2; trees[r].push([x, top + (bot - top) * (lo + (hi - lo) * hash(s, 52)), k, s]); };
  for (let r = 0; r < ROWS; r++) {
    for (let i = 0; i < LOTS[r].length; i++) { const x = LOTS[r][i], s = r * 1000 + i, t = hash(r, i, 51), st = T.st[r][i], full = T.full[r][i], xx = x + (hash(r, i, 53) - .5) * 22;
      if (full) { const b = byId[full]; if (b && b.kind !== 'park' && t < .3 && b.h < 50) plant(r, xx, .25, .5, .8 + t, s); }
      else if (st >= 0) { if (L.streets[st].kind === 'home') stakes[r].push(x); if (t < .22) plant(r, xx, .2, .7, .8 + t, s); }
      else if (common(r, x)) { if (t < .55) plant(r, xx, 0, 1, 1 + t * .6, s); }
      else if (t < (busy[r][chunkOf(r, x)] ? .34 : Math.hypot(x - farm[0], (r - farm[1]) * 120) < 520 ? .05 : .17)) plant(r, xx, 0, 1, .9 + t, s); }
    for (const g of GAPS[r]) if (!net.lanes.some(l => l.r === r && l.x === g) && hash(r, g, 54) < .6) plant(r, g, 0, 1, 1.1, r * 7000 + g);
    for (const side of [0, 1]) for (let j = 0; j < 32; j++) { const t = hash(r, j, 55 + side), d = j * 23, x = side ? W - 6 + d : 6 - d; if (d < EDGE + 20 && t < .35 + d / EDGE * .5) plant(r, x + t * 20, 0, 1, .9 + t * .9, r * 9000 + j + side * 100); }
    trees[r].sort((a, b) => a[1] - b[1]);
  }
  const M = { net, farm, busy, rows, trees, stakes, byId, staff, chim: [], tall: rows.map((a, r) => r && r < ROWS ? (r === RAIL ? rows[RB] : a).filter(b => b.h > PITCH - 12) : []) };
  for (const a of rows) for (const b of a) if (!b.under) for (const c of chimneys(b)) M.chim.push({ x: b.x + c[0], y: b.y + c[1], home: b.kind === 'home', seed: b.seed });
  // The lived-in part, for the opening view. Mills and farms stand apart and are left out.
  const core = rows.flat().filter(b => b.r !== RB && !['mill', 'farm', 'power', 'build', 'works', 'site'].includes(b.kind)), xs = core.map(b => b.x).sort((a, b) => a - b), ys = core.map(b => b.y).sort((a, b) => a - b);
  M.box = xs.length ? [xs[0] - 40, ys[0] - 105, xs[xs.length - 1] + 40, ys[ys.length - 1] + 30] : [MID - 400, 300, MID + 400, 800];
  return M;
}

// Shortest ways along the streets and lanes. way({r,x},{r,x}) -> { pts: [[row, x], ...], at: [distance so far], len } or null.
export function router(net) {
  const on = net.road.map(() => []), nodes = [], node = (r, x) => { let n = on[r].find(n => n.x === x); if (!n) { n = { r, x, to: [], id: nodes.length }; nodes.push(n); on[r].push(n); } return n; }, LANE = PITCH;
  const link = (a, b, d) => { a.to.push([b, d]); b.to.push([a, d]); };
  for (const { r, x } of net.lanes) link(node(r - 1, x), node(r, x), r === RAIL ? LANE + 92 : LANE);
  on.forEach((a, r) => { a.sort((p, q) => p.x - q.x); for (let i = 1; i < a.length; i++) { const s = net.road[r].find(s => a[i - 1].x >= s[0] - 2 && a[i - 1].x <= s[1] + 2); if (s && a[i].x <= s[1] + 2) link(a[i - 1], a[i], a[i].x - a[i - 1].x); } });
  const seg = (r, x) => net.road[r]?.find(s => x >= s[0] - 24 && x <= s[1] + 24), near = (r, x) => { const s = seg(r, x); return s ? on[r].filter(n => n.x >= s[0] - 2 && n.x <= s[1] + 2) : []; }, memo = new Map();
  function tree(r, x) { const key = r + ':' + Math.round(x); if (memo.has(key)) return memo.get(key); const d = new Float64Array(nodes.length).fill(Infinity), next = [], done = []; for (const n of near(r, x)) d[n.id] = Math.abs(n.x - x);
    for (;;) { let u = null, low = Infinity; for (const n of nodes) if (!done[n.id] && d[n.id] < low) { low = d[n.id]; u = n; } if (!u) break; done[u.id] = 1; for (const [v, w] of u.to) if (low + w < d[v.id]) { d[v.id] = low + w; next[v.id] = u; } } const t = { d, next }; if (memo.size > 300) memo.clear(); memo.set(key, t); return t; }
  return (a, b) => { const pts = [[a.r, a.x]]; if (!(a.r === b.r && seg(a.r, a.x) && seg(a.r, a.x) === seg(b.r, b.x))) { const t = tree(b.r, b.x); let best = null, low = Infinity; for (const n of near(a.r, a.x)) { const c = Math.abs(n.x - a.x) + t.d[n.id]; if (c < low) { low = c; best = n; } } if (!best || low === Infinity) return null; for (let n = best; n; n = t.next[n.id]) pts.push([n.r, n.x]); }
    pts.push([b.r, b.x]); const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + (pts[i][0] !== pts[i - 1][0] ? (Math.max(pts[i][0], pts[i - 1][0]) === RAIL ? LANE + 92 : LANE) : Math.abs(pts[i][1] - pts[i - 1][1]))); return { pts, at, len: at[at.length - 1] }; };
}
export const streetRow = b => b.r === RB ? RAIL - 1 : b.r;               // the street a building's door opens on to
