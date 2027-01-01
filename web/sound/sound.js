// The town's sound. createSound() gives one object for the whole site (ctx.sound). Every call is safe at any time, in any order, and never throws.
//   unlock()                      call from a click if you like; it also unlocks itself at the first click or key anywhere on the page
//   music(name, {mood, hour})     morning market townhall exchange court theatre cafe home train results letters. Calling it again with the same name only
//                                 updates mood and hour, so it may be called as often as you like. mood -1..1 (or 'good', 'bad'); hour 0..24
//   stopMusic()   play(effect, {pan: -1..1, size: 0..1}) -> its length in seconds, 0 if nothing was played   ambience({rain: .5, crowd: .3}) or ambience(null)
//   duck(true)                    someone is talking or reading: music and weather step back until duck(false)
//   volume({master, music, effects, ambience}) each 0..1, returns the current ones; kept on this device   mute(true)   state()
import { RATE, STRUCK, HELD, EFFECTS, BEDS, drawNote, drawDrum, drawEffect, drawBed, sampleKey, hz, rng, hash } from './fx.js';
import { PIECES, ALSO, composer } from './score.js';
export { PIECES, EFFECTS, BEDS, composer };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, num = (x, d) => Number.isFinite(+x) && x !== null && x !== '' ? +x : d;
const MOODS = { boom: 1, good: .7, up: .7, win: .7, happy: .7, calm: 0, neutral: 0, down: -.7, bad: -.7, loss: -.7, sad: -.7, tense: -.8, crash: -1 };
const START = { master: .9, music: .7, effects: .8, ambience: .7 }, KEEP = 'our-town-sound';
// how loud each player in the band sits, where they sit, and how long a note rings once let go
const BAND = { felt: [1, -.12, .16], pluck: [.8, .24, .5], quill: [.62, .1, .12], box: [.5, .3, .9], mallet: [.8, .28, .3], bass: [.95, 0, .07], reed: [.115, -.25], organ: [.05, .05], string: [.04, .15], drum: [.9, .08] };
// NOT MEASURED YET: one level per piece, all still 1. Set these from renderMusic() so that every piece sits near the same loudness.
const TRIM = { morning: 1, market: 1, townhall: 1, exchange: 1, court: 1, theatre: 1, cafe: 1, home: 1, train: 1, results: 1, letters: 1 };
const TIME = typeof performance === 'undefined' ? Date : performance;

// drawings are kept between rebuilds, because drawing is the slow part
const drawn = new Map();
function buffer(ctx, key, draw) { let b = drawn.get(key); if (!b) { const { rate, data } = draw(); b = ctx.createBuffer(1, data.length, rate); b.copyToChannel(data, 0); drawn.set(key, b); } return b; }
const noteBuffer = (ctx, i, m) => { const k = sampleKey(m); return [buffer(ctx, i + k, () => ({ rate: RATE, data: drawNote(i, k) })), 2 ** ((m - k) / 12)]; };
const drumBuffer = (ctx, k) => buffer(ctx, 'drum' + k, () => ({ rate: RATE, data: drawDrum(k) }));

// ---- the mixing desk. The same desk is used live and when rendering for measurement.
export function desk(ctx) {
  const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; }, filt = (type, f, q = .7, gain = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
  const master = g(START.master), half = g(.5), soft = ctx.createWaveShaper(), curve = new Float32Array(2049);
  // straight through up to .6, then rounds off and never reaches 1
  for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)); }
  soft.curve = curve; master.connect(half).connect(soft).connect(ctx.destination);
  // a room: about a second and a half, darkening as it fades
  const sr = ctx.sampleRate, n = sr * 1.5 | 0, ir = ctx.createBuffer(2, n, sr), R = rng(77); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const u = i / n, k = .5 * (1 - u) ** 1.5 + .06; y += k * ((R() * 2 - 1) - y); d[i] = y * 10 ** (-2.7 * u) * Math.min(1, i / (sr * .012)) * (1 - u); } for (const [t, a] of [[.011, .3], [.019, .22], [.031, .2], [.043, .13]]) d[(t + c * .0023) * sr | 0] += a * .4; }
  const room = ctx.createConvolver(); room.buffer = ir; const into = filt('highpass', 190), back = g(.9); into.connect(room).connect(back).connect(master);
  // music: nothing under 65 Hz, and a small dip where consonants and effects live, so that speech stays clear on a call
  const musicIn = filt('highpass', 65), dip = filt('peaking', 2600, .8, -2.5), step = g(), duckM = g(), volM = g(START.music), wetM = g(.2); musicIn.connect(dip).connect(step).connect(duckM).connect(volM).connect(master); volM.connect(wetM).connect(into);
  const fxIn = g(), volF = g(START.effects), wetF = g(.13); fxIn.connect(volF).connect(master); volF.connect(wetF).connect(into);
  const ambIn = g(), duckA = g(), volA = g(START.ambience); ambIn.connect(duckA).connect(volA).connect(master);
  const lfo = ctx.createOscillator(), vib = g(5); lfo.frequency.value = 4.9; lfo.connect(vib); lfo.start();
  const waves = {}; for (const k in HELD) { const re = new Float32Array(HELD[k].length + 1), im = new Float32Array(HELD[k].length + 1); HELD[k].forEach((v, i) => im[i + 1] = v); waves[k] = ctx.createPeriodicWave(re, im); }
  return { ctx, master, musicIn, step, duckM, volM, wetM, fxIn, volF, ambIn, duckA, volA, vib, waves, g, filt };
}
// one piece being played: its own fader, and one channel per instrument
export function band(D, piece) {
  const { ctx } = D, out = D.g(0), ch = {}; out.connect(D.musicIn);
  const channel = i => { if (ch[i]) return ch[i]; const [lev, pan] = BAND[i], a = D.g(lev * TRIM[piece]), p = ctx.createStereoPanner(); p.pan.value = pan; if (HELD[i]) a.connect(D.filt('lowpass', i === 'reed' ? 2300 : i === 'organ' ? 1700 : 1400, .5)).connect(p); else a.connect(p); p.connect(out); return ch[i] = a; };
  return { out, play(e, t, sec) {
    const g = ctx.createGain(); g.connect(channel(e.i)); const v = e.v;
    if (HELD[e.i]) {
      const o = ctx.createOscillator(), att = e.i === 'reed' ? .045 : e.i === 'organ' ? .05 : .5, rel = e.i === 'string' ? .35 : .07, d = Math.max(att + .05, sec), lift = v * (e.i === 'reed' ? clamp(1.25 - (e.m - 55) / 50, .7, 1.25) : 1); o.setPeriodicWave(D.waves[e.i]); o.frequency.value = hz(e.m); if (e.i !== 'organ') D.vib.connect(o.detune);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lift, t + att); g.gain.setTargetAtTime(lift * .78, t + att, .35); g.gain.setTargetAtTime(0, t + d, rel); o.connect(g); o.start(t); o.stop(t + d + rel * 7); if (e.i !== 'organ') o.onended = () => { try { D.vib.disconnect(o.detune); g.disconnect(); } catch {} }; return;
    }
    const s = ctx.createBufferSource(); let rate = 1; if (e.i === 'drum') s.buffer = drumBuffer(ctx, e.m); else [s.buffer, rate] = noteBuffer(ctx, e.i, e.m);
    s.playbackRate.value = rate; g.gain.value = v; s.connect(g); s.start(t); if (e.i !== 'drum') { const r = BAND[e.i][2]; g.gain.setValueAtTime(v, t + sec); g.gain.setTargetAtTime(0, t + sec, r); s.stop(t + sec + r * 7); }
  } };
}
const feel = rng(5), nudge = e => e.i === 'drum' ? 0 : (feel() - .5) * .012; // nobody plays exactly on the beat
export function env(o = {}) { const hour = num(o.hour, new Date().getHours() + new Date().getMinutes() / 60), mood = clamp(typeof o.mood === 'string' ? MOODS[o.mood.toLowerCase()] ?? num(o.mood, 0) : num(o.mood, 0), -1, 1); return { mood, hour, busy: clamp(num(o.busy, (hour - 8) / 9), 0, 1), late: hour >= 21.5 || hour < 5 }; }

export function createSound() {
  let D = null, unlocked = false, want = null, B = null, mix = {}, beds = {}, vol = { ...START }, muted = false, ducked = false, timer = 0, last = 0, lastT = -1, stuck = 0, rebuilt = 0, quietSince = 0, resting = false, faults = 0, recent = {}, active = 0, lastFault = '';
  const AC = typeof window === 'undefined' ? null : window.AudioContext || window.webkitAudioContext, hidden = () => typeof document !== 'undefined' && document.hidden;
  const safe = (f, or) => (...a) => { try { return f(...a); } catch (e) { faults++; lastFault = String(e && e.message || e); return typeof or === 'function' ? or() : or; } };
  try { const k = JSON.parse(localStorage.getItem(KEEP)); if (k) { for (const n in START) vol[n] = clamp(num(k[n], START[n]), 0, 1); muted = !!k.muted; } } catch {}
  const save = () => { try { localStorage.setItem(KEEP, JSON.stringify({ ...vol, muted })); } catch {} };
  const slide = (p, v, s = .08) => { const t = D.ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, s); };
  const running = () => D && D.ctx.state === 'running';

  function build() {
    if (!AC) return false; if (D) return true; const ctx = new AC({ latencyHint: 'playback' }); D = desk(ctx);
    D.master.gain.value = muted ? 0 : vol.master; D.volM.gain.value = vol.music; D.volF.gain.value = vol.effects; D.volA.gain.value = vol.ambience; D.duckM.gain.value = D.duckA.gain.value = ducked ? .28 : 1;
    ctx.onstatechange = safe(() => { if (ctx.state === 'running') { unlocked = true; lastT = -1; tick(); } }); ctx.onerror = safe(() => rebuild()); return true;
  }
  // the sound card went away, or the browser's clock stopped: start again with a new desk, carrying on with the same piece
  function rebuild() { const now = TIME.now(); if (!D || now - rebuilt < 8000) return; rebuilt = now; const old = D.ctx; D = null; B = null; beds = {}; try { old.onstatechange = old.onerror = null; old.close().catch(() => {}); } catch {} wake(); }
  function wake() { if (!build()) return; resting = false; quietSince = 0; if (D.ctx.state !== 'running' && D.ctx.state !== 'closed' && !(muted && unlocked)) { const p = D.ctx.resume(); if (p && p.then) p.then(safe(() => { unlocked = true; tick(); }), () => {}); } else tick(); }
  const mayStart = () => unlocked || (typeof navigator !== 'undefined' && navigator.userActivation && navigator.userActivation.hasBeenActive);

  // ---- music
  const spare = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 300 }) : f => setTimeout(f, 8);
  function prepare(bar, then) { const list = [...new Map(bar.ev.filter(e => e.i === 'drum' || STRUCK[e.i]).map(e => [e.i === 'drum' ? 'drum' + e.m : e.i + sampleKey(e.m), e])).entries()].filter(([k]) => !drawn.has(k)), go = safe(() => { if (!D) return; const x = list.pop(); if (!x) return then && then(); const e = x[1]; if (e.i === 'drum') drumBuffer(D.ctx, e.m); else noteBuffer(D.ctx, e.i, e.m); spare(go); }); go(); }
  function begin() { const w = want; letGo(1.1); const b = { name: w.name, comp: composer(w.name, w.salt), band: band(D, w.name), at: 0, next: null, started: false }; B = b; b.next = b.comp.next(env(w.o)); D.wetM.gain.setTargetAtTime(PIECES[w.name].wet, D.ctx.currentTime, .5);
    prepare(b.next, () => { if (B !== b) return; const t = D.ctx.currentTime; b.at = t + .12; b.started = true; b.band.out.gain.setValueAtTime(0, t); b.band.out.gain.linearRampToValueAtTime(1, b.at + .25); tick(); }); }
  function letGo(s) { const b = B; B = null; if (!b || !D) return; const g = b.band.out, t = D.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, s / 3); setTimeout(() => { try { g.disconnect(); } catch {} }, s * 2500 + 400); }
  function playBar() { const b = B, bar = b.next, beat = 60 / bar.bpm; for (const e of bar.ev) b.band.play(e, Math.max(b.at + e.t * beat + nudge(e), D.ctx.currentTime + .004), e.d * beat); b.at += bar.beats * beat; b.now = bar; b.next = b.comp.next(env(want.o)); prepare(b.next); }

  // ---- weather and rooms
  function weather() {
    for (const k in BEDS) { const v = clamp(num(mix[k], 0), 0, 1), b = beds[k];
      if (v && !b) { const me = beds[k] = { v, gain: null, src: null }, job = drawn.has('bed' + k) ? null : drawBed(k), go = safe(() => { if (beds[k] !== me || !D) return; if (job) { const s = job.next(); if (!s.done) return setTimeout(go, 4); buffer(D.ctx, 'bed' + k, () => s.value); } const g = D.g(0), s = D.ctx.createBufferSource(), b = drawn.get('bed' + k); s.buffer = b; s.loop = true; s.connect(g).connect(D.ambIn); s.start(0, Math.random() * b.duration); g.gain.setTargetAtTime(me.v, D.ctx.currentTime, .7); me.gain = g; me.src = s; }); go(); }
      else if (v && b.v !== v) { b.v = v; if (b.gain) slide(b.gain.gain, v, .5); }
      else if (!v && b) { delete beds[k]; if (b.gain) { slide(b.gain.gain, 0, .4); b.src.stop(D.ctx.currentTime + 3); } } }
  }
  function smallEvents(gap) { for (const k in beds) { const b = beds[k]; if (!b.gain || !BEDS[k].now) continue; for (const [fx, a, every] of BEDS[k].now) if (Math.random() < gap / every) shot(fx, { pan: Math.random() * 1.4 - .7, size: Math.random(), rate: .94 + Math.random() * .12 }, a * 4 * b.v, D.ambIn); } }

  // ---- effects
  function shot(name, { pan = 0, size = .5, rate = 1 } = {}, gain = 1, to = D.fxIn) { const z = EFFECTS[name]?.sized || !EFFECTS[name] ? clamp(num(size, .5), 0, 1) : .5, k = Math.round(z * 4), b = buffer(D.ctx, 'fx' + name + k, () => drawEffect(name, z)), s = D.ctx.createBufferSource(), g = D.g(gain), p = D.ctx.createStereoPanner(); p.pan.value = clamp(num(pan, 0), -1, 1) * .8; s.buffer = b; s.playbackRate.value = rate; s.connect(g).connect(p).connect(to); active++; s.onended = () => { active--; try { p.disconnect(); } catch {} }; s.start(D.ctx.currentTime + .005); return b.duration; }

  function tick() {
    clearTimeout(timer); timer = 0; if (!D) return; const wall = TIME.now(), gap = last ? Math.min(3, (wall - last) / 1000) : .4; last = wall;
    if (running()) {
      const now = D.ctx.currentTime;
      if (now === lastT && gap > .05) { stuck += gap; if (stuck > 3) { stuck = 0; rebuild(); return; } } else if (now !== lastT) stuck = 0; lastT = now;
      if (want && (!B || B.name !== want.name)) begin();
      if (B && B.started) { if (B.at < now - .05) B.at = now + .1; const ahead = hidden() ? 3.4 : 1.1; let guard = 0; while (B && B.at < now + ahead && guard++ < 6) playBar(); }
      weather(); smallEvents(gap);
      const busy = B || active > 0 || Object.keys(beds).length; if (busy) quietSince = 0; else if (!quietSince) quietSince = wall; else if (wall - quietSince > 25000) { resting = true; D.ctx.suspend().catch(() => {}); return; } // nothing to play: switch the sound card off
    }
    if (want || active || Object.keys(beds).length || Object.values(mix).some(Boolean) || running()) { clearTimeout(timer); timer = setTimeout(safe(tick), hidden() ? 1000 : 350); }
  }

  // wake on the first click or key, when the tab comes back, and when headphones are plugged in or pulled out
  if (typeof window !== 'undefined') { const poke = safe(() => { if (!D || (D.ctx.state !== 'running' && !resting && !(muted && unlocked))) wake(); }); for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) window.addEventListener(e, poke, { passive: true, capture: true });
    const back = safe(() => { if (!hidden() && D && !resting && !muted && D.ctx.state !== 'running') wake(); else if (!hidden() && D) tick(); }); document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back); window.addEventListener('focus', back);
    try { navigator.mediaDevices?.addEventListener?.('devicechange', safe(() => { lastT = -1; if (D && !resting && !muted) setTimeout(safe(() => { if (D && D.ctx.state !== 'running') wake(); else tick(); }), 400); })); } catch {} }

  const LIVELY = ['footsteps', 'piece', 'tap', 'coin', 'hammer', 'page', 'cup', 'cards', 'dice'];
  const api = {
    unlock: safe(() => { wake(); return unlocked; }, false),
    music: safe((name, o = {}) => { const key = String(name || '').toLowerCase().replace(/[^a-z]/g, ''), n = PIECES[key] ? key : ALSO[key]; if (!n) { if (!name) api.stopMusic(); return false; } if (want && want.name === n) want.o = { ...want.o, ...o }; else want = { name: n, o: { ...o }, salt: hash(new Date().toDateString() + Math.random()) }; if (mayStart() && !muted) { if (!running()) wake(); else tick(); } return true; }, false),
    stopMusic: safe(() => { want = null; letGo(1.2); }),
    play: safe((name, o = {}) => { if (!EFFECTS[name] || muted || !vol.effects) return 0; if (!running()) { if (!(resting || (!D && mayStart()))) return 0; wake(); } const now = TIME.now(); if (now - (recent[name] || -99) < 28 || active > 14) return 0; recent[name] = now; quietSince = 0;
      const len = shot(name, { ...(o || {}), rate: EFFECTS[name].sized || LIVELY.includes(name) ? .97 + Math.random() * .06 : 1 }); if (len > .5 && B) { const g = D.step.gain, t = D.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.66, t, .04); g.setTargetAtTime(1, t + Math.min(2.2, len * .7), .35); } if (!timer) tick(); return len; }, 0),
    ambience: safe(m => { mix = m && typeof m === 'object' ? { ...m } : {}; const some = Object.values(mix).some(v => num(v, 0) > 0); if (some ? mayStart() && !muted : D) { if (some && !running()) wake(); else tick(); } }),
    duck: safe(on => { ducked = !!on; if (D) { slide(D.duckM.gain, ducked ? .28 : 1, ducked ? .12 : .5); slide(D.duckA.gain, ducked ? .28 : 1, ducked ? .12 : .5); } }),
    volume: safe((v = {}) => { for (const k in START) if (v && v[k] !== undefined) vol[k] = clamp(num(v[k], vol[k]), 0, 1); if (D) { if (!muted) slide(D.master.gain, vol.master); slide(D.volM.gain, vol.music); slide(D.volF.gain, vol.effects); slide(D.volA.gain, vol.ambience); } if (v && Object.keys(v).length) save(); return { ...vol }; }, () => ({ ...vol })),
    mute: safe(on => { muted = on === undefined ? !muted : !!on; save(); if (D) { slide(D.master.gain, muted ? 0 : vol.master, .05); if (muted) setTimeout(() => { if (muted && D && D.ctx.state === 'running') D.ctx.suspend().catch(() => {}); }, 350); } if (!muted && mayStart() && (want || D)) wake(); return muted; }, false),
    state: safe(() => ({ ready: !!(running() || resting), unlocked, music: want ? want.name : null, mood: want ? env(want.o).mood : 0, hour: want ? env(want.o).hour : null, playing: !!(B && B.started && running()), section: B && B.now ? B.now.section : null, bar: B && B.now ? B.now.n : 0, ambience: { ...mix }, volume: { ...vol }, muted, ducked, effects: active, faults, lastFault }), () => ({})),
    names: { music: Object.keys(PIECES), effects: Object.keys(EFFECTS), ambience: Object.keys(BEDS) }
  };
  return api;
}

// ---- for measuring: render a piece, or an effect, without playing it
export async function renderMusic(name, sec, o = {}, { salt = 1, only = null, rate = 24000, dry = false } = {}) {
  const ctx = new OfflineAudioContext(2, sec * rate, rate), D = desk(ctx), b = band(D, name), c = composer(name, salt), bars = []; b.out.gain.value = 1; D.wetM.gain.value = dry ? 0 : PIECES[name].wet; let t = .05;
  while (t < sec) { const given = typeof o === 'function' ? o(t) : o, bar = c.next(env({ hour: 12, ...given })), beat = 60 / bar.bpm; for (const e of bar.ev) if ((!only || only === e.k || only === e.i) && t + e.t * beat < sec - .05) b.play(e, Math.max(0, t + e.t * beat + nudge(e)), e.d * beat); bars.push({ ...bar, at: t, beat }); t += bar.beats * beat; }
  return { audio: await ctx.startRendering(), bars };
}
export async function renderEffect(name, size = .5, rate = 48000) { const e = drawEffect(name, size), sec = e.data.length / e.rate + 1, ctx = new OfflineAudioContext(2, sec * rate | 0, rate), D = desk(ctx), b = ctx.createBuffer(1, e.data.length, e.rate), s = ctx.createBufferSource(); b.copyToChannel(e.data, 0); s.buffer = b; s.connect(D.fxIn); s.start(0); return { audio: await ctx.startRendering(), raw: e }; }
