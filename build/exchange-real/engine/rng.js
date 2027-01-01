// Seeded randomness. Each purpose has its own stream, so one player's choice does not reshuffle everybody else's luck.
export function rnd(S, stream = 'main') {
  let s = S.rs[stream];
  if (s === undefined) { s = S.seed | 0; for (let i = 0; i < stream.length; i++) s = Math.imul(s ^ stream.charCodeAt(i), 0x5bd1e995) ^ (s >>> 13); }
  s = (s + 0x6D2B79F5) | 0; S.rs[stream] = s;
  let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
export const range = (S, a, b, st) => a + (b - a) * rnd(S, st);
export const int = (S, a, b, st) => a + Math.floor(rnd(S, st) * (b - a + 1));           // both ends included
export const chance = (S, p, st) => rnd(S, st) < p;
export const pick = (S, arr, st) => arr[Math.floor(rnd(S, st) * arr.length)];
export const norm = (S, m = 0, sd = 1, st) => m + sd * Math.sqrt(-2 * Math.log(1 - rnd(S, st))) * Math.cos(6.283185307 * rnd(S, st));
export const gumbel = (S, st) => -Math.log(-Math.log(rnd(S, st) * .999998 + 1e-6));
export function weighted(S, arr, w, st) { let t = 0; const ws = arr.map(a => { const x = Math.max(0, w(a)); t += x; return x; }); if (!(t > 0)) return null; let r = rnd(S, st) * t; for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r < 0) return arr[i]; } return arr[arr.length - 1]; }
export function shuffle(S, arr, st) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S, st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Round a fractional count up or down at random so that the average is right.
export const round = (S, x, st) => { const f = Math.floor(x); return f + (rnd(S, st) < x - f ? 1 : 0); };
