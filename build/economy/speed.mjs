// Milliseconds per step of a month in a big town. node build/economy/speed.mjs engine [households]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const E = await import(pathToFileURL(path.resolve(process.argv[2], 'index.js')).href), S = E.create(1, { households: +(process.argv[3] || 1000) }), ms = {}; let all = 0; const N = 24;
for (let t = 1; t <= 12 + N; t++) { let l = performance.now(); const t0 = l; E.month(S, {}, { onStep: n => { const x = performance.now(); if (t > 12) { const k = n.replace(/\d/, ''); ms[k] = (ms[k] || 0) + x - l; } l = performance.now(); } }); if (t > 12) { ms.record = (ms.record || 0) + performance.now() - l; all += performance.now() - t0; } }
console.log('households', S.hh.length, 'products', Object.keys(S.products).length, 'ms a month', (all / N).toFixed(1)); console.log(Object.entries(ms).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => k + ' ' + (v / N).toFixed(1)).join('  '));
