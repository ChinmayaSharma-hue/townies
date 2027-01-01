// Low Water: an island game for two, with CR Holdings as the third at the table. Rules only, no screen. State is plain JSON.
// Balance is measured by build/cafe/sim.mjs. Change K, COST or PLANS and run it again; the last numbers are in build/cafe/HANDOFF.md.
// Why rivals trade: (1) the side that gives more goods takes a point of standing, so the two sides of a deal want different things;
// (2) CR earns from every swap made with him and every ship you leave unfilled, and if he finishes ahead of both of you, he has won.
export const GOODS = ['driftwood', 'slate', 'oats', 'salt', 'honey'];
export const K = { rounds: 10, target: 28, hold: 8, land: 16, coins: 1, warnFrom: 2, planPts: 3, fifth: 3, ship: 4, crShip: 4, credit: 1, firstSalt: 1 };
export const COST = { hut: [1, 0, 1, 0, 0], hall: [0, 2, 1, 0, 1], wall: [1, 1, 0, 0, 0] };
const COLS = 6, ROWS = 5, other = p => p === 'A' ? 'B' : 'A', clone = x => JSON.parse(JSON.stringify(x)), sum = a => a.reduce((x, y) => x + y, 0);
export const rnd = S => { S.r = S.r + 0x6D2B79F5 | 0; let t = Math.imul(S.r ^ S.r >>> 15, 1 | S.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (S, a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(S) * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// The map: irregular fields, made by cutting the sea into the areas nearest to 30 scattered points. Same seed, same map.
const maps = new Map();
export function geo(seed) {
  if (maps.has(seed)) return maps.get(seed); const S = { r: seed * 7919 | 0 }, W = 760, H = 560, pts = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) pts.push([(x + .5 + (y % 2 ? .22 : -.22) + (rnd(S) - .5) * .42) * W / COLS, (y + .5 + (rnd(S) - .5) * .42) * H / ROWS]);
  const edge = [...Array(28).keys()].map(k => { const t = k / 28 * Math.PI * 2, c = Math.cos(t), d = Math.sin(t); return [W / 2 + Math.sign(c) * Math.abs(c) ** .5 * W * .5, H / 2 + Math.sign(d) * Math.abs(d) ** .5 * H * .5, -1]; });
  const cells = pts.map(([px, py], i) => {
    let poly = edge; // each corner carries the neighbour across the side that leaves it
    pts.forEach(([qx, qy], j) => { if (j === i) return; const mx = (px + qx) / 2, my = (py + qy) / 2, f = p => (p[0] - mx) * (qx - px) + (p[1] - my) * (qy - py), o = [];
      poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], fa = f(a), fb = f(b), cut = () => { const t = fa / (fa - fb); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }; if (fa <= 0) { o.push(a); if (fb > 0) o.push([...cut(), j]); } else if (fb <= 0) o.push([...cut(), a[2]]); }); poly = o; });
    const near = []; poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length]; if (a[2] >= 0 && Math.hypot(a[0] - b[0], a[1] - b[1]) > 16) near.push(a[2]); });
    const area = Math.abs(poly.reduce((s, a, k) => { const b = poly[(k + 1) % poly.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
    return { poly: poly.map(p => [p[0], p[1]]), sliver: area < 6000, near, x: poly.reduce((s, p) => s + p[0], 0) / poly.length, y: poly.reduce((s, p) => s + p[1], 0) / poly.length };
  });
  cells.forEach((c, i) => c.near = c.near.filter(j => cells[j].near.includes(i))); const g = { W, H, cells }; if (maps.size > 60) maps.clear(); maps.set(seed, g); return g;
}

const mine = (S, p) => S.cells.map((c, i) => c.b === p ? i : -1).filter(i => i >= 0);
export const shore = (S, i) => { const n = geo(S.seed).cells[i].near; return S.cells[i].h > 0 && (n.length < 4 || n.some(j => !S.cells[j].h)); };
const groups = (S, p) => { const left = new Set(mine(S, p)), out = []; for (const s of left) { const q = [s]; left.delete(s); for (const i of q) for (const j of geo(S.seed).cells[i].near) if (left.delete(j)) q.push(j); out.push(q); } return out; };
// Secret plans. Each player is dealt three and keeps two. Each is worth 3 points if it holds when the game ends.
export const PLANS = {
  sand: { name: 'Beachcomber', text: 'Two buildings on sandbanks.', f: (S, p) => mine(S, p).filter(i => S.cells[i].sand).length / 2 },
  five: { name: 'One of everything', text: 'Buildings on fields of all five goods.', f: (S, p) => new Set(mine(S, p).map(i => S.cells[i].g)).size / 5 },
  same: { name: 'Family business', text: 'Four buildings on fields of the same good.', f: (S, p) => Math.max(0, ...GOODS.map((_, g) => mine(S, p).filter(i => S.cells[i].g === g).length)) / 4 },
  walk: { name: 'Main street', text: 'Six buildings joined side by side.', f: (S, p) => Math.max(0, ...groups(S, p).map(g => g.length)) / 6 },
  two: { name: 'Two villages', text: 'Two separate groups, each of two or more.', f: (S, p) => groups(S, p).filter(g => g.length > 1).length / 2 },
  high: { name: 'High and dry', text: 'Four buildings on high ground.', f: (S, p) => mine(S, p).filter(i => S.cells[i].h === 2).length / 4 },
  quay: { name: 'Friend of the purser', text: 'Four ships filled.', f: (S, p) => S.ships[p] / 4 },
  kind: { name: 'Open hand', text: 'Take the credit for four deals.', f: (S, p) => S.credit[p] / 4 },
  mason: { name: 'Good roofs', text: 'Four halls standing.', f: (S, p) => mine(S, p).filter(i => S.cells[i].hall).length / 4 } };
export const dealPlans = r => { const a = Object.keys(PLANS); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 3); };
export const planPoints = (S, p, plans = []) => plans.filter(k => PLANS[k].f(S, p) >= 1).length * K.planPts;
export const built = (S, p) => mine(S, p).reduce((n, i) => n + (S.cells[i].hall ? 3 : 1), 0);
export const score = (S, p, plans) => built(S, p) + S.ships[p] * K.ship + S.credit[p] * K.credit + planPoints(S, p, plans);
export const crScore = S => S.cr.ships * K.crShip + Math.floor(S.cr.coins / K.coins);

export function newGame({ seed, mode = 'two', first = 'A', id = String(seed) }) {
  const zero = () => [0, 0, 0, 0, 0], S = { id, seed, mode, first, r: seed ^ 0x5bd1e995, n: 0, round: 0, phase: 'setup', turn: first, order: [first, other(first)], cells: [], hands: { A: zero(), B: zero() }, price: [2, 2, 2, 2, 2], ships: { A: 0, B: 0 }, credit: { A: 0, B: 0 }, deals: 0, cr: { ships: 0, coins: 0 }, offers: { A: null, B: null }, credited: false, shown: {}, log: [], over: null, placed: 0 };
  const g = geo(seed).cells, mid = g.map((c, i) => [Math.hypot((c.x - 380) / 1.3, c.y - 280) + rnd(S) * 70, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), land = [mid[0]];
  while (land.length < K.land) land.push(mid.find(i => !land.includes(i) && !g[i].sliver && g[i].near.some(j => land.includes(j))));
  const goods = shuffle(S, [...Array(K.land).keys()].map(i => i % 5)), hi = new Set(shuffle(S, land.slice(0, 11)).slice(0, 7));
  S.cells = g.map((c, i) => ({ h: land.includes(i) ? hi.has(i) ? 2 : 1 : 0, g: 0, b: null, hall: false, wall: false, sand: false })); land.forEach((i, k) => S.cells[i].g = goods[k]);
  S.tides = shuffle(S, [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2]); S.nextShip = ship(S); return S; // tides: 0 low, 1 middling, 2 high
}
const ship = S => { const [a, b] = shuffle(S, [0, 1, 2, 3, 4]), want = [0, 0, 0, 0, 0]; want[a] = 2; want[b] = 1; return want; };
const say = (S, who, what, x) => { S.log.push({ r: S.round, who, what, ...x }); S.log = S.log.slice(-14); };
export const harvestOf = (c, tide) => !c.b ? 0 : (c.hall ? 2 : 1) * (c.h === 2 || tide < 2 || c.wall ? 1 : 0) + (c.h === 1 && tide === 0 ? 1 : 0);
export const swapCost = (S, g, h) => Math.max(1, 2 + S.price[h] - S.price[g]);
export const hutCost = (S, p, boat) => { const c = COST.hut.slice(); c[1] += Math.floor(mine(S, p).length / K.fifth); if (boat) c[3]++; return c; };
export const has = (h, c) => c.every((n, i) => h[i] >= n);
const pay = (h, c) => c.forEach((n, i) => h[i] -= n);
export function hutSpots(S, p) { // square -> 'next' (joined to yours) or 'boat'
  const o = {}; S.cells.forEach((c, i) => { if (c.h && !c.b && !(S.phase === 'play' && i === S.doomed)) { if (geo(S.seed).cells[i].near.some(j => S.cells[j].b === p)) o[i] = 'next'; else if (shore(S, i)) o[i] = 'boat'; } }); return o;
}
export const riseSpots = S => S.cells.map((c, i) => !c.h && i !== S.lost && !geo(S.seed).cells[i].sliver && geo(S.seed).cells[i].near.some(j => S.cells[j].h) ? i : -1).filter(i => i >= 0);

function dawn(S) {
  S.round++; S.tide = S.tides[S.round - 1]; S.nextTide = S.round < K.rounds ? S.tides[S.round] : null; S.ship = S.nextShip; S.nextShip = S.round < K.rounds ? ship(S) : null; S.credited = false; S.got = { A: [0, 0, 0, 0, 0], B: [0, 0, 0, 0, 0] };
  for (const c of S.cells) { const n = harvestOf(c, S.tide); if (n) { S.hands[c.b][c.g] += n; S.got[c.b][c.g] += n; } } say(S, null, 'dawn', { tide: S.tide });
  const a = score(S, 'A'), b = score(S, 'B'), late = S.order[1]; S.order = a === b ? [late, other(late)] : a < b ? ['A', 'B'] : ['B', 'A']; S.turn = S.order[0]; // whoever is behind goes first and places the sandbank
  S.doomed = null; S.phase = 'play'; if (S.round >= K.warnFrom) { // the sea warns first, and only ever takes low shore without a wall
    const c = S.cells.map((c, i) => c.h === 1 && !c.wall && shore(S, i) ? i : -1).filter(i => i >= 0); if (c.length) S.doomed = c[rnd(S) * c.length | 0]; S.newGood = rnd(S) * 5 | 0; if (riseSpots(S).length) S.phase = 'rise'; }
}
function dusk(S) {
  const d = S.doomed; S.lost = null; if (d !== null && !S.cells[d].wall) { const c = S.cells[d]; if (c.b) { S.hands[c.b][0]++; S.hands[c.b][1] += c.hall ? 2 : 1; } say(S, c.b, 'lost', { i: d, hall: c.hall }); S.cells[d] = { h: 0, g: 0, b: null, hall: false, wall: false, sand: false }; S.lost = d; } else if (d !== null) say(S, S.cells[d].b, 'held', { i: d });
  if (S.ship) { S.cr.ships++; say(S, 'CR', 'ship'); S.ship = null; } S.price = S.price.map(p => p + Math.sign(2 - p));
  if (S.round >= K.rounds || S.ending) { S.phase = 'over'; S.over = finish(S); } else { if (Math.max(score(S, 'A'), score(S, 'B')) >= K.target) S.ending = true; dawn(S); }
}
export function finish(S) { const a = score(S, 'A', S.shown.A), b = score(S, 'B', S.shown.B), c = crScore(S); return { A: a, B: b, CR: c, win: c > Math.max(a, b) ? 'CR' : a === b ? 'both' : a > b ? 'A' : 'B' }; }
export const lastRound = S => S.round >= K.rounds || !!S.ending;
const okSide = a => Array.isArray(a) && a.length === 5 && a.every(n => Number.isInteger(n) && n >= 0 && n < 9);

// The only way to change a game. Anything out of turn, unaffordable or already done returns the same game untouched, so it is safe inside store.patch.
export function act(S0, who, a) {
  if (!S0 || S0.over || (a.n !== undefined && a.n !== S0.n) || (who !== 'A' && who !== 'B')) return S0; const S = clone(S0), H = S.hands[who], c = S.cells[a.i]; S.n++;
  if (a.do === 'offer') { if (S.phase === 'setup' || (a.give && (!okSide(a.give) || !okSide(a.want) || !sum(a.give) || !sum(a.want) || !has(H, a.give) || a.give.some((n, i) => n && a.want[i])))) return S0; S.offers[who] = a.give ? { give: a.give, want: a.want } : null; return S; }
  if (a.do === 'refuse') { if (!S.offers[other(who)]) return S0; S.offers[other(who)] = null; say(S, who, 'refuse'); return S; }
  if (a.do === 'accept') { const o = S.offers[other(who)], O = S.hands[other(who)]; if (!o || S.phase === 'setup' || !has(H, o.want) || !has(O, o.give)) return S0; pay(H, o.want); pay(O, o.give); o.give.forEach((n, i) => H[i] += n); o.want.forEach((n, i) => O[i] += n);
    const d = sum(o.give) - sum(o.want), kind = d > 0 ? other(who) : d < 0 ? who : null; let took = null; if (kind && !S.credited) { S.credited = true; S.credit[kind]++; took = kind; } S.deals++; S.offers = { A: null, B: null }; say(S, other(who), 'deal', { give: o.give, want: o.want, took }); return S; }
  if (S.turn !== who) return S0;
  if (S.phase === 'setup') { if (a.do !== 'place' || !c?.h || c.b) return S0; c.b = who; H[c.g]++; S.placed++; say(S, who, 'place', { i: a.i }); const f = S.first; if (S.placed === 4) { for (const p of 'AB') { S.hands[p][0]++; S.hands[p][2]++; } S.hands[f][3] += K.firstSalt; S.order = [other(f), f]; dawn(S); } else S.turn = S.placed === 3 ? f : other(f); return S; }
  if (S.phase === 'rise') { if (a.do !== 'rise' || !riseSpots(S).includes(a.i)) return S0; S.cells[a.i] = { h: 1, g: S.newGood, b: null, hall: false, wall: false, sand: true }; S.phase = 'play'; say(S, who, 'rise', { i: a.i }); return S; }
  if (S.phase !== 'play') return S0;
  if (a.do === 'hut') { const how = hutSpots(S, who)[a.i], k = how && hutCost(S, who, how === 'boat'); if (!k || !has(H, k)) return S0; pay(H, k); c.b = who; say(S, who, how === 'boat' ? 'boat' : 'hut', { i: a.i }); return S; }
  if (a.do === 'hall') { if (c?.b !== who || c.hall || !has(H, COST.hall)) return S0; pay(H, COST.hall); c.hall = true; say(S, who, 'hall', { i: a.i }); return S; }
  if (a.do === 'wall') { if (c?.b !== who || c.wall || c.h !== 1 || !has(H, COST.wall)) return S0; pay(H, COST.wall); c.wall = true; say(S, who, 'wall', { i: a.i }); return S; }
  if (a.do === 'swap') { const { g, h } = a; if (![0, 1, 2, 3, 4].includes(g) || ![0, 1, 2, 3, 4].includes(h) || g === h) return S0; const k = swapCost(S, g, h); if (H[g] < k) return S0; H[g] -= k; H[h]++; S.price[g] = Math.max(1, S.price[g] - 1); S.price[h] = Math.min(4, S.price[h] + 1); S.cr.coins++; say(S, who, 'swap', { g, h, k }); return S; }
  if (a.do === 'ship') { if (!S.ship || !has(H, S.ship)) return S0; pay(H, S.ship); S.ships[who]++; S.ship = null; say(S, who, 'ship'); return S; }
  if (a.do === 'end') { let spoil = 0; while (sum(H) > K.hold) { H[H.indexOf(Math.max(...H))]--; spoil++; } S.cr.coins += spoil; if (spoil) say(S, who, 'spoil', { k: spoil }); if (lastRound(S)) S.shown[who] = (a.plans || []).slice(0, 2).filter(k => PLANS[k]); S.offers[other(who)] = null;
    if (S.turn === S.order[0]) S.turn = S.order[1]; else dusk(S); return S; }
  return S0;
}
