// Sudoku with no screen: a solver, a grader that solves the way a person does, a generator, and hints in words.
// Squares are 0..80. A candidate set is a 9-bit number: bit 0 is digit 1.
export const LEVELS = [null,
  { name: 'Gentle', needs: 'singles only' },
  { name: 'Steady', needs: 'locked numbers and pairs' },
  { name: 'Knotty', needs: 'triples, X-wings and XY-wings' },
  { name: 'Hard', needs: 'quads, swordfish and short chains' },
  { name: 'Fiendish', needs: 'long chains' }];
const ALL = 511, row = i => i / 9 | 0, col = i => i % 9, box = i => (i / 27 | 0) * 3 + (i % 9 / 3 | 0);
export const at = i => `r${row(i) + 1}c${col(i) + 1}`;
const UNITS = [...Array(27).keys()].map(u => [...Array(81).keys()].filter(i => (u < 9 ? row(i) === u : u < 18 ? col(i) === u - 9 : box(i) === u - 18)));
const OF = [...Array(81).keys()].map(i => [row(i), 9 + col(i), 18 + box(i)]);
export const PEERS = OF.map((us, i) => [...new Set(us.flatMap(u => UNITS[u]))].filter(j => j !== i));
const SEES = PEERS.map(p => { const s = new Uint8Array(81); p.forEach(j => s[j] = 1); return s; });
const BITS = new Uint8Array(512); for (let i = 1; i < 512; i++) BITS[i] = BITS[i >> 1] + (i & 1);
const LOW = new Uint8Array(512); for (let i = 1; i < 512; i++) LOW[i] = i & 1 ? 1 : LOW[i >> 1] + 1;
export const digits = m => { const r = []; for (let d = 1; d < 10; d++) if (m >> (d - 1) & 1) r.push(d); return r; };
const BOXES = ['top left', 'top middle', 'top right', 'middle left', 'centre', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];
const unit = u => u < 9 ? `row ${u + 1}` : u < 18 ? `column ${u - 8}` : `the ${BOXES[u - 18]} box`;
const list = (a, and = 'and') => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ` ${and} ` + a[a.length - 1];
const BOXFIRST = [...Array(27).keys()].map(u => (u + 18) % 27), COUNT = ['', '', 'two', 'three', 'four'], NTH = { 2: 'pair', 3: 'triple', 4: 'quad' };

export function rng(seed) { // text in, repeatable random numbers out
  let h = 1779033703; for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  const f = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = f() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }; return f;
}

export function candidates(v) { // what each empty square could hold, from the rules alone
  const c = new Uint16Array(81);
  for (let i = 0; i < 81; i++) if (!v[i]) { let m = ALL; for (const j of PEERS[i]) if (v[j]) m &= ~(1 << v[j] - 1); c[i] = m; } return c;
}

// Plain search. Returns up to `limit` solutions, so two means the puzzle is not fair. With rnd it fills an empty grid at random.
export function solve(v, limit = 2, rnd) {
  const g = Uint8Array.from(v), r = new Uint16Array(27), out = [];
  for (let i = 0; i < 81; i++) if (g[i]) { const b = 1 << g[i] - 1; for (const u of OF[i]) { if (r[u] & b) return out; r[u] |= b; } }
  (function go() {
    let best = -1, bm = 0, n = 10;
    for (let i = 0; i < 81; i++) if (!g[i]) { const m = ALL & ~(r[row(i)] | r[9 + col(i)] | r[18 + box(i)]), k = BITS[m]; if (k < n) { n = k; best = i; bm = m; if (k < 2) break; } }
    if (best < 0) { out.push(Array.from(g)); return; }
    let ds = digits(bm); if (rnd) ds = rnd.shuffle(ds); const us = OF[best];
    for (const d of ds) { const b = 1 << d - 1; g[best] = d; for (const u of us) r[u] |= b; go(); for (const u of us) r[u] &= ~b; g[best] = 0; if (out.length >= limit) return; }
  })(); return out;
}

const combos = (a, n, f) => { const pick = []; return (function go(s) { if (pick.length === n) return f(pick); for (let i = s; i <= a.length - (n - pick.length); i++) { pick.push(a[i]); const r = go(i + 1); pick.pop(); if (r) return r; } return null; })(0); };
const drop = (c, cells, m) => { const o = []; for (const i of cells) if (c[i] & m) for (const d of digits(c[i] & m)) o.push([i, d]); return o; };
const both = (a, b) => PEERS[a].filter(i => SEES[b][i]);

const subsets = (n, level) => [
    [level, (v, c) => { for (let u = 26; u >= 0; u--) { const r = combos(UNITS[u].filter(i => c[i] && BITS[c[i]] <= n), n, p => { let m = 0; for (const i of p) m |= c[i]; if (BITS[m] !== n) return null; const o = drop(c, UNITS[u].filter(i => !p.includes(i)), m);
      return o.length ? { tech: 'Naked ' + NTH[n], out: o, look: [...p], nudge: `${COUNT[n][0].toUpperCase() + COUNT[n].slice(1)} squares in ${unit(u)} share the same ${COUNT[n]} numbers.`, text: `${list(p.map(at))} hold only ${list(digits(m))} between them. ${COUNT[n][0].toUpperCase() + COUNT[n].slice(1)} squares, ${COUNT[n]} numbers: they use them all up, so nothing else in ${unit(u)} can be ${list(digits(m), 'or')}.` } : null; }); if (r) return r; } }],
    [level, (v, c) => { for (let u = 26; u >= 0; u--) { const pos = {}; for (let d = 1; d < 10; d++) { let m = 0; UNITS[u].forEach((i, k) => { if (c[i] >> d - 1 & 1) m |= 1 << k; }); if (m && BITS[m] <= n) pos[d] = m; }
      const r = combos(Object.keys(pos).map(Number), n, ds => { let m = 0, keep = 0; for (const d of ds) { m |= pos[d]; keep |= 1 << d - 1; } if (BITS[m] !== n) return null; const p = UNITS[u].filter((i, k) => m >> k & 1), o = drop(c, p, ALL & ~keep);
        return o.length ? { tech: 'Hidden ' + NTH[n], out: o, look: p, nudge: `In ${unit(u)}, follow ${list([...ds])}.`, text: `In ${unit(u)}, the numbers ${list([...ds])} fit only in ${list(p.map(at))}. ${COUNT[n][0].toUpperCase() + COUNT[n].slice(1)} numbers, ${COUNT[n]} squares, so those squares can't hold anything else.` } : null; }); if (r) return r; } }]];
const fish = (n, level, name) => [level, (v, c) => { for (let d = 1; d < 10; d++) for (const t of [0, 9]) { const b = 1 << d - 1, pos = [];
      for (let k = 0; k < 9; k++) { let m = 0; UNITS[t + k].forEach((i, x) => { if (c[i] & b) m |= 1 << x; }); pos.push(m); }
      const r = combos([...Array(9).keys()].filter(k => BITS[pos[k]] > 1 && BITS[pos[k]] <= n), n, ks => { let m = 0; for (const k of ks) m |= pos[k]; if (BITS[m] !== n) return null; const xs = digits(m).map(x => x - 1), w = 9 - t, o = drop(c, xs.flatMap(x => UNITS[w + x].filter((i, k) => !ks.includes(k))), b);
        const a = t ? 'columns' : 'rows', z = t ? 'rows' : 'columns', A = list(ks.map(k => k + 1)), Z = list(xs.map(x => x + 1));
        return o.length ? { tech: name, out: o, look: ks.flatMap(k => UNITS[t + k].filter(i => c[i] & b)), nudge: `Follow the ${d}s in ${a} ${A}.`, text: `In ${a} ${A}, every possible ${d} sits in ${z} ${Z}. Those ${COUNT[n]} ${a} must take one ${d} from each of those ${z}, so no other square in ${z} ${Z} can be ${d}.` } : null; }); if (r) return r; } }];
const WING = [3, (v, c) => { for (let p = 0; p < 81; p++) { const k = BITS[c[p]]; if (k !== 2 && k !== 3) continue; const w = PEERS[p].filter(i => BITS[c[i]] === 2 && (k === 2 ? BITS[c[i] & c[p]] === 1 : (c[i] & c[p]) === c[i]));
      const r = combos(w, 2, ([a, b]) => { const z = c[a] & c[b]; if (BITS[z] !== 1 || c[a] === c[b] || BITS[(c[a] | c[b] | c[p])] !== 3 || (k === 2 && z & c[p])) return null; const o = drop(c, both(a, b).filter(i => i !== p && (k === 2 || SEES[p][i])), z), d = LOW[z];
        return o.length ? { tech: k === 2 ? 'XY-wing' : 'XYZ-wing', out: o, look: [p, a, b], nudge: `Start from ${at(p)} and try each of its numbers.`, text: k === 2 ? `${at(p)} is ${list(digits(c[p]), 'or')}. If it is ${LOW[c[p] & c[a]]}, ${at(a)} becomes ${d}. If it is ${LOW[c[p] & c[b]]}, ${at(b)} becomes ${d}. One of those two is ${d} whatever happens, so a square that sees both can't be ${d}.` : `${at(p)} is ${list(digits(c[p]), 'or')}, ${at(a)} is ${list(digits(c[a]), 'or')}, ${at(b)} is ${list(digits(c[b]), 'or')}. Whichever way it falls, one of the three is ${d}, so a square that sees all three can't be ${d}.` } : null; }); if (r) return r; } }];
// Every technique returns null or a step: { tech, level, put: [square, digit] } or { out: [[square, digit], ...] }, with look (squares to show), nudge and text.
const T = [
  [1, (v, c) => { for (let u = 0; u < 27; u++) { const e = UNITS[u].filter(i => !v[i]); if (e.length === 1 && c[e[0]]) { const d = LOW[c[e[0]]]; return { tech: 'Last square', put: [e[0], d], look: UNITS[u], nudge: `One square is left in ${unit(u)}.`, text: `Only ${at(e[0])} is empty in ${unit(u)}, and the missing number is ${d}.` }; } } }],
  [1, (v, c) => { for (const u of BOXFIRST) for (let d = 1; d < 10; d++) { let n = 0, w = 0; for (const i of UNITS[u]) { if (v[i] === d) { n = 9; break; } if (c[i] >> d - 1 & 1) { n++; w = i; } }
      if (n === 1) return { tech: 'Hidden single', put: [w, d], look: UNITS[u], nudge: `Look for the ${d} in ${unit(u)}.`, text: `In ${unit(u)}, ${d} can only go in ${at(w)}. Every other empty square there is ruled out for ${d}.` }; } }],
  [1, (v, c) => { for (let i = 0; i < 81; i++) if (!v[i] && BITS[c[i]] === 1) { const d = LOW[c[i]], seen = ALL & ~candidates(v)[i]; return { tech: 'Naked single', put: [i, d], look: [i], nudge: `Count what ${at(i)} can see.`, text: BITS[seen] === 8 ? `${at(i)} can already see ${list(digits(seen))}. Only ${d} is left for it.` : `${at(i)} sees ${list(digits(seen))}, and we have ruled out ${list(digits(ALL & ~seen & ~c[i]))}. Only ${d} is left.` }; } }],
  [2, (v, c) => { for (const u of BOXFIRST) for (let d = 1; d < 10; d++) { const p = UNITS[u].filter(i => c[i] >> d - 1 & 1); if (p.length < 2 || p.length > 3) continue;
      for (const w of u > 17 ? [row(p[0]), 9 + col(p[0])] : [18 + box(p[0])]) if (p.every(i => OF[i].includes(w))) { const o = drop(c, UNITS[w].filter(i => !p.includes(i)), 1 << d - 1); if (o.length) return { tech: u > 17 ? 'Pointing numbers' : 'Claiming numbers', out: o, look: p, nudge: `Where can ${d} go in ${unit(u)}?`, text: `In ${unit(u)}, ${d} has to be at ${list(p.map(at), 'or')}. Those squares are all in ${unit(w)} too, so ${d} can't be anywhere else in ${unit(w)}.` }; } } }],
  ...subsets(2, 2), ...subsets(3, 3),
  fish(2, 3, 'X-wing'), WING, ...subsets(4, 4), fish(3, 4, 'Swordfish'), fish(4, 4, 'Jellyfish'),
  [4, (v, c) => chain(c, 4, true)], [5, (v, c) => chain(c, 24, false)]];

// A chain: suppose this square is not that number, and follow what is forced until something useful must be true.
function chain(c, max, one) {
  const strong = new Map(), N = (i, d) => i * 9 + d - 1;
  const links = n => { if (strong.has(n)) return strong.get(n); const i = n / 9 | 0, d = n % 9 + 1, b = 1 << d - 1, r = []; if (!one && BITS[c[i]] === 2) r.push(N(i, LOW[c[i] & ~b]));
    for (const u of OF[i]) { let k = 0, w = -1; for (const j of UNITS[u]) if (j !== i && c[j] & b) { k++; w = j; } if (k === 1) r.push(N(w, d)); } strong.set(n, r); return r; };
  let best = null, len = max + 1;
  for (let s = 0; s < 729; s++) { const si = s / 9 | 0, sd = s % 9 + 1; if (!(c[si] >> sd - 1 & 1) || !links(s).length) continue;
    const from = [new Int16Array(729).fill(-1), new Int16Array(729).fill(-1)]; let q = [s], on = 0, n = 1; from[0][s] = s;
    while (q.length && n < len) { const nx = []; n++;
      for (const x of q) { const i = x / 9 | 0, d = x % 9 + 1, b = 1 << d - 1;
        if (!on) { for (const y of links(x)) if (from[1][y] < 0) { from[1][y] = x; nx.push(y); } }
        else { if (!one) for (const e of digits(c[i] & ~b)) { const y = N(i, e); if (from[0][y] < 0) { from[0][y] = x; nx.push(y); } } for (const j of PEERS[i]) if (c[j] & b) { const y = N(j, d); if (from[0][y] < 0) { from[0][y] = x; nx.push(y); } } } }
      on ^= 1; q = nx; if (!on || n < 4) continue;
      for (const y of nx) { const i = y / 9 | 0, d = y % 9 + 1; let o = null, put = null;
        if (y === s) put = [i, d]; else if (d === sd) o = drop(c, both(i, si), 1 << d - 1); else if (i === si) o = drop(c, [i], c[i] & ~(1 << d - 1 | 1 << sd - 1)); else if (SEES[i][si]) o = [...drop(c, [si], 1 << d - 1), ...drop(c, [i], 1 << sd - 1)];
        if (put || o?.length) { const path = [y]; let t = 1, z = y; do { z = from[t][z]; t ^= 1; path.unshift(z); } while (!(t === 0 && z === s)); best = { put, o, path }; len = n; break; } } } }
  if (!best) return null; const P = best.path, sq = x => at(x / 9 | 0), dg = x => x % 9 + 1, a = P[0], z = P[P.length - 1], walk = [];
  for (let k = 1; k < P.length; k++) walk.push(k % 2 ? `${sq(P[k])} must be ${dg(P[k])}` : `${sq(P[k])} isn't ${dg(P[k])}`);
  const end = best.put ? `That contradicts itself, so ${sq(a)} is ${dg(a)} after all.` : dg(a) === dg(z) ? `So one of ${sq(a)} and ${sq(z)} is always ${dg(a)}, and a square that sees both can't be.` : `So either ${sq(a)} is ${dg(a)} or ${sq(z)} is ${dg(z)}, and whatever clashes with both is out.`;
  return { tech: one ? 'Short chain on one number' : 'Chain', ...(best.put ? { put: best.put } : { out: best.o }), look: [...new Set(P.map(x => x / 9 | 0))], path: P.map(x => [x / 9 | 0, dg(x)]), nudge: `Suppose ${sq(a)} is not ${dg(a)}, and see what follows.`, text: `Suppose ${sq(a)} isn't ${dg(a)}. Then ${walk.join(', so ')}. ${end}` };
}

export function nextStep(v, c, max = 5) { for (let k = 0; k < T.length; k++) { const [level, f] = T[k]; if (level > max) return null; const s = f(v, c); if (s) { s.level = level; s.rank = k; return s; } } return null; }
export function apply(v, c, s) { if (s.put) { const [i, d] = s.put; v[i] = d; c[i] = 0; for (const j of PEERS[i]) c[j] &= ~(1 << d - 1); } else for (const [i, d] of s.out) c[i] &= ~(1 << d - 1); }
// Solve as a person would. Hardness is the hardest step needed; work counts how many non-obvious steps there were.
export function grade(g, max = 5) {
  const v = Array.from(g), c = candidates(v), used = {}; let level = 0, hardest = '', work = 0, top = -1;
  for (;;) { if (!v.includes(0)) return { ok: true, level, hardest, work, used, v }; const s = nextStep(v, c, max); if (!s) return { ok: false, level: 9 }; if (s.level > level) level = s.level; if (s.rank > top) { top = s.rank; hardest = s.tech; } if (s.level > 1) work++; used[s.tech] = (used[s.tech] || 0) + 1; apply(v, c, s); }
}
// A generator function: it pauses often so the page can breathe. Same seed and level, same puzzle, on every computer.
export function* make(seed, level) {
  const r = rng(seed + '/' + level);
  for (let tries = 1; ; tries++) {
    const full = solve(Array(81).fill(0), 1, r)[0], g = full.slice(), order = r.shuffle([...Array(41).keys()]); let n = 81; yield tries;
    const floor = level === 1 ? 30 + (r() * 5 | 0) : 0; // gentle ones keep a few spare numbers: shorter, not trivial
    for (const i of order) { const j = 80 - i, a = g[i], b = g[j]; if (n <= floor) break; g[i] = g[j] = 0; const fine = level < 4 ? grade(g, level).ok : solve(g, 2).length === 1; if (fine) n -= i === j ? 1 : 2; else { g[i] = a; g[j] = b; } yield tries; }
    const q = grade(g); if (q.ok && q.level === level && (level === 1 || q.work >= (level === 2 ? 3 : 4))) return { g: g.join(''), level, hardest: q.hardest, clues: n, tries };
  }
}
export function makeNow(seed, level) { const it = make(seed, level); for (;;) { const x = it.next(); if (x.done) return x.value; } }
export async function makeSoon(seed, level, alive = () => true) { const it = make(seed, level); for (;;) { const end = performance.now() + 8; do { const x = it.next(); if (x.done) return x.value; } while (performance.now() < end); await new Promise(r => setTimeout(r)); if (!alive()) return null; } }
