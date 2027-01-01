// Where everything stands. layout(S, previous) -> plain JSON. Give it the last layout and it only ever adds: nothing placed is moved.
// Same town and same previous layout give the same answer, so both players' browsers agree and a patch can safely run twice.
// L = { v, streets: [{ id, r, a, b, kind, d, name, key }], at: { buildingId: [row, lot, lots wide] }, old: [[row, lot, wide]], plans: [] }
import { LOTS, GAPS, ROWS, RB, RAIL, LOT, MID, rowY, baseY, railY, toX, toY, engineX, engineY, common, hash, hashS, nearLot, W } from './geo.js';
// Lots wide. Things with no entry get a default below.
export const SIZE = { hall: 3, exchange: 3, branch: 2, school: 4, school2: 5, clinic: 3, hospital: 6, university: 7, theatre: 3, library: 3, market: 4, park: 5, siding: 5, bus: 3,
  'p:house': 4, 'p:cafe': 2, 'p:post': 2, 'p:work': 2, 'p:theatre': 3, 'p:library': 3 };
export const PLACES = ['p:cafe', 'p:post', 'p:work', 'p:theatre', 'p:library', 'p:house'];     // doors that are there from the first evening
const WORKS = { mill: 5, farm: 5, power: 4, build: 4 };
const ONRAIL = { siding: 1, bus: 1 };
export const siteKey = s => [s.d, s.x, s.y, s.rooms, s.q].join('|');
const LANES = 'Tinker Row,Lantern Street,Mole End,Cooper Lane,Half Acre,Thimble Street,Orchard Road,Wren Lane,Saddler Row,Mill Road,Plum Street,Sixpenny Lane,Chapel Row,Heron Street,Damson Road,Bellows Lane,Ferry Street,Nettle Bank,Candle Row,Harvest Road,Rook Lane,Button Street,Weir Road,Marigold Row,Ladder Lane,Clover Street,Tailor Row,Foxglove Road,Anvil Lane,Pear Tree Street'.split(',');
const laneName = L => { const n = L.streets.length - 8; return LANES[n % LANES.length] + (n >= LANES.length ? ' ' + (['North', 'South', 'East', 'West'][(n / LANES.length | 0) - 1] || 'Far') : ''); };
const xy = (o, r) => [toX(o.x), toY(o.y)];

function fresh() {
  const L = { v: 1, streets: [], at: {}, old: [], plans: [] }, add = (kind, r, x0, x1, name) => L.streets.push({ id: L.streets.length, r, a: nearLot(r, x0), b: nearLot(r, x1), kind, d: 0, name });
  add('shop', 8, 960, 2040, 'High Street'); add('home', 7, 1130, 1880, 'Signal Street'); add('home', 9, 1090, 1840, 'Platform Row'); add('home', 6, 1230, 1790, 'Kettle Lane'); add('home', 10, 1190, 1830, 'Long Acre Road'); add('home', 5, 1310, 1720, 'Back Lane');
  add('civic', 9, 1880, 2060, 'Station Green'); add('civic', 4, 1450, 1550, 'Top of the Hill');
  return L;
}
// Which street and which building has each lot.
export function table(L) {
  const st = [], full = []; for (let r = 0; r <= ROWS; r++) { st[r] = new Int16Array(LOTS[r].length).fill(-1); full[r] = new Array(LOTS[r].length).fill(null); }
  L.streets.forEach((s, n) => { for (let i = s.a; i <= s.b; i++) st[s.r][i] = n; });
  for (const id in L.at) { const [r, i, n] = L.at[id]; for (let k = i; k < i + n; k++) full[r][k] = id; } for (const [r, i, n] of L.old) for (let k = i; k < i + n; k++) full[r][k] ||= 'old';
  return { st, full };
}
const corner = (s, i) => s.kind === 'home' && s.b - s.a > 9 && (i === s.a || i === s.b);      // the ends of a street of homes are kept for a corner shop
const tightRun = (xs, i, n) => xs[i + n - 1] - xs[i] === (n - 1) * LOT;

// Best untouched run of n lots near (X, Y). Streets join on to what is there, and prefer to stay in towards the station.
function field(L, T, n, X, Y, o = {}) {
  let top = null, low = Infinity; const on = (r, i0, i1) => { if (r < 0 || r >= ROWS) return 0; const a = nearLot(r, LOTS[o.r0][i0]), b = nearLot(r, LOTS[o.r0][i1]); let c = 0; for (let k = a; k <= b; k++) if (T.st[r][k] >= 0) c++; return c; };
  for (let r = 0; r < ROWS; r++) { const xs = LOTS[r]; o.r0 = r;
    for (let i = 0; i + n <= xs.length; i++) {
      let ok = true; for (let k = i + n - 1; k >= i; k--) if (T.st[r][k] >= 0 || T.full[r][k] || (!o.anywhere && common(r, xs[k]))) { ok = false; i = k; break; } if (!ok) continue; if (o.tight && !tightRun(xs, i, n)) continue;
      const x = (xs[i] + xs[i + n - 1]) / 2, y = rowY(r, x); let c = Math.hypot(x - X, (y - Y) * 1.4) + (o.in ?? .55) * Math.hypot(x - MID, (y - 660) * 1.9) + hash(r, i, 3) * 26;
      if (c >= low) continue; if (!o.alone) { const touch = (i > 0 && T.st[r][i - 1] >= 0) || (i + n < xs.length && T.st[r][i + n] >= 0), side = on(r - 1, i, i + n - 1) + on(r + 1, i, i + n - 1); c += side > 5 ? 0 : side ? 50 : touch ? 90 : 900; }
      if (c < low) { low = c; top = { r, i }; } } }
  return top;
}
// Best free run on streets that already exist.
function onStreet(L, T, n, X, Y, want) {
  let top = null, low = Infinity; for (let si = 0; si < L.streets.length; si++) { const s = L.streets[si], xs = LOTS[s.r];
    for (let i = s.a; i + n - 1 <= s.b; i++) { const w = want(s, i); if (w === false) continue; let ok = true; for (let k = i; k < i + n; k++) if (T.full[s.r][k]) { ok = false; break; } if (!ok || (n > 1 && !tightRun(xs, i, n))) continue; const x = (xs[i] + xs[i + n - 1]) / 2, c = Math.hypot(x - X, (rowY(s.r, x) - Y) * 1.4) + w; if (c < low) { low = c; top = { r: s.r, i, s: si }; } } }
  return top;
}

// Which town a saved layout belongs to, so a new game never inherits the last one's streets.
export const signOf = S => S.seed + ':' + (S.map?.districts?.[0]?.lots || 0);
export const fitsTown = (S, L) => !!L && L.v === 1 && L.town === signOf(S);
export function layout(S, prev) {
  const L = fitsTown(S, prev) ? JSON.parse(JSON.stringify(prev)) : fresh(), T = table(L);
  const behind = (L.t || 0) > S.t;                         // the other browser is a month ahead: add, but take nothing away
  L.town = signOf(S); L.t = Math.max(L.t || 0, S.t);
  const put = (id, r, i, n) => { L.at[id] = [r, i, n]; for (let k = i; k < i + n; k++) T.full[r][k] = id; };
  const open = (kind, r, a, n, e) => { const s = { id: L.streets.length, r, a, b: a + n - 1, kind, d: null, name: '', ...e }; L.streets.push(s); for (let i = a; i < a + n; i++) T.st[r][i] = s.id; return s; };
  const street = (kind, X, Y, n, e, o) => { let p = field(L, T, n, X, Y, o) || field(L, T, n, X, Y, { ...o, anywhere: 1 }); if (!p && n > 6) { n >>= 1; p = field(L, T, n, X, Y, { anywhere: 1, alone: 1 }); } return p && open(kind, p.r, p.i, n, e); };
  const has = id => L.at[id], firms = Object.values(S.firms || {}), homes = S.homes || [], C = S.council || {}, M = S.map || {}, people = S.hh || [];
  const rail = (id, n, x) => { const xs = LOTS[RB]; let top = -1, low = Infinity; for (let i = 0; i + n <= xs.length; i++) { let ok = tightRun(xs, i, n); for (let k = i; ok && k < i + n; k++) if (T.full[RB][k]) ok = false; const c = Math.abs((xs[i] + xs[i + n - 1]) / 2 - x); if (ok && c < low) { low = c; top = i; } } if (top >= 0) put(id, RB, top, n); };

  // 1. Things everybody has: the station, the hall.
  if (!has('rail')) rail('rail', 6, MID); if (!has('hall')) { const p = onStreet(L, T, 3, MID - 20, rowY(8, MID), s => s.kind === 'shop' ? 0 : false); if (p) put('hall', p.r, p.i, 3); }
  for (const id of PLACES) if (!has(id)) { const n = SIZE[id], [x, r, kind] = { 'p:cafe': [1230, 8, 'shop'], 'p:post': [1790, 8, 'shop'], 'p:work': [1040, 8, 'shop'], 'p:theatre': [1930, 9, 'civic'], 'p:library': [2040, 9, 'civic'], 'p:house': [MID, 4, 'civic'] }[id]; const p = onStreet(L, T, n, x, rowY(r, x), s => s.kind === kind && s.r === r ? 0 : false) || onStreet(L, T, n, x, rowY(r, x), s => s.kind === 'shop' ? 0 : false); if (p) put(id, p.r, p.i, n); }
  // 2. Work the council has started, then land it has opened. A street begun as a project becomes the district with the same point.
  const civic = (id, kind, o) => { if (has(id) || kind === 'street' || kind === 'works') return; const n = SIZE[kind] || 3; if (kind === 'highstreet') { if (!L.streets.some(s => s.key === id)) street('shop', MID, rowY(8, MID), 16, { key: id, name: 'Lower High Street' }, { in: .2 }); return; }
    if (ONRAIL[kind]) return rail(id, n, kind === 'siding' ? 1960 : 1250); const [X, Y] = xy(o); const pi = L.plans.findIndex(q => q.kind === kind && q.x === o.x && q.y === o.y); if (pi >= 0) { const q = L.plans.splice(pi, 1)[0]; let ok = true; for (let i = q.a; i <= q.b; i++) if (T.st[q.r][i] >= 0 || T.full[q.r][i]) ok = false; if (ok) { const s = open('civic', q.r, q.a, q.b - q.a + 1, { key: id, name: '' }); return put(id, s.r, s.a, n); } }
    let p = kind === 'branch' || kind === 'exchange' ? onStreet(L, T, n, MID, rowY(8, MID), s => s.kind === 'shop' ? 0 : false) : null;
    if (!p) { const s = street('civic', X, Y, n, { key: id, name: '' }, { tight: 1, in: kind === 'theatre' || kind === 'library' || kind === 'market' ? 1.6 : kind === 'university' ? .3 : .8 }); if (s) p = { r: s.r, i: s.a }; } if (!p) return; put(id, p.r, p.i, n);
    if (kind === 'university' && p.r > 0) { const a = nearLot(p.r - 1, LOTS[p.r][p.i]), b = nearLot(p.r - 1, LOTS[p.r][p.i + n - 1]); for (let i = a; i <= b; i++) if (!T.full[p.r - 1][i] && T.st[p.r - 1][i] < 0) put('green:' + id + ':' + i, p.r - 1, i, 1); } };
  const land = (o, works) => { const key = o.x + ',' + o.y; let s = L.streets.find(s => s.key === key && s.d === null); if (s) return s; const pi = L.plans.findIndex(p => p.x === o.x && p.y === o.y), p = L.plans[pi];
    if (p) { L.plans.splice(pi, 1); let ok = true; for (let i = p.a; i <= p.b; i++) if (T.st[p.r][i] >= 0 || T.full[p.r][i]) ok = false; if (ok) return open('home', p.r, p.a, p.b - p.a + 1, { key, name: o.name }); }
    const [X, Y] = xy(o); return works ? street('works', X, Y, 5, { key, name: o.name }, { tight: 1, in: .1 }) : street('home', X, Y, (o.lots || 18) + 2, { key, name: o.name }); };
  for (const p of C.projects || []) if (p.kind === 'street' || p.kind === 'works') land(p, p.kind === 'works'); else civic(p.id, p.kind, p);
  for (const d of M.districts || []) if (d.id !== 0 && !L.streets.some(s => s.d === d.id)) { const s = land(d, d.zone === 'works'); if (s) { s.d = d.id; s.name = d.name; } }
  for (const p of M.places || []) civic(p.id, p.kind, p);
  if (!has('exchange') && (S.ex?.on || people.length >= 300 || firms.some(f => f.listed))) civic('exchange', 'exchange', { x: 50, y: 48 });
  // 3. Firms. A closed shop keeps its building, and the next shop moves in.
  if (!behind) for (const id in L.at) if (/^(f\d+|[A-Z]{1,2}|mill|farm|power|build|land|grocer|store|tea|paper)$/.test(id) && !(S.firms || {})[id]) { L.old.push(L.at[id]); delete L.at[id]; }
  // Branches: 'A/3' is company A's shop in part 3 of town. One that closes leaves an empty shop.
  const branches = firms.flatMap(f => (f.branches || []).map(b => ({ ...b, id: f.id + '/' + b.d }))); if (!behind) for (const id in L.at) if (id.includes('/') && !branches.some(b => b.id === id)) { L.old.push(L.at[id]); delete L.at[id]; }
  const order = f => ({ player: 0, rival: 1, land: 2, shop: 3 })[f.kind] ?? 4;
  for (const f of firms.sort((a, b) => order(a) - order(b))) { if (has(f.id) || f.kind === 'rail') continue; const [X, Y] = xy(f);
    if (f.id === 'tea') { rail('tea', 1, MID + 118); continue; }
    if (f.kind === 'anchor' || f.kind === 'power' || f.kind === 'build') { const n = WORKS[f.id] || 5; let p = onStreet(L, T, n, X, Y, s => s.kind === 'works' ? 0 : false); if (!p || WORKS[f.id]) { const s = street('works', X, Y, n, { name: '' }, { tight: 1, in: 0, alone: !!WORKS[f.id] }); if (s) p = { r: s.r, i: s.a }; } if (p) put(f.id, p.r, p.i, n); continue; }
    const n = f.kind === 'player' || f.kind === 'rival' ? 2 : 1; if (n === 1) { let b = -1, low = Infinity; L.old.forEach((o, i) => { const c = Math.abs(LOTS[o[0]][o[1]] - X) + Math.abs(rowY(o[0], LOTS[o[0]][o[1]]) - Y); if (o[2] === 1 && c < low) { low = c; b = i; } }); if (b >= 0) { const o = L.old.splice(b, 1)[0]; put(f.id, o[0], o[1], 1); continue; } }
    let p = onStreet(L, T, n, X, n > 1 ? rowY(8, X) : Y, (s, i) => s.kind === 'shop' ? 0 : n === 1 && corner(s, i) ? 170 : false); if (!p) { const s = street('shop', MID, rowY(9, MID), 12, { name: 'Market Street' }, { in: .4 }); if (s) p = { r: s.r, i: s.a }; } if (p) put(f.id, p.r, p.i, n); }
  for (const b of branches.sort((a, c) => a.since - c.since || (a.id < c.id ? -1 : 1))) if (!has(b.id)) { const [X, Y] = xy(b), near = s => s.d === b.d ? 0 : 1200;
    const i = L.old.findIndex(o => o[2] === 1 && L.streets.some(s => s.d === b.d && s.r === o[0] && o[1] >= s.a && o[1] <= s.b)); if (i >= 0) { const o = L.old.splice(i, 1)[0]; put(b.id, o[0], o[1], 1); continue; }
    const p = onStreet(L, T, 1, X, Y, (s, k) => corner(s, k) ? near(s) : s.kind === 'shop' ? 60 + near(s) : false) || onStreet(L, T, 1, X, Y, s => s.kind === 'home' ? near(s) : false) || onStreet(L, T, 1, X, Y, () => 0); if (p) put(b.id, p.r, p.i, 1); }
  // 4. Homes being built keep their lot when they are finished.
  const keys = {}; for (const s of S.housing?.sites || []) keys['s:' + siteKey(s)] = s; const fits = id => (s, i) => s.kind !== 'home' || corner(s, i) ? false : s.d === id ? 0 : 1200;
  const home = (id, o) => { const [X, Y] = xy(o); let p = onStreet(L, T, 1, X, Y, fits(o.d)); if (!p) { const s = street('home', X, Y, 20, { name: laneName(L) }); if (s) p = { r: s.r, i: s.b - s.a > 9 ? s.a + 1 : s.a }; }
    if (!p) p = onStreet(L, T, 1, X, Y, s => s.kind === 'home' ? 0 : false);                     // nearly full: corners, then any scrap of ground
    for (const n of [5, 3, 1]) if (!p) { const q = field(L, T, n, X, Y, { anywhere: 1, alone: 1 }); if (q) { open('home', q.r, q.i, n, { name: laneName(L) }); p = q; } }
    if (!p) p = onStreet(L, T, 1, X, Y, () => 0); if (p) put(id, p.r, p.i, 1); };
  for (const k of homes) if (!has(k.id)) { const sk = 's:' + siteKey(k); if (has(sk) && !keys[sk]) { const a = L.at[sk]; delete L.at[sk]; put(k.id, ...a); } else home(k.id, k); }
  if (!behind) for (const id in L.at) if (id.startsWith('s:') && !keys[id]) { const [r, i] = L.at[id]; delete L.at[id]; T.full[r][i] = null; } for (const id in keys) if (!has(id)) home(id, keys[id]);
  return L;
}
// A street somebody drew. Kept until the council's project with the same x and y turns up in S.
export const planStreet = (L, p) => ({ ...L, plans: [...(L.plans || []).filter(q => q.x !== p.x || q.y !== p.y), { x: p.x, y: p.y, r: p.r, a: p.a, b: p.b, ...(p.kind && p.kind !== 'street' ? { kind: p.kind } : {}) }].slice(-6) });
// Snap a drawn line to a run of free lots. dir: 1 drawn rightwards, -1 leftwards. Returns null if it can't fit there.
export function fitStreet(L, r, x, dir, lots, T = table(L), extra = 2) {
  const n = lots + extra, xs = LOTS[r]; if (r < 0 || r >= ROWS || !xs) return null; const i = nearLot(r, x); let low = Infinity, a = -1;
  for (let s = Math.max(0, i - n - 12); s <= Math.min(xs.length - n, i + 12); s++) { let ok = true; for (let k = s; k < s + n; k++) if (T.st[r][k] >= 0 || T.full[r][k]) { ok = false; break; } if (ok && !extra && !tightRun(xs, s, n)) ok = false; const c = Math.abs((dir > 0 ? s : s + n - 1) - i); if (ok && c < low) { low = c; a = s; } }
  if (a < 0) return null; const b = a + n - 1, xc = (xs[a] + xs[b]) / 2; return { r, a, b, lots, x: engineX(xc), y: engineY(r), from: xs[a], to: xs[b] };
}
export const spot = (L, id) => { const a = L.at[id]; if (!a) return null; const [r, i, n] = a, x = (LOTS[r][i] + LOTS[r][i + n - 1]) / 2; return { r, i, n, x, y: baseY(r, x), w: n * LOT }; };
export const streetAt = (L, r, i) => L.streets.find(s => s.r === r && i >= s.a && i <= s.b);

// Roads and lanes that join every street to the station. Worked out fresh each time, never stored.
export function network(L) {
  const road = Array.from({ length: ROWS }, () => []), lanes = new Map();
  for (const s of L.streets) road[s.r].push([LOTS[s.r][s.a] - 20, LOTS[s.r][s.b] + 20]);
  const tidy = r => { const a = road[r].sort((p, q) => p[0] - q[0]), o = []; for (const s of a) { const z = o[o.length - 1]; if (z && s[0] <= z[1] + 46) z[1] = Math.max(z[1], s[1]); else o.push([...s]); } road[r] = o; }; road.forEach((_, r) => tidy(r));
  const gap = (r, x) => GAPS[r].reduce((a, g) => Math.abs(g - x) < Math.abs(a - x) ? g : a), lane = (r, x) => lanes.set(r + ':' + x, { r, x }), stretch = (r, x, near) => { let s = road[r].find(s => near >= s[0] - 1 && near <= s[1] + 1); if (!s) road[r].push(s = [near, near]); s[0] = Math.min(s[0], x - 6); s[1] = Math.max(s[1], x + 6); };
  for (let r = 1; r < ROWS; r++) for (const a of [...road[r - 1]]) for (const b of [...road[r]]) { const lo = Math.max(a[0], b[0]), hi = Math.min(a[1], b[1]); if (hi - lo < 40) continue; const g = GAPS[r].filter(x => x > lo - 8 && x < hi + 8); if (!g.length) { const x = gap(r, (lo + hi) / 2); stretch(r - 1, x, lo + 1); stretch(r, x, lo + 1); g.push(x); } g.forEach(x => lane(r, x)); }
  road.forEach((_, r) => tidy(r));
  // Anything still cut off (the mill, the farm) gets a country lane to the nearest part of town.
  for (let guard = 0; guard < 40; guard++) {
    const nodes = []; road.forEach((a, r) => a.forEach(s => nodes.push({ r, s, c: -1 }))); const at = (r, x) => nodes.find(n => n.r === r && x >= n.s[0] - 1 && x <= n.s[1] + 1); const main = at(8, MID); if (!main) break; const q = [main]; main.c = 1; while (q.length) { const n = q.pop(); for (const l of lanes.values()) for (const [r, o] of [[l.r, l.r - 1], [l.r - 1, l.r]]) if (n.r === r && l.x >= n.s[0] - 1 && l.x <= n.s[1] + 1) { const m = at(o, l.x); if (m && m.c < 0) { m.c = 1; q.push(m); } } }
    const off = nodes.find(n => n.c < 0); if (!off) break; let best = null, low = Infinity; for (const m of nodes) if (m.c > 0) { const dx = Math.max(0, m.s[0] - off.s[1], off.s[0] - m.s[1]), c = dx + Math.abs(m.r - off.r) * 90; if (c < low) { low = c; best = m; } }
    let r = off.r, x = Math.min(off.s[1], Math.max(off.s[0], (best.s[0] + best.s[1]) / 2)); const near0 = x; if (best.r === r) { stretch(r, best.s[0] > x ? best.s[0] : best.s[1], x); tidy(r); continue; } let from = near0; const dir = Math.sign(best.r - r);
    while (r !== best.r) { const g = gap(dir > 0 ? r + 1 : r, x); stretch(r, g, from); lane(dir > 0 ? r + 1 : r, g); r += dir; from = x = g; if (r !== best.r) road[r].push([g - 4, g + 4]); else stretch(r, Math.min(best.s[1], Math.max(best.s[0], g)), g); tidy(r); tidy(r - dir); }
  }
  return { road, lanes: [...lanes.values()] };
}
