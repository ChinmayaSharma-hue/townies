// The score. One town theme ("up three steps, and a sigh": 3 5 8 7 | 5) in eleven sets of clothes, plus tunes that belong to one place only.
// Tunes are written as scale degrees with lengths in beats, bars split by |. 8 is the octave above 1, 0 is the note below 1.
// Chords: degree of the major scale, kind, and optionally /bass. Two chords in a bar are split by a comma.
import { rng, hash } from './fx.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const MODE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] }, ACC = { '#': 1, b: -1, '': 0 };
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], sus: [0, 5, 7], '7sus': [0, 5, 7, 10], add9: [0, 2, 4, 7], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10] };
const mod = (a, n) => ((a % n) + n) % n;
const pitch = (n, acc, key, mode) => key + 12 * Math.floor((n - 1) / 7) + MODE[mode][mod(n - 1, 7)] + acc;
const stepFrom = (m, by, key, mode) => { let s = m; do s += by; while (!MODE[mode].includes(mod(s - key, 12))); return s; };

export function readTune(text, key, mode, beats) {
  const out = []; let at = 0;
  text.split('|').forEach((bar, i) => { let sum = 0; for (const w of bar.trim().split(/\s+/)) { const [d, l] = w.split(':'), len = +l, m = /^([#b]?)(-?\d+)$/.exec(d); if (m) out.push({ t: at + sum, d: len, m: pitch(+m[2], ACC[m[1]], key, mode) }); sum += len; } if (Math.abs(sum - beats) > 1e-6) throw new Error(`bar ${i + 1} of "${text.slice(0, 30)}" has ${sum} beats, not ${beats}`); at += beats; });
  return out;
}
export function readChords(text, key, beats) {
  return text.split('|').map(bar => { const cs = bar.trim().split(','); return cs.map((c, i) => { const m = /^([#b]?)([1-7])(maj7|m7b5|dim7|7sus|sus|add9|m7|m6|m|7|6)?(?:\/([#b]?)([1-7]))?$/.exec(c.trim()); if (!m) throw new Error('chord ' + c); const root = key + MODE.major[m[2] - 1] + ACC[m[1]], iv = KIND[m[3] || '']; return { name: c.trim(), at: i * beats / cs.length, len: beats / cs.length, root, pcs: iv.map(x => mod(root + x, 12)), third: mod(root + iv[1], 12), bass: m[5] ? key + MODE.major[m[5] - 1] + ACC[m[4]] : root }; }); });
}

// ---- the theme, and the same theme walking, waltzing, half asleep
const TH = '3:1 5:1 8:1.5 7:.5|5:3 r:1|2:1 4:1 6:1.5 5:.5|3:3 r:1|4:1 6:1 8:1.5 9:.5|8:1 6:1 5:2|4:1 3:1 2:1 -2:1|1:3 r:1';
const WZ = '3:1 5:1 8:1|7:1 5:2|2:1 4:1 6:1|5:1 3:2|4:1 6:1 8:1|9:1 8:1 6:1|5:1 4:1 2:1|1:3';
const MID = ['6:1.5 5:.5 4:1 3:1|5:2 3:1 1:1|4:1.5 3:.5 2:1 1:1|3:3 r:1|6:1 7:1 8:1 6:1|5:2 3:1 5:1|6:1.5 5:.5 #4:1 6:1|5:3 r:1', '4|1/3|2m7|6m7|4|1/5|27|57sus,57'];
const WZCH = '1|3m7|2m7|6m7|4|2m7|57|1', THMIN = '1m|b3|2m7b5|1m/b3|4m|1m/5|2m7b5,57|1m';
const lead = (L, C, B, more) => ({ L, C, B, ...more });
const face = e => e.mood > .2 ? 'Up' : e.mood < -.2 ? 'Down' : 'Flat';
export const PIECES = {
  morning: { title: 'Morning in town', key: 65, bpm: 84, beats: 4, wet: .2, strains: {
    I: [null, '1add9|4maj7|1add9|4maj7'], A: [TH, '1|6m7|2m7|1/3|4|1/3|2m7,57|1'], B: MID, A2: [TH, '1|3m7|4maj7|6m7|2m7|1/5|2m7,57|1'],
    C: ['5:2 r:1 3:1|6:2 5:2|4:1 5:1 6:1 8:1|7:2 5:2|6:2 r:1 4:1|5:2 3:2|2:1 3:1 4:1 2:1|5:4', '1maj7|4maj7|2m7|5/7|4maj7|3m7|2m7|57sus,57'],
    D: [null, '6m7|3m7|4maj7|1/3|2m7|6m7|27|57sus,57'] },
    form: [lead('', 'pluck/drift', 'long', { s: 'I' }), lead('felt', 'pluck/broken', 'one', { s: 'A', F: 'reed' }), lead('felt', 'pluck/broken', 'two', { s: 'B', F: 'box' }), lead('reed', 'felt/broken', 'two', { s: 'A2', P: 'brush', F: 'pluck', V: .2 }),
      lead('pluck', 'felt/halves', 'two', { s: 'C', P: 'brush', F: 'reed' }), lead('felt', 'pluck/off', 'walk', { s: 'D', solo: 1, P: 'brush' }), lead('reed', 'felt/broken', 'two', { s: 'B', P: 'brush', D: 'pluck', V: .2 }), lead('felt', 'pluck/broken', 'two', { s: 'A', P: 'brush', D: 'reed', F: 'box', V: .35 }), lead('box', 'felt/drift', 'long', { s: 'C', V: .2 })] },
  market: { title: 'Market day', key: 62, bpm: 106, beats: 4, swing: .1, wet: .12, strains: {
    I: [null, '1|57sus|1|57'], A: ['3:.5 5:.5 8:1 r:.5 7:.5 8:.5 7:.5|5:1.5 6:.5 5:1 r:1|2:.5 4:.5 6:1 r:.5 5:.5 6:.5 5:.5|3:1.5 4:.5 3:1 r:1|4:.5 6:.5 8:1 r:.5 9:.5 8:.5 6:.5|5:1 3:1 5:1 r:1|4:.5 3:.5 2:.5 1:.5 2:1 -2:1|1:1 5:.5 3:.5 1:1 r:1', '1|1/3|2m7|1|4|1/5|2m7,57|1'],
    B: ['5:.5 5:.5 6:.5 5:.5 3:1 r:1|4:.5 4:.5 5:.5 4:.5 2:1 r:1|3:.5 3:.5 4:.5 3:.5 1:1 3:1|2:1 -2:1 2:1 r:1|5:.5 5:.5 6:.5 5:.5 8:1 r:1|7:.5 7:.5 8:.5 7:.5 9:1 r:1|8:.5 9:.5 8:.5 6:.5 5:.5 4:.5 3:.5 4:.5|5:2 r:2', '1|2m7|6m|57|1|5/7|4,1/3|57'],
    C: ['6:1 8:.5 6:.5 5:1 3:1|6:1 8:.5 6:.5 5:2|4:1 6:.5 4:.5 3:1 1:1|2:1 3:.5 2:.5 -2:2|6:1 8:.5 6:.5 5:1 3:1|6:.5 7:.5 8:.5 9:.5 10:1 8:1|9:1 8:.5 6:.5 7:1 5:1|8:2 r:2', '6m7|6m,3m|4,1/3|2m7,5|6m7|4,1/3|2m7,57|1'],
    D: [null, '1|67|27|57|1|67|2m7,57|1'] },
    form: [lead('', 'pluck/off', 'two', { s: 'I' }), lead('reed', 'pluck/off', 'two', { s: 'A', P: 'brush', F: 'mallet', D: 'felt' }), lead('felt', 'pluck/off', 'two', { s: 'B', P: 'brush', F: 'reed', D: 'mallet' }), lead('mallet', 'pluck/off', 'walk', { s: 'A', P: 'brush', F: 'felt', D: 'reed', V: .25 }), lead('reed', 'felt/off', 'walk', { s: 'C', P: 'brush', F: 'pluck', D: 'pluck' }), lead('felt', 'pluck/off', 'walk', { s: 'D', solo: 1.3, P: 'brush' }),
      lead('pluck', 'felt/off', 'two', { s: 'B', P: 'brush', F: 'reed', D: 'mallet', V: .3 }), lead('reed', 'pluck/off', 'walk', { s: 'D', solo: 1.2, P: 'brush', F: '' }), lead('felt', 'pluck/off', 'two', { s: 'C', P: 'brush', F: 'mallet', D: 'reed', V: .3 })],
    tempo: e => .94 + .15 * e.busy, allow: (p, e) => ({ P: .2, F: .3, D: .5, K: .68 }[p] ?? 0) <= e.busy },
  townhall: { title: 'The town hall', key: 58, bpm: 76, beats: 4, wet: .34, strains: {
    A: [TH, '1,6m7|3m7,5|2m7|1,6m|4,2m7|1/5,1|4,57|1'], B: ['5:1.5 6:.5 5:1 4:1|3:2 1:2|4:1.5 5:.5 4:1 3:1|2:3 r:1|6:1.5 7:.5 6:1 5:1|#4:2 2:2|5:1.5 4:.5 3:1 2:1|1:3 r:1', '1,57|1,6m|4,1/3|5|2m7,5|27|1/5,57|1'],
    C: ['1:1 r:.5 1:.5 3:1 5:1|4:1 r:.5 3:.5 2:2|2:1 r:.5 2:.5 4:1 6:1|5:1 r:.5 4:.5 3:2|6:1 r:.5 6:.5 5:1 4:1|3:1 r:.5 3:.5 2:1 1:1|2:1 3:1 2:1 0:1|1:3 r:1', '1|57|2m7|57,1|4|1/5|2m7,57|1'], D: [MID[0], '4|1/3|2m7|6m7|4|1/5|27|5'] },
    form: [lead('reed', 'organ/hold', 'one', { s: 'A' }), lead('pluck', 'organ/hold', 'two', { s: 'C', F: 'reed', st: .7 }), lead('felt', 'organ/hold', 'two', { s: 'B', F: 'pluck' }), lead('reed', 'pluck/halves', 'two', { s: 'C', st: .6, V: .2, P: 'brush' }), lead('felt', 'organ/hold', 'one', { s: 'D', D: 'reed' }), lead('pluck', 'organ/hold', 'two', { s: 'A', D: 'reed', V: .3 }), lead('reed', 'felt/halves', 'walk', { s: 'B', P: 'brush', V: .25 })] },
  exchange: { title: 'The exchange', key: 64, bpm: 94, beats: 4, wet: .14, quick: face, strains: {
    TUp: ['3:1 5:1 8:1.5 7:.5|5:3 r:1|2:1 4:1 6:1.5 5:.5|3:3 r:1', '1|6m7|2m7|1/3'], UUp: ['4:1 6:1 8:1.5 9:.5|8:1 6:1 5:2|4:1 3:1 2:1 -2:1|1:3 r:1', '4|1/3|2m7,57|1'], RUp: [null, '1|4/1|1|57sus'], WUp: ['5:.5 6:.5 8:1 r:2|5:.5 6:.5 9:1 r:2|10:1 9:.5 8:.5 6:2|5:3 r:1', '1|2m7|4|57'],
    TDown: [TH.split('|').slice(0, 4).join('|'), '1m|1m/b7|2m7b5/b6|1m/5', 'minor'], UDown: [TH.split('|').slice(4).join('|'), '4m|1m/b3|2m7b5,57|1m', 'minor'], RDown: [null, '1m|1m/b7|b6maj7|57', 'minor'], WDown: ['8:.5 7:.5 6:1 r:2|7:.5 6:.5 5:1 r:2|6:.5 5:.5 4:1 3:1 2:1|#0:3 r:1', 'b6|1m/5|4m|57', 'minor'],
    TFlat: [TH.split('|').slice(0, 4).join('|'), '1m7|b3|2m7|1m7', 'dorian'], UFlat: [TH.split('|').slice(4).join('|'), '4|1m/5|2m7,5m7|1m7', 'dorian'], RFlat: [null, '1m7|4/1|1m7|4/1', 'dorian'], WFlat: ['5:.5 6:.5 8:1 r:2|7:.5 6:.5 5:1 r:2|4:.5 5:.5 7:1 6:1 5:1|4:3 r:1', '1m7|b3|b7|4', 'dorian'] },
    form: [['R', 'pluck/pulse', ''], ['T', 'pluck/pulse', 'felt'], ['U', 'pluck/pulse', 'felt'], ['R', 'felt/pulse', 'mallet', .7], ['W', 'pluck/pulse', 'reed'], ['W', 'pluck/pulse', 'felt', 0, .3], ['R', 'pluck/pulse', 'felt', .6], ['T', 'felt/off', 'reed'], ['U', 'felt/off', 'pluck', 0, .3], ['R', 'pluck/broken', 'mallet', .8], ['W', 'felt/pulse', 'mallet', 0, .2], ['R', 'pluck/pulse', '']].map(([s, C, L, solo, V = .1]) => ({ s: e => s + face(e), L, C, B: 'pulse', P: 'ticker', F: L === 'reed' ? 'felt' : 'mallet', solo, V, D: 'string' })),
    tempo: e => .96 + .2 * Math.abs(e.mood), allow: (p, e) => ({ P: 0, F: .15, K: .55, D: .7 }[p] ?? 0) <= Math.abs(e.mood) },
  court: { title: 'The court of Judge Chappy', key: 62, mode: 'minor', bpm: 92, beats: 4, wet: .26, strains: {
    A: ['3:.5 r:.5 5:.5 r:.5 8:1.5 7:.5|5:2 r:2|2:.5 r:.5 4:.5 r:.5 6:1.5 5:.5|3:2 r:2|4:.5 r:.5 6:.5 r:.5 8:1.5 9:.5|8:1 6:1 5:2|4:.5 r:.5 3:.5 r:.5 2:1 -2:1|1:2 r:2', THMIN],
    B: ['7:.5 8:.5 7:.5 5:.5 7:1 r:1|6:.5 7:.5 6:.5 4:.5 6:1 r:1|5:.5 6:.5 5:.5 3:.5 5:.5 6:.5 7:.5 5:.5|4:1 2:1 4:1 r:1|7:.5 8:.5 7:.5 5:.5 10:1 r:1|9:.5 10:.5 9:.5 7:.5 8:1 r:1|6:1 5:1 4:1 2:1|5:2 r:2', 'b3|b77|b3|b7|b3|b7,1m|4m6|57'],
    C: ['1:2 5:2|4:1 3:1 2:2|3:2 8:2|7:1 6:1 5:2|6:2 4:2|5:2 3:2|4:1 3:1 2:1 #0:1|1:3 r:1', '1m|4m,57|1m/b3,1m|b7,b3|4m|1m/5|2m7b5,57|1m'], D: [null, '1m|4m|b7|b3|b6|2m7b5|57|1m'] },
    form: [lead('quill', 'pluck/tiptoe', 'two', { s: 'A', F: 'reed' }), lead('reed', 'quill/off', 'two', { s: 'B', F: 'pluck', st: .7, P: 'wood' }), lead('quill', 'organ/hold', 'one', { s: 'C' }), lead('pluck', 'quill/off', 'walk', { s: 'A', F: 'reed', P: 'wood', V: .25 }), lead('quill', 'pluck/off', 'walk', { s: 'D', solo: 1.1, P: 'wood' }), lead('reed', 'organ/hold', 'two', { s: 'C', D: 'pluck', V: .2 }), lead('pluck', 'quill/off', 'two', { s: 'B', F: 'reed', P: 'wood', V: .3 }), lead('reed', 'pluck/tiptoe', 'walk', { s: 'A', D: 'quill', st: .8, V: .3 })] },
  theatre: { title: 'The theatre foyer', key: 63, bpm: 122, beats: 3, wet: .26, strains: {
    A: [WZ, WZCH], B: ['5:2 6:1|5:2 3:1|4:2 5:1|4:2 2:1|6:2 7:1|8:2 6:1|5:1 #4:1 5:1|2:3', '1|1/3|2m7|57|4|2m7|1/5|57'], B2: ['5:2 6:1|5:2 3:1|4:2 5:1|4:2 6:1|8:2 7:1|9:2 6:1|7:1 6:1 7:1|8:3', '1|1/3|2m7|4|6m|2m7|57|1'],
    C: ['8:3|10:2 9:1|8:2 6:1|5:3|6:3|8:2 6:1|5:1 3:1 2:1|3:3|8:3|10:2 9:1|8:2 6:1|5:2 3:1|4:1 6:1 8:1|7:2 9:1|8:3|r:3', '1|6m7|4|1/3|4|#4dim7|1/5|67|4|1|4|1/3|2m7|57|1|1'], D: [null, '1|1|67|67|2m7|2m7|57|57|1|1/3|4|#4dim7|1/5|67|27,57|1'], I: [null, '1|57sus|1|57'] },
    form: [lead('', 'pluck/waltz', 'one', { s: 'I' }), lead('reed', 'pluck/waltz', 'one', { s: 'A', F: 'box' }), lead('reed', 'pluck/waltz', 'one', { s: 'B', P: 'brush', F: 'felt' }), lead('felt', 'pluck/waltz', 'one', { s: 'B2', P: 'brush', F: 'reed' }), lead('box', 'felt/waltz', 'one', { s: 'A', V: .2, F: 'pluck', O: 12 }), lead('reed', 'felt/waltz', 'one', { s: 'C', D: 'pluck', P: 'brush' }), lead('felt', 'pluck/waltz', 'one', { s: 'D', solo: 1, P: 'brush' }), lead('pluck', 'felt/waltz', 'one', { s: 'A', V: .35, F: 'reed', P: 'brush' }), lead('felt', 'pluck/waltz', 'one', { s: 'C', D: 'reed', V: .2, P: 'brush' }), lead('reed', 'felt/broken', 'one', { s: 'B2', V: .2 })] },
  cafe: { title: 'The cafe', key: 67, bpm: 94, beats: 4, swing: .06, wet: .16, strains: {
    A: ['3:.5 5:1 8:1.5 7:1|5:2.5 r:1.5|2:.5 4:1 6:1.5 5:1|3:2.5 r:1.5|4:.5 6:1 8:1.5 9:1|8:.5 6:1 5:2.5|4:.5 3:1 2:1.5 -2:1|1:2.5 r:1.5', '1maj7|6m7|2m7|3m7|4maj7|6m7|2m7,57|1maj7'],
    B: ['r:.5 6:.5 5:.5 6:.5 8:1.5 6:.5|5:2.5 r:1.5|r:.5 5:.5 4:.5 5:.5 7:1.5 5:.5|3:2.5 r:1.5|r:.5 4:.5 3:.5 4:.5 6:1.5 4:.5|2:1.5 4:.5 7:2|5:3 r:1|r:4', '2m7|57|1maj7|6m7|2m7|57|1maj7|1maj7'],
    C: [null, '4maj7|4m6|3m7|67|2m7|57|1maj7|67'], D: [null, '1maj7|6m7|2m7|57|3m7|67|2m7|57'] },
    form: [lead('', 'felt/bossa', 'push', { s: 'D', P: 'shaker' }), lead('mallet', 'felt/bossa', 'push', { s: 'A', P: 'shaker', F: 'reed' }), lead('reed', 'pluck/bossa', 'push', { s: 'B', P: 'shaker', F: 'felt' }), lead('felt', 'pluck/bossa', 'push', { s: 'C', solo: 1.1, P: 'shaker' }), lead('reed', 'pluck/bossa', 'push', { s: 'A', P: 'shaker', F: 'mallet', V: .25 }), lead('pluck', 'felt/halves', 'walk', { s: 'D', solo: 1, P: 'brush' }), lead('mallet', 'felt/bossa', 'push', { s: 'B', P: 'shaker', F: 'pluck', V: .3 }), lead('reed', 'felt/bossa', 'push', { s: 'C', solo: .8, P: 'shaker' }), lead('felt', 'pluck/bossa', 'push', { s: 'A', P: 'shaker', D: 'reed', V: .3 })] },
  home: { title: 'Home at night', key: 60, bpm: 80, beats: 3, wet: .28, ease: .05, strains: {
    A: [WZ, '1add9|3m7|2m7|6m7|4maj7|2m7|57sus|1add9'], B: ['5:2 3:1|2:3|4:2 2:1|1:3|6:2 4:1|3:2 5:1|4:1 3:1 2:1|2:3', '1add9|5/7|2m7|6m7|4maj7|1/3|2m7|57sus'], B2: ['5:2 3:1|2:3|4:2 6:1|8:3|7:2 6:1|5:2 3:1|2:1 3:1 0:1|1:3', '1|5/7|2m7|6m7|3m7|6m7|57|1'], C: ['r:1 8:1 7:1|6:3|r:1 6:1 5:1|4:3|r:1 5:1 4:1|3:2 5:1|2:3|r:3', '4maj7|4maj7|2m7|2m7|3m7|6m7|57sus|57'], I: [null, '1add9|4/1|1add9|4/1'] },
    form: [lead('', 'felt/drift', 'long', { s: 'I' }), lead('box', 'felt/drift', 'one', { s: 'A', O: 12 }), lead('felt', 'pluck/drift', 'one', { s: 'B' }), lead('felt', 'pluck/drift', 'one', { s: 'B2', F: 'box' }), lead('reed', 'felt/broken', 'one', { s: 'C', F: 'box' }), lead('pluck', 'felt/drift', 'one', { s: 'A', V: .15, F: 'reed' }), lead('box', 'felt/drift', 'long', { s: 'C', O: 12 }), lead('felt', 'pluck/broken', 'one', { s: 'B', V: .25, F: 'reed' }), lead('reed', 'felt/drift', 'one', { s: 'B2', D: 'pluck' })] },
  train: { title: 'The night train', key: 64, bpm: 88, beats: 4, wet: .3, strains: {
    I: [null, '1add9|1add9|4/1|4/1'], A: ['3:2 5:2|8:3 7:1|5:4|r:4|2:2 4:2|6:3 5:1|3:4|r:4|4:2 6:2|8:3 9:1|8:2 6:2|5:4|4:2 3:2|2:2 -2:2|1:4|r:4', '1add9|1maj7|6m7|6m7|2m7|57sus|1/3|6m7|4maj7|4maj7|2m7|1/5|4|57sus|1add9|4/1'],
    B: ['6:3 5:1|3:4|6:3 8:1|7:4|8:3 7:1|5:4|4:2 3:2|2:3 r:1', '6m7|3m7|4maj7|5|6m7|3m7|2m7|57sus'], C: [null, '6m7|6m7|4maj7|4maj7|1add9|1add9|5|57sus'], D: [null, '1m7|4|1m7|4|b7|4/1|1add9|1add9'] },
    form: [lead('', 'pluck/broken', 'rail', { s: 'I', P: 'train' }), lead('reed', 'pluck/broken', 'rail', { s: 'A', P: 'train', F: 'felt' }), lead('felt', 'pluck/broken', 'rail', { s: 'B', P: 'train', F: 'reed', D: '' }), lead('felt', 'string/hold', 'rail', { s: 'C', solo: .6, P: 'train' }), lead('pluck', 'felt/broken', 'rail', { s: 'A', P: 'train', D: 'string', F: 'box', V: .15 }), lead('reed', 'pluck/broken', 'rail', { s: 'B', P: 'train', F: 'box', V: .2 }), lead('box', 'pluck/broken', 'rail', { s: 'C', solo: .5, P: 'train' })] },
  results: { title: 'Results evening', key: 65, bpm: 90, beats: 4, wet: .22, strains: {
    A: [TH, '1|6m7|2m7|1/3|4|1/3|2m7,57|1'], Agentle: [TH, '6m7|4maj7|2m7|3m7|4|1/3|2m7,57sus|1'], B: ['1:1 3:1 5:1 6:1|5:3 3:1|4:1 3:1 2:1 4:1|3:3 r:1|6:1 8:1 9:1 8:1|6:2 5:2|4:1 5:1 6:1 7:1|8:3 r:1', '1|3m7|2m7|6m7|4|4,1/3|2m7,57|1'], Bgentle: ['5:2 4:1 3:1|2:3 r:1|4:2 3:1 1:1|2:3 r:1|6:2 5:1 4:1|3:2 5:1 3:1|2:1 3:1 4:1 2:1|1:3 r:1', '6m7|2m7|4maj7|57sus|2m7|3m7|2m7,57|1'], M: MID, I: [null, '4maj7|57sus|3m7|6m7'] },
    form: [lead('', 'felt/broken', 'long', { s: 'I' }), lead('felt', 'pluck/broken', 'one', { s: e => e.mood < 0 ? 'Agentle' : 'A', F: 'reed' }), lead('reed', 'felt/broken', 'two', { s: e => e.mood < 0 ? 'Bgentle' : 'B', P: 'brush', F: 'pluck' }), lead('felt', 'pluck/halves', 'two', { s: 'M', P: 'brush', D: 'reed' }), lead('reed', 'pluck/broken', 'two', { s: e => e.mood < 0 ? 'Agentle' : 'A', P: 'brush', D: 'felt', V: .25 }), lead('pluck', 'felt/halves', 'walk', { s: e => e.mood < 0 ? 'Bgentle' : 'B', P: 'brush', F: 'reed', V: .25 }), lead('felt', 'pluck/off', 'walk', { s: 'M', solo: .9, P: 'brush' })],
    tempo: e => 1 + .08 * e.mood, allow: (p, e) => !(p === 'P' && e.mood < -.5) },
  letters: { title: 'A letter', key: 61, bpm: 60, beats: 4, wet: .3, ease: .07, strains: {
    A: ['3:1 5:1 8:2|7:1 5:3|r:4|2:1 4:1 6:2|5:1 3:3|r:4|4:1 6:1 8:2|9:1 8:1 6:2|5:3 3:1|2:2 -2:2|1:4|r:4', '1add9|3m7|6m7|2m7|6m7|4maj7|4maj7|2m7|1/5|57sus,57|1add9|4/1'], B: ['5:2 4:1 3:1|2:3 r:1|3:2 2:1 1:1|-1:3 r:1|4:2 3:1 2:1|3:2 5:2|2:2 0:2|1:4', '1|5/7|6m7|4maj7|2m7|1/3|57|1'], C: ['r:2 8:1 7:1|8:1 5:3|r:2 6:1 5:1|6:1 3:3|r:2 4:1 3:1|4:1 6:3|5:2 2:2|r:4', '4maj7|1/3|4maj7|6m7|2m7|4|57sus|57'] },
    form: [lead('felt', 'felt/drift', 'long', { s: 'A' }), lead('felt', 'pluck/drift', 'one', { s: 'B' }), lead('reed', 'felt/drift', 'long', { s: 'C' }), lead('pluck', 'felt/drift', 'one', { s: 'A', V: .15 }), lead('felt', 'pluck/drift', 'long', { s: 'C', F: 'reed', V: .1 }), lead('reed', 'felt/drift', 'one', { s: 'B' })] }
};
// other names a place might reasonably ask for
export const ALSO = { town: 'morning', map: 'morning', street: 'morning', day: 'morning', shop: 'market', hall: 'townhall', council: 'townhall', library: 'letters', post: 'letters', postoffice: 'letters', letter: 'letters', shares: 'exchange', judge: 'court', foyer: 'theatre', play: 'theatre', house: 'home', night: 'home', station: 'train', nighttrain: 'train', result: 'results', evening: 'results' };
for (const p of Object.values(PIECES)) { const mode = p.mode || 'major'; p.mode = mode; for (const k in p.strains) { const [t, c, m = mode] = p.strains[k], chords = readChords(c, p.key, p.beats); p.strains[k] = { name: k, mode: m, chords, tune: t && readTune(t, p.key, m, p.beats), n: chords.length }; if (t && t.split('|').length !== chords.length) throw new Error('bars do not match in ' + p.title + ' ' + k); } }

// ---- arranging
const near = (pc, at) => at + mod(pc - at + 6, 12) - 6;
// choose the voicing that moves least from the last one, keeps clear of the bass and stays under the tune
function voice(c, prev, lo, hi, n, tune) {
  let pcs = [...new Set(c.pcs)]; if (pcs.length > n) pcs = pcs.filter(p => p !== mod(c.root, 12)); if (pcs.length > n) pcs = pcs.filter(p => p !== mod(c.root + 7, 12));
  let best = null, cost = 1e9;
  const go = (i, got) => { if (i === pcs.length) { const v = [...got].sort((a, b) => a - b); let k = Math.abs((v[0] + v[v.length - 1]) / 2 - (lo + hi) / 2) * .5; for (let j = 1; j < v.length; j++) { const g = v[j] - v[j - 1]; k += g === 1 ? 9 : g === 2 ? 2 : 0; if (v[j - 1] < 52 && g < 4) k += 4; if (g > 9) k += 2; } if (prev) v.forEach((x, j) => { k += Math.abs(x - (prev[j] ?? x)) * .8; }); for (const m of tune) for (const x of v) { const g = Math.abs(m - x); k += g === 1 ? 14 : g === 2 ? 3 : g === 0 ? 2 : g === 13 ? 5 : 0; } if (k < cost) { cost = k; best = v; } return; }
    for (let x = lo + mod(pcs[i] - lo, 12); x <= hi; x += 12) go(i + 1, [...got, x]); };
  go(0, []); return best || pcs.map(p => near(p, (lo + hi) / 2)).sort((a, b) => a - b);
}
const CELLS = { 4: [[[.5, .5], [1, .5], [1.5, 1], [2.5, .5], [3, 1.5], [5.5, .5], [6, 1.5]], [[0, 1], [1, .5], [1.5, .5], [2, 1.5], [4.5, .5], [5, 1], [6, 1.5]], [[1, .5], [1.5, .5], [2, .5], [2.5, .5], [3, 2], [6, .5], [6.5, 1]], [[0, 1.5], [1.5, .5], [2, 1], [3, 1], [4, 2.5]], [[0, .5], [.5, 1], [1.5, .5], [2, 2], [5, .5], [5.5, .5], [6, 1], [7, .5]], [[1, 1], [2, 1], [3, 2.5], [6, 1], [7, 1]]], 3: [[[0, 2], [2, 1], [3, 2.5]], [[1, .5], [1.5, .5], [2, 1], [3, 1.5], [4.5, .5], [5, 1]], [[0, 1], [1, 1], [2, 1], [3, 2.5]], [[0, 1.5], [1.5, .5], [2, 1], [3, 1], [4, 2]]] };
function improvise(R, st, p, busy) { // a small solo: one rhythm, answered, then another; chord notes where it matters, steps in between
  const out = [], b = p.beats, lo = p.key - 3, hi = p.key + 14; let at = p.key + 4 + (R() * 5 | 0), dir = 1, cell = null, prev = null;
  for (let i = 0; i < st.n; i += 2) {
    if (!cell || R() < .5) { do cell = CELLS[b][R() * CELLS[b].length | 0]; while (cell === prev); prev = cell; }
    for (const [t, d] of cell) { if (R() > .62 + .34 * busy || i * b + t >= st.n * b - 1) continue; const bar = i + (t / b | 0), c = (st.chords[bar] || []).filter(x => x.at <= t % b + .01).pop(); if (!c) continue;
      if (at > hi - 4) dir = -1; else if (at < lo + 5) dir = 1; else if (R() < .3) dir = -dir; const strong = t % 1 === 0 || d >= 1; let m = at;
      if (strong) { let k = 1e9; for (let x = lo; x <= hi; x++) if (c.pcs.includes(mod(x, 12)) && x !== at) { const q = Math.abs(x - (at + dir * 3)) + (x === at ? 4 : 0) + R(); if (q < k) { k = q; m = x; } } } else m = stepFrom(at, dir, p.key, st.mode);
      out.push({ t: i * b + t, d, m, soft: !strong }); at = m; } }
  return out;
}
function decorate(R, notes, much, p, mode, chordAt) { // the second time round, people embroider
  const out = []; notes.forEach((n, i) => { const nx = notes[i + 1], gap = nx ? nx.m - n.m : 0, joined = nx && Math.abs(n.t + n.d - nx.t) < .01;
    if (joined && n.d >= 1 && Math.abs(gap) > 2 && Math.abs(gap) < 6 && R() < much) { const m = stepFrom(nx.m, -Math.sign(gap), p.key, mode); out.push({ ...n, d: n.d - .5 }, { t: n.t + n.d - .5, d: .5, m, soft: 1 }); }
    else if (n.d >= 2 && R() < much) { const c = chordAt(n.t + n.d - 1), m = stepFrom(n.m, R() < .6 ? 1 : -1, p.key, mode); out.push({ ...n, d: n.d - 1 }, { t: n.t + n.d - 1, d: .5, m, soft: 1 }, { t: n.t + n.d - .5, d: .5, m: c && c.pcs.includes(mod(n.m, 12)) ? n.m : m, soft: 1 }); }
    else out.push({ ...n, grace: n.d >= 1 && R() < much * .4 ? stepFrom(n.m, -1, p.key, mode) : 0 }); });
  return out;
}

export function composer(name, salt = 1) {
  const p = PIECES[name]; let at = -1, i = 0, S = null, hand = null, kind = null, bars = 0, pat = null, lastFill = -9;
  function open(env) {
    at++; const pass = Math.floor(at / p.form.length), f = p.form[at % p.form.length], st = p.strains[typeof f.s === 'function' ? f.s(env) : f.s], R = rng(hash(name + ':' + salt + ':' + at)), b = p.beats;
    const chordAt = t => { const c = st.chords[Math.min(st.n - 1, t / b | 0)]; return c.filter(x => x.at <= t % b + .01).pop(); }; let tune = [];
    if (f.solo) tune = improvise(R, st, p, f.solo); else if (st.tune && f.L) tune = decorate(R, st.tune, Math.min(.5, (f.V || 0) + pass * .12), p, st.mode, chordAt);
    // on later rounds the instruments swap parts
    let L = f.L, C = f.C, F = f.F; if (pass % 2 && L && f.F && L !== 'box') { L = f.F; F = f.L; } if (L === 'box' && !f.O) tune = tune.map(n => ({ ...n, m: n.m + 12 }));
    S = { ...f, short: f.st, L, C: C.split('/'), F, st, R, tune: f.O && L === 'box' ? tune.map(n => ({ ...n, m: n.m + f.O })) : tune, pass, chordAt }; i = 0; kind = p.quick ? p.quick(env) : null; pat = null;
  }
  return { piece: p, next(given = {}) {
    const env = { mood: 0, busy: .5, late: false, ...given };
    if (!S || i >= S.st.n || (p.quick && p.quick(env) !== kind)) open(env);
    const { st, R, tune } = S, b = p.beats, ev = [], chords = st.chords[i], nextC = (st.chords[i + 1] || st.chords[0])[0], allow = k => p.allow ? p.allow(k, env) : true, add = (i, t, d, m, v, k) => { const f = t % 1; ev.push({ i, t: p.swing && Math.abs(f - .5) < .01 ? t + p.swing : t, d, m, v: v * (.94 + .12 * R()), k }); };
    const here = tune.filter(n => n.t >= i * b - .001 && n.t < (i + 1) * b - .001), held = tune.find(n => n.t < i * b && n.t + n.d > i * b + .1), arc = .84 + .16 * Math.sin(Math.PI * (i % 8 + .5) / 8);
    // tune
    for (const n of here) { const t = n.t - i * b, d = Math.max(.2, n.d * (S.short && S.L !== 'box' ? S.short : S.L === 'reed' ? .94 : S.solo ? .95 : 1)), v = arc * (n.soft ? .76 : t === 0 ? 1 : .92);
      if (n.grace) ev.push({ i: S.L, t, d: .1, m: n.grace, v: v * .5, k: 'grace' });
      const late = n.grace ? t + .09 : t; ev.push({ i: S.L, t: p.swing && Math.abs(late % 1 - .5) < .01 ? late + p.swing : late, d, m: n.m, v: v * (.95 + .1 * R()), k: 'tune' });
      if (S.D && allow('D') && n.d >= .5 && !n.soft) { const c = S.chordAt(n.t); let m = 0; for (let x = n.m - 3; x >= n.m - 9; x--) if (c.pcs.includes(mod(x, 12))) { m = x; break; } if (m) add(S.D, t, n.d * .92, m, .5 * arc, 'double'); } }
    const low = Math.min(...here.map(n => n.m), held ? held.m : 99, 99);
    // accompaniment
    const [ci, cp] = S.C, top = S.L === 'box' || low > 90 ? 68 : clamp(low - 3, 60, 68), base = ci === 'pluck' ? 53 : 51; let lastV = null;
    chords.forEach((c, q) => {
      const tn = [...here.filter(n => !n.soft && n.t - i * b < c.at + c.len && n.t - i * b + n.d > c.at).map(n => n.m), ...(held ? [held.m] : [])], n = cp === 'hold' || cp === 'drift' ? 3 : 3, v = hand = voice(c, hand, base, Math.max(top, base + 11), n, tn), e = c.at + c.len, put = (t, d, k, vel) => { if (t < e - .01) add(ci, t, Math.min(d, e - t + (ci === 'felt' || ci === 'pluck' ? .5 : 0)), v[k % v.length] + (k >= v.length ? 12 : 0), vel * arc, 'chord'); };
      if (!pat || (i % 2 === 0 && q === 0)) pat = { k: R() * 4 | 0, skip: R() };
      if (cp === 'hold') v.forEach((_, k) => put(c.at, c.len * .98, k, .8));
      else if (cp === 'halves') for (let t = c.at; t < e; t += 2) v.forEach((_, k) => put(t + k * .02, 1.9, k, t % 4 ? .62 : .74));
      else if (cp === 'broken') { const P = [[0, 1, 2, 1, 0, 1, 2, 1], [0, 2, 1, 2, 0, 2, 1, 2], [0, 1, 2, 0, 1, 2, 1, 0], [2, 1, 0, 1, 2, 1, 0, 1]][pat.k]; for (let t = c.at, k = 0; t < e - .01; t += .5, k++) { if (pat.skip < .4 && k === 3) continue; put(t, 1, P[k % 8], k % 2 ? .5 : .66); } }
      else if (cp === 'drift') { const P = [[0, 1, 2, -1], [0, 2, 1, -1], [0, -1, 1, 2], [0, 1, -1, 2]][pat.k]; for (let t = c.at, k = 0; t < e - .01; t += 1, k++) if (P[k % 4] >= 0) put(t, e - t, P[k % 4], k ? .52 : .64); }
      else if (cp === 'off') for (let t = Math.ceil(c.at); t < e; t++) { const on = name === 'market' ? t + .5 : t; if (name !== 'market' && t % 2 === 0) continue; v.forEach((_, k) => put(on, .4, k, t % 2 ? .62 : .54)); if (pat.skip < .25 && t === 3) put(3, .4, 2, .4); }
      else if (cp === 'tiptoe') for (let t = Math.ceil(c.at), k = 0; t < e; t += .5, k++) { if ((t * 2 + pat.k) % 4 === 3) continue; put(t, .3, [0, 2, 1, 2][k % 4], t % 1 ? .46 : .6); }
      else if (cp === 'waltz') for (const t of [1, 2]) v.forEach((_, k) => { if (k || t === 1 || pat.skip > .3) put(t, .7, k, t === 1 ? .6 : .52); });
      else if (cp === 'bossa') for (const t of pat.k % 2 === i % 2 ? [0, 1.5, 3] : [.5, 2, 3.5]) { if (t >= c.at && t < e) v.forEach((_, k) => put(t, t % 1 ? .9 : .6, k, .58)); }
      else if (cp === 'pulse') { const heat = Math.abs(env.mood), P = [[0, 1, 2, 1], [0, 2, 1, 2], [1, 0, 2, 0], [0, 0, 1, 2]][pat.k]; for (let t = c.at, k = 0; t < e - .01; t += .5, k++) { const ac = [0, 3, 6].includes(t * 2 % 8); if (!ac && heat < .25 && k % 2) continue; put(t, .45, P[k % 4], ac ? .7 : .46); if (heat > .6 && k % 2 && t + .25 < e) put(t + .25, .2, P[(k + 1) % 4], .34); } }
      lastV = v;
      // bass
      const B = S.B, bn = (pc, at = 45) => near(mod(pc, 12), at), r = bn(c.bass), five = c.bass === c.root ? bn(c.root + 7, r + 3) : bn(c.root, r), nx = q + 1 < chords.length ? chords[q + 1] : nextC, to = bn(nx.bass, r), bs = (t, d, m, v) => { if (t < e - .01) add('bass', t, Math.min(d, e - t), m, v * arc, 'bass'); };
      if (B === 'long') { if (q === 0) bs(c.at, c.len, r, .7); } else if (B === 'one') bs(c.at, c.len, r, .8);
      else if (B === 'two') { bs(c.at, 1.8, r, .86); if (c.len > 2) bs(c.at + 2, 1.6, five, .74); if (c.len > 2 && R() < .22 && nx.bass !== c.bass) bs(c.at + 3.5, .5, to + (to > r ? -2 : 2), .5); }
      else if (B === 'walk') { const mid = [near(c.third, r + 2), five, near(mod(c.root + 7, 12), r + 3)], ap = c.pcs.concat(MODE[st.mode].map(x => mod(x + p.key, 12))).includes(mod(to - 1, 12)) || R() < .5 ? to - 1 : to + 2; bs(c.at, .95, r, .84); if (c.len > 2) { bs(c.at + 1, .9, mid[R() * 2 | 0], .66); bs(c.at + 2, .95, mid[2] === r ? r : mid[2], .74); bs(c.at + 3, .8, ap, .66); } else if (c.len === 2) bs(c.at + 1, .8, ap, .64); }
      else if (B === 'push') { bs(c.at, 1.4, r, .82); if (c.len > 2) { bs(c.at + 1.5, .5, five, .55); bs(c.at + 2, 1.4, five, .74); bs(c.at + 3.5, .5, R() < .6 ? to : r, .5); } else bs(c.at + 1.5, .5, five, .5); }
      else if (B === 'pulse') { const heat = Math.abs(env.mood); for (let t = c.at; t < e; t += heat > .5 ? .5 : heat > .2 ? 1 : 2) bs(t, heat > .5 ? .45 : .9, t % 4 === 3.5 ? five : r, t % 2 ? .6 : .76); }
      else if (B === 'rail') for (const [o, k, d] of [[0, 0, 1.4], [1.5, 1, .5], [2, 0, 1.4], [3.5, 1, .4]]) bs(c.at + o, d, k ? five : r, k ? .5 : .76);
    });
    // a second voice answers in the gaps
    if (S.F && allow('F') && !S.solo) { const last = here[here.length - 1], from = last ? (last.d >= 2.5 ? last.t - i * b + 1 : last.t - i * b + last.d) : b >= 4 ? 1 : 0, room = b - from, seat = last ? last.m : p.key + 7; if (room >= (b === 3 ? 1 : 1) && bars - lastFill > (b === 3 ? 2 : 1) && (last || held || R() < .75) && R() < .82) { lastFill = bars; const up = S.F === 'box' ? 12 : 0, c0 = S.chordAt(i * b + from), n = room >= 2 ? 2 + (R() * 2 | 0) : 1 + (R() * 2 | 0), dir = R() < .5 ? 1 : -1, pool = []; for (let x = seat - 12; x <= seat - 1; x++) if (c0.pcs.includes(mod(x, 12))) pool.push(x);
      if (pool.length) { let k = dir > 0 ? 0 : pool.length - 1, t = Math.ceil(from * 2) / 2; const len = room / n >= 1 ? 1 : .5; for (let j = 0; j < n && t < b - .2; j++) { const c = S.chordAt(i * b + t); let m = pool[clamp(k, 0, pool.length - 1)]; if (!c.pcs.includes(mod(m, 12))) m = [0, 1, -1, 2, -2, 3].map(x => m + x).find(x => c.pcs.includes(mod(x, 12))); add(S.F, t, j === n - 1 ? Math.min(1.5, b - t) : len, m + up, .56 * arc, 'answer'); k += dir; t += len; } } } }
    // brushes
    const hit = (t, k, v) => ev.push({ i: 'drum', t: p.swing && Math.abs(t % 1 - .5) < .01 ? t + p.swing : t, d: .2, m: k, v: v * (.9 + .2 * R()), k: 'drum' });
    if (S.P && allow('P')) { const last = i === st.n - 1;
      if (S.P === 'brush') { if (b === 3) { hit(0, 'swirl', .8); hit(1, 'tap', .5); hit(2, 'tap', R() < .7 ? .4 : .2); if (last) hit(2.5, 'tap', .3); } else { hit(0, 'swirl', .9); hit(2, 'swirl', .8); hit(1, 'tap', .6); hit(3, 'tap', .7); if (R() < .35) hit(R() < .5 ? 1.5 : 3.5, 'tick', .5); hit(0, 'kick', .5); if (last) { hit(3.5, 'tap', .4); } } }
      else if (S.P === 'shaker') { for (let t = 0; t < 4; t += .5) hit(t, 'shake', t % 1 ? .75 : .42); for (const t of i % 2 ? [1, 2] : [0, 1.5, 3]) hit(t, 'wood', .34); if (R() < .2) hit(3.5, 'tap', .35); }
      else if (S.P === 'train') { for (const t of [0, .25, 2, 2.25]) hit(t, 'rail', t % 1 ? .5 : .68); for (let t = .5; t < 4; t += .5) if (t % 2) hit(t, 'tick', t % 1 ? .5 : .3); if (i % 8 === 7) hit(3, 'swirl', .8); }
      else if (S.P === 'wood') { hit(1, 'wood', .5); hit(3, 'wood', .55); if (R() < .3) hit(3.5, 'wood', .34); if (i % 4 === 0) hit(0, 'kick', .5); }
      else if (S.P === 'ticker') { const heat = Math.abs(env.mood), n = 1 + heat * 7 | 0; let t = R() * 8 | 0; for (let j = 0; j < n; j++) hit((t + j) % 16 / 4, 'ticker', .4 + .4 * R()); if (heat > .3) { hit(0, 'kick', .8); hit(2, 'kick', .6); } if (heat > .5) { hit(1, 'tap', .5); hit(3, 'tap', .55); } } }
    if (p.allow && allow('K') && (name === 'market' || name === 'exchange')) { if (name === 'market') { for (let t = 0; t < 4; t += .5) hit(t, 'shake', t % 1 ? .6 : .34); if (i % 2) { hit(1, 'clap', .4); hit(3, 'clap', .45); } if (env.busy > .85 && i % 4 === 3) hit(3.5, 'clap', .35); } else for (let t = .5; t < 4; t += 1) hit(t, 'shake', .6); }
    const out = { piece: name, section: st.name, bar: i, of: st.n, n: bars, beats: b, chords: chords.map(c => c.name), bpm: p.bpm * (p.tempo ? p.tempo(env) : 1) * (env.late ? .96 : 1) * (p.ease ? 1 + p.ease * Math.sin(Math.PI * (i % 4 + .5) / 4) - (i === st.n - 1 ? p.ease * 2 : p.ease * .5) : i === st.n - 1 && name !== 'market' && name !== 'exchange' ? .985 : 1), key: p.key, mode: st.mode, ev: ev.sort((x, y) => x.t - y.t) };
    i++; bars++; return out;
  } };
}
