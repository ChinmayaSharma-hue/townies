// Every sound in town, worked out as numbers. No audio files. Instruments, effects and weather are drawn into short buffers once,
// kept, and then played back, which costs the computer far less than running many oscillators.
export const RATE = 24000;
const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const hz = m => 440 * 2 ** ((m - 69) / 12);

// ---- loudness, the way broadcasters measure it (BS.1770 weighting), so that everything can be set to a known level
export function kweight(d, sr) {
  const o = new Float32Array(d.length);
  let K = Math.tan(Math.PI * 1681.974 / sr), Vh = 10 ** (3.99984 / 20), Vb = Vh ** .49967, Q = .70718, a0 = 1 + K / Q + K * K;
  let b0 = (Vh + Vb * K / Q + K * K) / a0, b1 = 2 * (K * K - Vh) / a0, b2 = (Vh - Vb * K / Q + K * K) / a0, a1 = 2 * (K * K - 1) / a0, a2 = (1 - K / Q + K * K) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; }
  K = Math.tan(Math.PI * 38.1355 / sr); Q = .50033; a0 = 1 + K / Q + K * K; a1 = 2 * (K * K - 1) / a0; a2 = (1 - K / Q + K * K) / a0; x1 = x2 = y1 = y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = o[i], y = x - 2 * x1 + x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; }
  return o;
}
export function loudest(d, sr, win = .1) { const k = kweight(d, sr), n = Math.max(1, Math.min(d.length, win * sr | 0)); let s = 0, m = 0; for (let i = 0; i < k.length; i++) { s += k[i] * k[i]; if (i >= n) s -= k[i - n] * k[i - n]; if (s > m) m = s; } return Math.sqrt(m / n); }

// ---- a strip of tape to draw on
export class Tape {
  constructor(sec, seed = 1, sr = RATE) { this.sr = sr; this.d = new Float32Array(Math.ceil(sec * sr)); this.r = rng(seed); }
  rnd(a, b) { return a + (b - a) * this.r(); }
  // a struck tone that dies away; `to` bends the pitch over `gl` seconds
  ping(t, f, a, t60, { att = .0015, to = 0, gl = .05, ph = 0 } = {}) {
    const { d, sr } = this, s = Math.max(0, t * sr | 0), n = Math.min(d.length - s, t60 * sr * 1.15 | 0), na = Math.max(1, att * sr), fade = Math.max(1, n * .12);
    if (n <= 0 || f > sr * .46) return this;
    const env = i => (i < na ? .5 - .5 * Math.cos(Math.PI * i / na) : 1) * (i > n - fade ? (n - i) / fade : 1);
    if (to) { let p = ph; for (let i = 0; i < n; i++) { const g = Math.min(1, i / sr / gl), ff = f * (to / f) ** g; p += TAU * ff / sr; d[s + i] += a * 10 ** (-3 * i / sr / t60) * env(i) * Math.sin(p); } return this; }
    const w = TAU * f / sr, k = 10 ** (-3 / t60 / sr), c = 2 * k * Math.cos(w), k2 = k * k; let y1 = a / k * Math.sin(ph - w), y2 = a / k2 * Math.sin(ph - 2 * w);
    for (let i = 0; i < n; i++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; d[s + i] += y * env(i); } return this;
  }
  // filtered noise; the filter may slide from f to `to`
  hiss(t, dur, a, f, q = 1, { to = f, att = .003, pow = 2, mode = 'bp', hold = 0 } = {}) {
    const { d, sr, r } = this, s = Math.max(0, t * sr | 0), n = Math.min(d.length - s, dur * sr | 0), na = Math.max(1, att * sr), k = 1 / q; let x1 = 0, x2 = 0, g, a1, a2, a3;
    for (let i = 0; i < n; i++) {
      if (!(i & 31)) { g = Math.tan(Math.PI * clamp(f * (to / f) ** (i / n), 30, sr * .45) / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      const v0 = r() * 2 - 1, v3 = v0 - x2, v1 = a1 * x1 + a2 * v3, v2 = x2 + a2 * x1 + a3 * v3; x1 = 2 * v1 - x1; x2 = 2 * v2 - x2;
      const u = i / n, e = i < na ? .5 - .5 * Math.cos(Math.PI * i / na) : u < hold ? 1 : (1 - (u - hold) / (1 - hold)) ** pow;
      d[s + i] += a * e * (mode === 'lp' ? v2 : mode === 'hp' ? v0 - k * v1 - v2 : v1 * k);
    } return this;
  }
  // a throat: a buzz and some breath shaped by three vowels' worth of resonance. pitch, loud and vowel are functions of 0..1
  voice(t, dur, pitch, loud, vowel, breath = .12, rough = 0) {
    const { d, sr, r } = this, s = Math.max(0, t * sr | 0), n = Math.min(d.length - s, dur * sr | 0), f3 = [[0, 0], [0, 0], [0, 0]], co = [[], [], []]; let p = 0, lp = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n; if (!(i & 63)) { const v = vowel(u); for (let j = 0; j < 3; j++) { const g = Math.tan(Math.PI * clamp(v[j][0], 60, sr * .44) / sr), k = 1 / v[j][1], a1 = 1 / (1 + g * (g + k)); co[j] = [a1, g * a1, g * g * a1, k * v[j][2]]; } }
      p += pitch(u) * (1 + rough * (r() - .5)) / sr; if (p >= 1) p -= 1;
      const src = (1 - p) * (1 - p) * 1.6 - .53; lp += .5 * (src - lp); const x = lp * (1 - breath) + (r() * 2 - 1) * breath; let y = 0;
      for (let j = 0; j < 3; j++) { const c = co[j], z = f3[j], v3 = x - z[1], v1 = c[0] * z[0] + c[1] * v3, v2 = z[1] + c[1] * z[0] + c[2] * v3; z[0] = 2 * v1 - z[0]; z[1] = 2 * v2 - z[1]; y += v1 * c[3]; }
      d[s + i] += y * loud(u);
    } return this;
  }
  knock(t, f, a, { dull = 0, t60 = .11, click = .5 } = {}) { const w = 1 - dull; this.ping(t, f, a, t60).ping(t, f * 2.31, a * .5 * w, t60 * .6).ping(t, f * 3.72, a * .28 * w, t60 * .4); return this.hiss(t, .014, a * click * w, f * 4, .8, { att: .0006 }); }
  bell(t, f, a, t60, parts = [[1, 1, 1], [2.76, .45, .6], [5.4, .18, .3]]) { for (const [k, b, e] of parts) this.ping(t, f * k, a * b, t60 * e, { att: .001, ph: k }); return this; }
  // set the loudest tenth of a second to `db`, never letting a peak pass `cap`, with no click at either end
  done(db = -18, cap = .6, fade = .02) {
    const { d, sr } = this; let m = 0, dc = 0; for (const x of d) dc += x; dc /= d.length; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i] -= dc); if (a > m) m = a; }
    const g = m ? Math.min(10 ** (db / 20) / (loudest(d, sr) || 1e-9), cap / m) : 0, a = Math.min(24, d.length), b = Math.min(d.length, Math.max(1, fade * sr | 0));
    for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, i / a) * Math.min(1, (d.length - 1 - i) / b); return d;
  }
}

// ---- instruments. Each is drawn every third semitone and bent at most one semitone when played.
const K = (sec, win, draw) => ({ sec, win, draw });
export const STRUCK = {
  // felt piano: a soft hammer, a round tone, little glitter
  felt: K(3.2, .35, (s, f) => { const b = clamp(4.6 * (260 / f) ** .5, 1.6, 6); for (let n = 1; n < 10; n++) { const fn = n * f * Math.sqrt(1 + .00035 * n * n), a = n ** -1.15 * Math.exp(-.34 * n * (f / 330) ** .4) * (.8 + .4 * s.r()), t = b / (1 + .32 * (n - 1)); s.ping(0, fn, a, t, { att: .005, ph: n }); if (n < 4) s.ping(0, fn * 1.0006, a * .5, t * 1.3, { att: .007, ph: n * 2 }); } s.hiss(0, .05, .1, 380, .8, { mode: 'lp' }); }),
  // nylon string or small harp
  pluck: K(2.2, .25, (s, f) => { const b = clamp(2.2 * (260 / f) ** .6, .8, 3); for (let n = 1; n < 13; n++) s.ping(0, n * f * Math.sqrt(1 + .00012 * n * n), Math.sin(n * Math.PI * .29) / n ** 1.35 * Math.exp(-.07 * n * f / 330), b / (1 + .16 * n * n ** .5), { att: .0018, ph: .3 * n }); s.hiss(0, .012, .1, 1500, .7); }),
  // the court's harpsichord, with its coat on
  quill: K(1.5, .25, (s, f) => { for (let n = 1; n < 17; n++) s.ping(0, n * f, Math.sin(n * Math.PI * .14) / n ** .85 * Math.exp(-.075 * n * f / 300), 1.25 / (1 + .1 * n), { att: .001, ph: n }); s.hiss(0, .008, .12, 2600, .8); }),
  box: K(2.0, .3, (s, f) => { s.bell(0, f, 1, 1.9, [[1, 1, 1], [1.002, .3, .8], [2.01, .12, .5], [3.93, .16, .22], [6.1, .05, .1]]); s.hiss(0, .006, .1, 3000, .8); }),
  mallet: K(.9, .16, (s, f) => { s.bell(0, f, 1, .75 * (330 / f) ** .3, [[1, 1, 1], [3.98, .2, .22], [9.1, .05, .08]]); s.hiss(0, .01, .09, 900, .8); }),
  // upright bass: mostly second to fourth partials, since laptop speakers cannot play the first
  bass: K(1.5, .25, (s, f) => { const a = [1, .95, .62, .34, .2, .1, .06]; a.forEach((v, i) => s.ping(0, f * (i + 1), v, 1.5 / (1 + .34 * i), { att: .006, ph: i })); s.hiss(0, .03, .2, 420, .9, { mode: 'lp' }); })
};
export const sampleKey = m => Math.round(m / 3) * 3;
export function drawNote(inst, key) { const k = STRUCK[inst], s = new Tape(k.sec, hash(inst + key)); k.draw(s, hz(key)); const d = s.d, g = .1 / (loudest(d, RATE, k.win) || 1); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); const gg = Math.min(g, .75 / m), n = d.length; for (let i = 0; i < n; i++) d[i] *= gg * Math.min(1, (n - 1 - i) / (RATE * .25)); return d; }
// organ and reed hold their notes, so they stay as oscillators with these overtones
export const HELD = { reed: [1, .07, .5, .05, .2, .05, .09, .03, .04], organ: [1, .62, .3, .3, .05, .12, 0, .06], string: [1, .5, .34, .22, .15, .1, .07, .05, .03] };
// brushes and small wooden things
const D = {
  tap: [.16, -25, s => s.hiss(0, .13, .8, 1700, .6, { pow: 3 }).hiss(0, .07, .5, 420, .8).ping(0, 205, .22, .07)],
  swirl: [.62, -33, s => s.hiss(0, .6, .7, 1500, .55, { to: 2300, att: .22, pow: 1.6 })],
  kick: [.28, -25, s => s.ping(0, 118, 1, .2, { to: 68, gl: .06, att: .004 }).ping(0, 190, .4, .08).hiss(0, .02, .15, 500, .7, { mode: 'lp' })],
  tick: [.06, -31, s => s.hiss(0, .045, .8, 4200, .9, { pow: 3 })],
  wood: [.14, -27, s => s.ping(0, 780, 1, .08).ping(0, 1310, .4, .05).hiss(0, .008, .3, 2000, .8)],
  shake: [.12, -31, s => s.hiss(0, .1, .8, 3600, .7, { att: .03, pow: 2 })],
  clap: [.16, -27, s => { for (const t of [0, .011, .021]) s.hiss(t, .03, .6, 1150, 1.1); s.hiss(.026, .1, .5, 1250, .9, { pow: 3 }); }],
  rail: [.26, -27, s => s.ping(0, 132, .8, .14).ping(0, 262, .6, .09).ping(0, 415, .25, .05).hiss(0, .05, .5, 700, .7, { pow: 3 })],
  ticker: [.07, -31, s => s.ping(0, 1900, .5, .03).ping(0, 2650, .3, .02).hiss(0, .012, .4, 3000, 1)]
};
export const DRUMS = Object.keys(D);
export const drawDrum = n => { const [sec, db, f] = D[n], s = new Tape(sec, hash(n)); f(s); return s.done(db, .5, .01); };

// ---- effects: name: [seconds, level in dB, title, draw(tape, size 0..1), cares about size]
const coin = (s, t, a) => { const f = s.rnd(2150, 2900); s.ping(t, f, a, .22).ping(t, f * 1.49, a * .6, .16).ping(t, f * 2.17, a * .35, .1).hiss(t, .006, a * .6, 4000, 1); };
const step = (s, t, a) => s.ping(t, s.rnd(135, 155), a * .6, .07).hiss(t, .05, a * .8, s.rnd(480, 620), .9, { pow: 3 }).hiss(t + .055, .06, a * .35, 1500, .7, { att: .01 });
const clack = (s, t, a) => s.ping(t, s.rnd(1150, 1350), a * .6, .035).ping(t, 2450, a * .3, .02).hiss(t, .018, a, 2300, .7).ping(t + .004, 260, a * .5, .05);
const paper = (s, t, d, a, f = 2600, to = 3800) => { s.hiss(t, d, a, f, .6, { to, att: d * .3, pow: 1.3 }); for (let i = 0; i < d * 60; i++) s.hiss(t + s.r() * d * .85, s.rnd(.006, .025), a * s.rnd(.4, 1.3), s.rnd(1700, 4600), 1.1); };
const clink = (s, t, f, a, e = .35) => s.bell(t, f, a, e, [[1, 1, 1], [1.61, .5, .7], [2.42, .35, .5], [3.3, .15, .3]]);
const note = (s, kind, m, t, a) => { const k = new Tape(STRUCK[kind].sec, m); STRUCK[kind].draw(k, hz(m)); let p = 0; for (const x of k.d) p = Math.max(p, Math.abs(x)); const o = t * s.sr | 0; for (let i = 0; i < k.d.length && o + i < s.d.length; i++) s.d[o + i] += k.d[i] / p * a; };
const tune = (kind, list) => s => list.forEach(([m, t, a = 1]) => note(s, kind, m, t, a));
const V = { ah: [[760, 5, 1], [1250, 7, .6], [2600, 8, .25]], oh: [[460, 5, 1], [850, 7, .6], [2500, 8, .18]], eh: [[540, 5, 1], [1750, 8, .5], [2500, 8, .25]], oo: [[330, 5, 1], [800, 7, .4], [2300, 8, .12]], ee: [[300, 5, 1], [2200, 9, .4], [2900, 9, .25]] };
const mixV = (a, b) => u => a.map((x, i) => [x[0] + (b[i][0] - x[0]) * u, x[1], x[2] + (b[i][2] - x[2]) * u]);
function talk(s, dur, seat, near = 1) { // one person talking without words
  const low = s.r() < .5, f0 = low ? s.rnd(105, 145) : s.rnd(175, 230), vs = [V.ah, V.oh, V.eh, V.oo]; let t = s.rnd(0, .5) * (seat ? 1 : 0);
  while (t < dur) { const words = 2 + s.r() * 6 | 0, base = f0 * s.rnd(.94, 1.1); for (let i = 0; i < words && t < dur; i++) { const d = s.rnd(.1, .22), a = s.rnd(.4, 1) * near, v = vs[s.r() * 4 | 0], w = vs[s.r() * 4 | 0], p = base * (1 - i / words * .16) * s.rnd(.96, 1.05); s.voice(t, d, u => p * (1 + .05 * Math.sin(u * 3)), u => a * Math.sin(Math.PI * u) ** .7, mixV(v, w), .1); if (s.r() < .35) s.hiss(t + d, .05, a * .12, s.rnd(2200, 3600), .9, { att: .015 }); t += d * s.rnd(.85, 1.15); } t += s.rnd(.15, .9); }
}
function claps(s, dur, people) { for (let i = 0; i < people; i++) { const f = s.rnd(850, 1900), p = s.rnd(.17, .27), a = s.rnd(.35, 1), from = s.r() * .3, until = dur * s.rnd(.6, .97); for (let t = from; t < until; t += p * s.rnd(.9, 1.1)) { const e = a * Math.min(1, .5 + t) * (1 - .6 * t / dur); s.hiss(t, .028, e, f, 1.3, { att: .0007, pow: 3 }); s.hiss(t, .012, e * .4, f * 2.2, .8); } } }
const FX = {
  coin: [.34, -20, 'One coin', s => { coin(s, 0, 1); coin(s, .07, .35); }],
  coins: [.85, -19, 'Coins', (s, z) => { const n = 4 + z * 8 | 0; for (let i = 0; i < n; i++) coin(s, i * .05 + s.r() * .04, s.rnd(.4, 1)); }, 1],
  till: [1.3, -18, 'Shop till', s => { s.knock(0, 210, .8).hiss(.05, .16, .35, 900, .8, { to: 1700, att: .05 }).knock(.2, 160, .9); s.bell(.1, 1568, .55, 1.0); coin(s, .24, .2); coin(s, .29, .16); }],
  stamp: [.36, -17, 'Rubber stamp', s => s.ping(0, 128, 1, .12, { to: 92 }).ping(0, 310, .5, .06).hiss(0, .05, .9, 620, .7, { pow: 3 }).hiss(.15, .08, .22, 1700, .9, { att: .03 })],
  gavel: [.95, -16, 'Gavel', (s, z) => { const n = z < .34 ? 1 : z < .75 ? 2 : 3; for (let i = 0; i < n; i++) s.knock(i * .25, 305, 1, { t60: .17 }).ping(i * .25, 152, .7, .12); }, 1],
  newspaper: [.85, -21, 'Newspaper', s => { paper(s, 0, .22, .8, 1700, 3200); paper(s, .27, .2, .7, 2400, 1700); s.ping(.52, 170, .6, .08).hiss(.52, .09, 1, 900, .6, { pow: 3 }); }],
  page: [.42, -22, 'Page turn', s => { s.hiss(0, .3, .8, 1500, .7, { to: 3900, att: .14, pow: 1.4 }); paper(s, .05, .2, .3); s.hiss(.28, .05, .6, 1200, .8); }],
  crumple: [.7, -21, 'Paper crumpled', s => { for (let i = 0; i < 46; i++) { const t = s.r() ** .8 * .6; s.hiss(t, s.rnd(.006, .03), s.rnd(.3, 1), s.rnd(1300, 4200), 1.2); } }],
  seal: [.62, -19, 'Wax seal', s => s.hiss(0, .2, .5, 340, 1.1, { to: 210, att: .07, mode: 'lp' }).ping(.17, 142, 1, .11).hiss(.17, .04, .5, 800, .8).hiss(.36, .03, .5, 1900, 1.4).ping(.37, 880, .25, .05).ping(.4, 1180, .15, .04)],
  letterbox: [.72, -19, 'Letter through the door', s => { s.ping(0, 720, .22, .14, { to: 980, gl: .1, att: .03 }); paper(s, .09, .16, .4); s.knock(.29, 540, 1, { t60: .1 }).ping(.29, 1480, .3, .16).ping(.34, 1510, .14, .1); s.hiss(.5, .07, .5, 1000, .7, { pow: 3 }); }],
  shopbell: [1.15, -20, 'Bell over the shop door', s => [0, .09, .2, .29, .42, .55].forEach((t, i) => s.bell(t, i % 2 ? 1760 : 1865, .8 * .74 ** i, .65))],
  doorbell: [1.5, -19, 'Doorbell', s => { s.bell(0, 659, 1, 1.0, [[1, 1, 1], [2, .3, .6], [3.01, .15, .4]]); s.bell(.42, 523, 1, 1.1, [[1, 1, 1], [2, .3, .6], [3.01, .15, .4]]); }],
  door: [.85, -19, 'Door', s => { let t = .03; while (t < .34) { s.ping(t, 330 + t * 420, .3, .022); t += .012 + s.r() * .01; } s.knock(.5, 135, 1, { t60: .15 }).ping(.5, 84, .7, .15).ping(.56, 640, .25, .05); }],
  knock: [.62, -18, 'Knock at the door', s => [0, .15, .3].forEach((t, i) => s.knock(t, 235, [.8, .7, 1][i], { t60: .1, click: .25 }))],
  lock: [.55, -20, 'Key in a lock', s => { for (const t of [0, .035, .075]) s.ping(t, 2300 + t * 2000, .3, .03).hiss(t, .01, .5, 3000, 1); s.knock(.27, 480, .9, { t60: .07 }).ping(.27, 1350, .3, .07); }],
  bank: [1.5, -17, 'Bank vault', s => { for (let i = 0; i < 6; i++) s.ping(i * .055, 1050 - i * 40, .3, .035).hiss(i * .055, .01, .35, 2200, 1); s.ping(.42, 98, 1, .5).ping(.42, 196, .8, .4).ping(.42, 293, .4, .35).ping(.42, 497, .3, .25).hiss(.42, .08, 1, 500, .6, { pow: 3 }).knock(.62, 240, .5); }],
  up: [1.1, -21, 'Share price up', (s, z) => tune('mallet', [[66, 0, .7], [69, .09, .8], [74, .18, 1], ...z > .6 ? [[78, .28, .9]] : []])(s), 1],
  down: [1.1, -21, 'Share price down', (s, z) => tune('mallet', [[74, 0, .9], [69, .1, .8], [65, .21, .9], ...z > .6 ? [[62, .33, .9]] : []])(s), 1],
  ticker: [.6, -25, 'Ticker tape', s => { let t = 0; while (t < .5) { clack(s, t, s.rnd(.3, .7)); t += s.rnd(.028, .07); } }],
  right: [1.3, -20, 'Right', tune('box', [[74, 0, .7], [81, .12, 1]])],
  wrong: [.85, -21, 'Wrong', tune('mallet', [[62, 0, 1], [61, .16, 1]])],
  notice: [1.5, -22, 'Something has arrived', tune('box', [[77, 0, .8], [74, .16, .7], [81, .32, .9]])],
  win: [3.0, -20, 'A good result', s => { tune('felt', [[53, 0, .6], [60, .02, .5], [69, 0, .6], [72, .16, .7], [77, .32, .9], [76, .62, .6], [72, .78, .8], [57, .78, .5], [65, .8, .5], [58, 1.12, .5], [65, 1.14, .5], [74, 1.12, .8], [53, 1.5, .6], [60, 1.52, .5], [69, 1.53, .6], [77, 1.55, .9]])(s); tune('pluck', [[81, 1.72, .25], [84, 1.84, .22]])(s); }],
  loss: [3.0, -21, 'Better luck next month', tune('felt', [[50, 0, .6], [57, .02, .5], [65, .03, .5], [72, 0, .7], [69, .34, .6], [55, .7, .5], [62, .72, .5], [70, .7, .7], [67, 1.04, .6], [53, 1.42, .6], [60, 1.45, .5], [65, 1.48, .8]])],
  drumroll: [1.75, -20, 'Drum roll', s => { let t = 0; while (t < 1.4) { const a = .15 + .75 * (t / 1.4) ** 2; s.hiss(t, .05, a, 1500, .7, { pow: 2 }).ping(t, 205, a * .3, .05); t += .036 + s.r() * .006; } s.hiss(1.45, .2, 1.3, 1500, .6, { pow: 3 }).ping(1.45, 120, 1, .2); }],
  murmur: [2.4, -25, 'Crowd murmuring', (s, z) => { const n = Math.round(2 + z * 9); for (let i = 0; i < n; i++) talk(s, 2.1, i, s.rnd(.5, 1)); }, 1, 16000],
  applause: [3.0, -21, 'Applause', (s, z) => claps(s, 1.5 + z * 1.4, Math.round(3 + z * z * 50)), 1],
  gasp: [.8, -22, 'A crowd draws breath', s => { for (let i = 0; i < 5; i++) s.hiss(i * .02, .42, .6, s.rnd(700, 1000), 2.2, { to: s.rnd(1300, 1700), att: .2, pow: 1.5 }); s.hiss(0, .4, .5, 2400, .9, { att: .22 }); }],
  aww: [1.3, -23, 'A crowd feels for you', s => { for (let i = 0; i < 6; i++) { const f = s.rnd(165, 300), o = s.r() * .08; s.voice(o, 1.05, u => f * (1.08 - .22 * u) * (1 + .008 * Math.sin(u * 34 + i)), u => Math.sin(Math.PI * u ** .7) ** 1.2, mixV(V.ah, V.oh), .14); } }],
  footsteps: [1.55, -22, 'Footsteps', s => [0, .37, .73, 1.1].forEach((t, i) => step(s, t, [.9, .75, 1, .7][i]))],
  hammer: [.95, -18, 'Hammering', s => [0, .27, .54].forEach((t, i) => s.knock(t, 262, [.8, .9, 1][i], { t60: .09 }).ping(t, 1420 + i * 60, .35, .1).ping(t, 2380, .16, .06))],
  saw: [1.3, -22, 'Sawing', s => [0, .38, .74].forEach((t, i) => { s.hiss(t, .3, .8, i % 2 ? 1500 : 1050, 1.1, { to: i % 2 ? 1000 : 1700, att: .08, pow: 1.2, hold: .5 }); })],
  dig: [.8, -20, 'Digging', s => { s.hiss(0, .2, .7, 900, .7, { to: 1900, att: .1 }); for (let i = 0; i < 12; i++) s.hiss(.03 + s.r() * .16, .012, .4, s.rnd(1500, 3200), 1.3); s.ping(.42, 105, .9, .1).hiss(.42, .16, .9, 480, .7, { pow: 2.5 }); }],
  dice: [.85, -19, 'Dice', s => { let t = 0, g = .035; for (let i = 0; i < 11; i++) { s.knock(t, s.rnd(900, 1400), s.rnd(.5, 1) * (1 - i * .05), { t60: .04 }); t += g * s.rnd(.7, 1.3); g *= 1.16; } }],
  piece: [.2, -18, 'Wooden piece', s => s.knock(0, 620, 1, { t60: .07 }).ping(0, 205, .5, .07).knock(.045, 760, .2, { t60: .04 })],
  cards: [.75, -21, 'Cards', s => { for (let i = 0; i < 22; i++) s.hiss(i * .019 + s.r() * .004, .014, .35 + i * .02, 1900 + i * 45, 1.1); s.hiss(.55, .05, 1, 1200, .8, { pow: 3 }).ping(.55, 300, .4, .05); }],
  typewriter: [1.15, -21, 'Typewriter', (s, z) => { let t = 0; const n = 6 + z * 4 | 0; for (let i = 0; i < n && t < .85; i++) { clack(s, t, s.rnd(.6, 1)); t += s.rnd(.075, .16); } if (z > .6) s.bell(.86, 1975, .4, .26); }, 1],
  chalk: [.85, -22, 'Chalk on a board', s => [[0, .13], [.2, .1], [.38, .3]].forEach(([t, d]) => { s.knock(t, 850, .4, { t60: .03 }); s.hiss(t, d, .6, 2400, 1.6, { att: .01, pow: 1, hold: .7 }); })],
  ticket: [.34, -19, 'Ticket punched', s => s.knock(0, 900, .6, { t60: .04 }).knock(.085, 520, 1, { t60: .07 }).hiss(.085, .03, .5, 2400, .9)],
  ballot: [.66, -21, 'Vote dropped in the box', s => { paper(s, 0, .22, .6, 2100, 3000); s.knock(.37, 265, .8, { t60: .1, dull: .4 }).hiss(.37, .07, .6, 900, .7); }],
  curtain: [2.1, -23, 'Theatre curtain', s => { s.hiss(0, 1.55, .9, 420, .6, { to: 1100, att: .5, pow: 1.1 }).hiss(.1, 1.4, .25, 2300, .7, { att: .6 }); for (let i = 0; i < 13; i++) s.ping(.1 + i * .1 + s.r() * .03, s.rnd(1050, 1500), .07, .05); s.ping(1.62, 96, .8, .16).hiss(1.62, .2, .6, 420, .7, { mode: 'lp' }); }],
  clock: [3.4, -19, 'Town hall clock', s => s.bell(0, 392, 1, 3.3, [[.5, .5, 1], [1, 1, .8], [1.19, .6, .6], [1.5, .35, .5], [2, .7, .5], [2.52, .2, .25], [3.01, .15, .2]])],
  ticktock: [1.1, -25, 'Clock ticking', s => { for (const [t, f] of [[0, 1250], [.5, 980]]) s.knock(t, f, 1, { t60: .035 }); }],
  whistle: [1.9, -19, 'Train whistle', s => { const env = u => Math.min(1, u * 9) * Math.min(1, (1 - u) * 4), bend = u => 1 - .035 * Math.exp(-u * 22) - .03 * Math.max(0, u - .8) * 5; for (const [f, a] of [[370, 1], [440, .9], [554, .8], [659, .55]]) { let p = 0; const n = 1.6 * s.sr; for (let i = 0; i < n; i++) { const u = i / n; p += TAU * f * bend(u) / s.sr; s.d[i] += a * env(u) * (Math.sin(p) + .32 * Math.sin(2 * p) + .12 * Math.sin(3 * p)) * .25; } } s.hiss(0, 1.6, .22, 1300, .7, { att: .1, pow: .8, hold: .7 }); }],
  train: [3.3, -19, 'Train leaving', s => { let t = 0, g = .44; while (t < 2.9) { const i = Math.round(t * 10); s.hiss(t, g * .8, .85, 520, .7, { to: 340, att: .018, pow: 2.2 }).hiss(t, g * .5, .28, 1700, .7, { att: .02 }).ping(t, 92, .35, .1); t += g; g = Math.max(.17, g * .87); } }],
  kettle: [2.3, -22, 'Kettle', s => { s.hiss(0, 2.1, .5, 1300, .7, { to: 2600, att: 1.0, pow: 1.4 }); let p = 0; const n = 2.1 * s.sr; for (let i = 0; i < n; i++) { const u = i / n, e = clamp((u - .28) * 2.6, 0, 1) * Math.min(1, (1 - u) * 7); p += TAU * (1150 + 560 * Math.min(1, u * 1.5) + 10 * Math.sin(u * 90)) / s.sr; s.d[i] += .36 * e * (Math.sin(p) + .2 * Math.sin(2.01 * p)); } }],
  pour: [1.5, -23, 'Tea poured', s => { s.hiss(0, 1.3, .35, 1100, .7, { to: 1900, att: .12, pow: .9 }); for (let i = 0; i < 62; i++) { const t = s.r() * 1.2, f = 420 + 520 * t / 1.2 + s.r() * 320; s.ping(t, f, s.rnd(.15, .5), .05, { to: f * 1.25, gl: .04, att: .004 }); } }],
  cup: [.5, -21, 'Cup on a saucer', s => { clink(s, 0, 1480, 1, .22); clink(s, .05, 1620, .4, .16); s.ping(0, 420, .3, .05); }],
  glasses: [1.1, -21, 'Two glasses', s => { clink(s, 0, 1397, .8, .9); clink(s, .012, 1760, .7, .8); }],
  match: [.95, -22, 'Match struck', s => s.hiss(0, .16, .7, 2100, .9, { to: 3300, att: .03, pow: 1 }).hiss(.14, .7, .8, 950, .6, { to: 480, att: .05, pow: 2 }).hiss(.14, .3, .4, 3000, .7)],
  bicycle: [1.0, -21, 'Bicycle bell', s => { for (let i = 0; i < 11; i++) s.bell(i * .035, 1850, .3 + .05 * Math.min(i, 6), .5, [[1, 1, 1], [1.5, .4, .6], [2.66, .25, .3]]); }],
  camera: [.34, -20, 'Camera', s => s.knock(0, 1150, .8, { t60: .03 }).hiss(.03, .09, .3, 2600, .9).knock(.13, 820, 1, { t60: .04 })],
  gift: [1.6, -22, 'Present unwrapped', s => { paper(s, 0, .3, .8, 1800, 3600); paper(s, .34, .22, .7, 2500, 3900); tune('box', [[77, .62, .35], [81, .72, .35], [84, .82, .4]])(s); }],
  rain: [3.2, -26, 'A shower', s => { s.hiss(0, 3.1, .5, 1900, .5, { att: .8, pow: 1.2, hold: .4 }); for (let i = 0; i < 190; i++) { const t = s.r() * 2.9, f = s.rnd(900, 2800); s.ping(t, f, s.rnd(.1, .4) * Math.sin(Math.PI * t / 3), .022, { to: f * 1.3, gl: .02 }); } }],
  wind: [3.4, -25, 'A gust', s => { s.hiss(0, 1.9, .8, 330, 1.7, { to: 720, att: 1.1, pow: 1 }).hiss(.9, 2.4, .8, 700, 1.9, { to: 300, att: .9, pow: 1.2 }); }],
  tap: [.09, -23, 'Small tap', s => s.ping(0, 540, 1, .05).ping(0, 1090, .25, .03)],
  open: [.34, -25, 'Something opens', s => s.hiss(0, .3, .5, 700, .9, { to: 1700, att: .12 }).ping(.1, 440, .35, .16, { to: 587, gl: .1, att: .02 })],
  close: [.34, -25, 'Something closes', s => s.hiss(0, .28, .5, 1600, .9, { to: 600, att: .06 }).ping(.08, 523, .35, .16, { to: 392, gl: .1, att: .02 })],
  purr: [2.6, -24, 'Purring', s => { const sr = s.sr; let g = null, p = 0; for (let b = 0; b < 2; b++) { const t0 = b * 1.22, rate = b ? 24 : 27; let t = t0; while (t < t0 + 1.12) { const u = (t - t0) / 1.12, a = Math.sin(Math.PI * u) ** .6 * (b ? 1 : .75); s.hiss(t, .03, a, b ? 300 : 380, 1.1, { att: .004, pow: 2 }).ping(t, b ? 128 : 142, a * .5, .035).ping(t, 265, a * .35, .025); t += (1 / rate) * s.rnd(.95, 1.05); } } }],
  crosscat: [1.15, -19, 'Annoyed cat', s => { s.voice(0, .7, u => 430 + 130 * Math.sin(Math.PI * Math.min(1, u * 1.7)) - 210 * u, u => Math.min(1, u * 12) * (1 - u) ** .5, u => mixV(mixV(V.ee, V.ah)(Math.min(1, u * 2.4)), V.oo)(Math.max(0, u * 1.6 - .6)), .1, .5); s.hiss(.72, .38, .55, 2700, .8, { to: 2100, att: .05, pow: 1.3 }); }],
  happycat: [.72, -21, 'Satisfied cat', s => s.voice(0, .55, u => 330 + 330 * u ** 1.4, u => Math.sin(Math.PI * u) ** .7 * (u < .55 ? .62 + .38 * Math.sin(u * .55 * TAU * 27) : 1), mixV(V.oo, V.eh), .08)],
  meow: [.95, -20, 'Cat with a question', s => s.voice(0, .8, u => 470 + 190 * Math.sin(Math.PI * u ** .8) + 60 * u, u => Math.min(1, u * 9) * (1 - u) ** .6, u => u < .5 ? mixV(V.ee, V.ah)(u * 2) : mixV(V.ah, V.oh)(u * 2 - 1), .07)]
};
export const EFFECTS = Object.fromEntries(Object.entries(FX).map(([k, v]) => [k, { title: v[2], seconds: v[0], sized: !!v[4] }]));
export const sizeStep = z => Math.round(clamp(z, 0, 1) * 4) / 4;
export function drawEffect(name, size = .5) { const [sec, db, , f, , sr = RATE] = FX[name], z = sizeStep(size), s = new Tape(sec, hash(name + (name === 'chirp' ? z : '')), sr); f(s, z); return { rate: sr, data: s.done(db + (FX[name][4] ? (z - .5) * 5 : 0), .62, Math.min(.06, sec * .15)) }; }

// ---- ambience: a bed that loops with its tail laid over its head, and now and then a small event on top. Beds yield so that drawing them never holds up the page.
function* loop(sec, seed, sr, draw) { const x = 1.2, s = new Tape(sec + x, seed, sr); yield* draw(s, sec + x); const n = sec * sr | 0, m = x * sr | 0, o = s.d.slice(0, n); for (let i = 0; i < m; i++) { const u = i / m; o[i] = s.d[i] * Math.sqrt(u) + (s.d[n + i] || 0) * Math.sqrt(1 - u); } return o; }
const flat = { att: .001, pow: 0, hold: 0 };
export const BEDS = {
  rain: { title: 'Rain', sec: 11, db: -33, *draw(s, n) { s.hiss(0, n, .45, 1700, .45, flat); yield; s.hiss(0, n, .25, 480, .7, flat); yield; for (let i = 0; i < n * 60; i++) { const f = s.rnd(800, 2600); s.ping(s.r() * n, f, s.rnd(.05, .4), .02, { to: f * 1.3, gl: .02 }); if (i % 120 === 0) yield; } } },
  wind: { title: 'Wind', sec: 17, db: -35, *draw(s, n) { for (let t = -1; t < n; t += 2.1) { s.hiss(Math.max(0, t), 4.6, s.rnd(.4, 1), s.rnd(260, 480), 1.5, { to: s.rnd(300, 620), att: 2, pow: 1 }); yield; } s.hiss(0, n, .12, 300, .7, flat); } },
  crowd: { title: 'People about', sec: 13, sr: 16000, db: -33, *draw(s, n) { for (let i = 0; i < 9; i++) { talk(s, n, i, s.rnd(.35, 1)); yield; } } },
  cafe: { title: 'Cafe', sec: 12, sr: 16000, db: -34, *draw(s, n) { for (let i = 0; i < 5; i++) { talk(s, n, i, s.rnd(.35, .9)); yield; } }, now: [['cup', .1, 5], ['pour', .07, 19]] },
  birds: { title: 'Birds', sec: 9, db: -46, *draw(s, n) { s.hiss(0, n, .3, 900, .5, flat); yield; }, now: [['chirp', .16, 3.2]] },
  night: { title: 'Night', sec: 8, db: -40, *draw(s, n) { s.hiss(0, n, .1, 420, .6, flat); yield; for (let t = .1; t < n - .3; t += .62 + s.r() * .2) for (let j = 0; j < 4; j++) s.ping(t + j * .042, 2900, .11, .035, { att: .008 }); }, now: [['owl', .12, 24]] },
  train: { title: 'Inside the train', sec: 9.6, db: -33, *draw(s, n) { s.hiss(0, n, .9, 210, .7, flat); yield; s.hiss(0, n, .16, 900, .6, flat); yield; for (let t = .2; t < n - .4; t += 1.2) for (const [o, a] of [[0, 1], [.13, .8], [.5, .45], [.63, .35]]) s.ping(t + o, 140, a * .6, .1).hiss(t + o, .05, a * .5, 600, .8, { pow: 3 }); } },
  fire: { title: 'Fire', sec: 10, db: -38, *draw(s, n) { s.hiss(0, n, .5, 260, .7, flat); yield; for (let i = 0; i < n * 9; i++) s.hiss(s.r() * n, s.rnd(.003, .016), s.rnd(.2, 1.4) ** 2, s.rnd(900, 3200), 1.1); } },
  clock: { title: 'Clock in the room', sec: 8, db: -42, *draw(s, n) { for (let t = 0; t < n - .3; t += 1) { s.knock(t + .05, 1180, 1, { t60: .03 }); s.knock(t + .55, 940, .8, { t60: .03 }); } yield; } },
  water: { title: 'Water', sec: 11, db: -36, *draw(s, n) { s.hiss(0, n, .5, 620, .5, flat); yield; for (let i = 0; i < n * 22; i++) { const f = s.rnd(330, 1100); s.ping(s.r() * n, f, s.rnd(.05, .3), .05, { to: f * 1.35, gl: .05, att: .006 }); } } }
};
export function* drawBed(name) { const b = BEDS[name], sr = b.sr || RATE, d = yield* loop(b.sec, hash(name), sr, b.draw); let s = 0; const k = kweight(d, sr); for (let i = sr; i < k.length; i++) s += k[i] * k[i]; let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); const g = Math.min(10 ** (b.db / 20) / Math.sqrt(s / (k.length - sr)), .4 / m); for (let i = 0; i < d.length; i++) d[i] *= g; return { rate: sr, data: d }; }
FX.chirp = [.8, -34, 'A bird', s => { const f = s.rnd(2100, 2700), n = 2 + s.r() * 4 | 0; for (let i = 0; i < n; i++) s.ping(i * .13, f * s.rnd(.95, 1.1), .6, .09, { to: f * s.rnd(1.12, 1.35), gl: .06, att: .012 }); }];
FX.owl = [1.7, -38, 'An owl', s => { for (const [t, d] of [[0, .3], [.62, .16], [.86, .6]]) { let p = 0; const n = d * s.sr | 0, o = t * s.sr | 0; for (let i = 0; i < n; i++) { const u = i / n; p += TAU * (392 - 26 * u) / s.sr; s.d[o + i] += Math.sin(Math.PI * u) ** .8 * (Math.sin(p) + .1 * Math.sin(2 * p)); } } }];
