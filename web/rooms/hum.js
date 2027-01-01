// Sounds to work by, made here with WebAudio: rain, a train, a cafe, a fire. hum(kind, volume 0..1) -> { volume(v), stop() }. Call it from a click.
let box, noise;
function air() { // six seconds of soft noise, joined end to end without a click
  if (noise) return noise; const n = box.sampleRate * 6, m = box.sampleRate / 4 | 0, raw = new Float32Array(n + m); let y = 0; for (let i = 0; i < n + m; i++) { y += .12 * (Math.random() * 2 - 1 - y); raw[i] = y * 2.6; }
  noise = box.createBuffer(1, n, box.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) { const u = i / m; d[i] = i < m ? raw[i] * Math.sqrt(u) + raw[n + i] * Math.sqrt(1 - u) : raw[i]; } return noise;
}
export const HUMS = { rain: 'Rain', train: 'Train', cafe: 'Café', fire: 'Fire' };
export function hum(kind, vol) {
  try { box ||= new AudioContext(); box.resume(); } catch { return { volume() {}, stop() {} }; }
  const out = box.createGain(), live = [], timers = []; out.gain.value = 0; out.connect(box.destination); let stopped = false;
  const level = v => out.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) ** 1.6 * ({ rain: .28, train: .24, cafe: .5, fire: .3 }[kind] || .3), box.currentTime, .25);
  const filt = (type, f, q = .7) => { const n = box.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, gain = v => { const g = box.createGain(); g.gain.value = v; return g; };
  const bed = (chain, v, rate = 1) => { const s = box.createBufferSource(), g = gain(v); s.buffer = air(); s.loop = true; s.playbackRate.value = rate; let n = s; for (const f of chain) n = n.connect(f); n.connect(g).connect(out); s.start(0, Math.random() * 5); live.push(s); return g; };
  const sway = (param, hz, depth) => { const o = box.createOscillator(), g = gain(depth); o.frequency.value = hz; o.connect(g).connect(param); o.start(); live.push(o); };
  const puff = (f, q, v, len, when = 0) => { const s = box.createBufferSource(), g = gain(0), t = box.currentTime + when; s.buffer = air(); s.connect(filt('bandpass', f, q)).connect(g).connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.start(t, Math.random() * 5); s.stop(t + len + .05); };
  const ping = (f, v, len) => { const o = box.createOscillator(), g = gain(0), t = box.currentTime; o.frequency.value = f; o.connect(g).connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.start(t); o.stop(t + len + .05); };
  const now_and_then = (lo, hi, f) => { const id = timers.length, go = () => { timers[id] = setTimeout(() => { if (stopped) return; f(); go(); }, lo + Math.random() * (hi - lo)); }; timers.push(0); go(); };
  if (kind === 'rain') { bed([filt('highpass', 500), filt('lowpass', 6500)], .9, 1.6); const g = bed([filt('lowpass', 420)], .5); sway(g.gain, .07, .18); now_and_then(60, 260, () => puff(1800 + Math.random() * 2600, 5, .25 * Math.random(), .05)); }
  if (kind === 'train') { bed([filt('lowpass', 210)], 1.5); const g = bed([filt('bandpass', 520, .6)], .22); sway(g.gain, .11, .08); now_and_then(1750, 1850, () => { puff(150, 1.4, 1.5, .16); puff(180, 1.4, 1.2, .16, .17); puff(150, 1.4, 1, .16, .72); puff(180, 1.4, .8, .16, .89); }); }
  if (kind === 'cafe') { for (const [f, r] of [[280, .07], [430, .11], [640, .05]]) { const g = bed([filt('bandpass', f, 2.2)], .5); sway(g.gain, r, .22); sway(g.gain, 2.7 + r * 9, .12); } now_and_then(2500, 9000, () => ping(1900 + Math.random() * 1500, .035, .35)); now_and_then(9000, 24000, () => puff(3800, .8, .14, 1.6)); }
  if (kind === 'fire') { const g = bed([filt('lowpass', 300)], .9); sway(g.gain, .3, .2); bed([filt('bandpass', 900, .5)], .12); now_and_then(40, 420, () => puff(900 + Math.random() * 3200, 2.5, Math.random() ** 3 * 1.6, .03 + Math.random() * .05)); }
  level(vol); return { volume: level, stop() { if (stopped) return; stopped = true; timers.forEach(clearTimeout); out.gain.setTargetAtTime(0, box.currentTime, .15); setTimeout(() => { live.forEach(s => { try { s.stop(); } catch {} }); out.disconnect(); }, 900); } };
}
