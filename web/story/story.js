// Runs the story. No screen, no clock, no dice: plain JSON in, plain JSON out, so both browsers get the same answer and every call is safe to run twice.
// SPOILERS in chapters.js. This file only knows how scenes work, not what they say.
//   st = advance(st, S, names)                  after each month, and after each decision: opens whatever is due, and freezes the figures it quotes
//   due(st, names) -> [scene]                   open and not yet decided, ready to draw: { id, head, place, cast, who, text, opts: [{ id, text }], picks }
//   st = choose(st, id, option, who, solo)      a player picks. Late, repeated or impossible picks change nothing
//   scene(st, id, names)                        any opened scene again, with `then` when it is decided
//   clues(st, seed, who) -> [{ id, t, from, text }]     only what this player has found
//   st = accuse(st, { who, name, why }, by, solo)       both must sign the same paper; a wrong one costs a month. st.said = what the judge answered
//   extras(st, t, names) -> pieces for frontPage({ extra }) on the page for month t
import { SCENES, CLUES, PRINTED, WHO, WHY, ANSWER, SOLVED, CONFESSED, WRONG, SEASONS } from './chapters.js';
import { facts, fill, dice } from './facts.js';
import { BY } from './people.js';
const SC = Object.fromEntries(SCENES.map(s => [s.id, s])), copy = x => JSON.parse(JSON.stringify(x)), P = ['A', 'B'];
const ATONCE = 2, TELL = 45;      // scenes waiting at one time; month when the town stops waiting for the answer
export const fresh = () => ({ v: 1, t: 0, open: {}, picks: {}, done: {}, skip: {}, paper: {}, tries: [], solved: 0, said: null });
const whole = st => ({ ...fresh(), ...(st || {}) });
const lines = (a, f, st) => [].concat(a || []).map(x => typeof x === 'function' ? x(f, st) : x).filter(Boolean).map(x => fill(x, f)).filter(Boolean);
const view = (st, id, names) => ({ ...(st.open[id]?.d || {}), A: names?.A || 'Player A', B: names?.B || 'Player B', town: names?.town || 'the town' });

export function advance(st0, S) {
  const st = copy(whole(st0)), t = S?.t || 0; if (t < st.t) return st; st.t = t; const f = facts(S);
  for (const s of SCENES) {
    if (s.at > t || st.open[s.id] || st.skip[s.id] || s.follows && !st.done[s.follows]) continue;
    if (Object.keys(st.open).filter(k => !st.done[k]).length >= ATONCE) break;                 // nothing piles up while the two are busy
    let ok = true; try { ok = !s.need || !!s.need(f, st); } catch { ok = false; } if (!ok) { st.skip[s.id] = t; continue; }
    let d = {}; try { d = s.data ? s.data(f, st) : {}; } catch { /* a figure that is missing drops its own sentence */ } st.open[s.id] = { t, d: copy(d) };
  }
  if (t >= TELL && !st.solved) { st.told ||= t; }
  return st;
}
const waiting = st => SCENES.filter(s => st.open[s.id] && !st.done[s.id]);
export function scene(st0, id, names) {
  const st = whole(st0), s = SC[id]; if (!s || !st.open[id]) return null; const f = view(st, id, names), won = st.done[id], opt = won && s.opts.find(o => o.id === won.pick);
  return { id, head: fill(s.head, f) || s.head, place: s.place, cast: s.cast.map(c => ({ id: c, name: BY[c].name, job: BY[c].job })), who: s.who, secret: !!s.secret, lead: st.open[id].d.lead || null, year: Math.ceil(s.at / 12), season: SEASONS[Math.ceil(s.at / 12) - 1], text: lines(s.text, f, st), opts: s.opts.map(o => ({ id: o.id, text: fill(o.text, f) })), picks: { ...(st.picks[id] || {}) }, done: !!won, pick: won?.pick || null, then: won ? lines(s.after && typeof s.after === 'function' ? s.after(won.picks) : opt?.then, f, st) : [] };
}
export const due = (st, names) => waiting(whole(st)).map(s => scene(st, s.id, names));
export const past = (st, names) => SCENES.filter(s => whole(st).done[s.id]).map(s => scene(st, s.id, names));

export function choose(st0, id, pick, who, solo) {
  const s = SC[id], was = whole(st0); if (!s || !P.includes(who) || !was.open[id] || was.done[id] || !s.opts.some(o => o.id === pick)) return was;
  const d = was.open[id].d || {}; if (s.who === 'lead' && d.lead && d.lead !== who && !solo) return was;
  if (was.picks[id]?.[who] === pick && !solo) return was;
  const st = copy(was), p = (st.picks[id] ||= {}); p[who] = pick; const both = p.A && p.B;
  if (solo && s.who === 'each' && !both) p[who === 'A' ? 'B' : 'A'] = s.opts.find(o => o.id !== pick).id;
  const settled = s.who === 'any' || s.who === 'lead' || solo || s.who === 'each' && both || s.who === 'both' && both && p.A === p.B; if (!settled) return st;
  st.done[id] = { t: st.t, pick, by: who, picks: copy(p) }; st.paper[id] = st.t + 1;
  for (const n of SCENES) if (n.follows === id && !st.open[n.id] && n.at <= st.t) st.open[n.id] = { t: st.t, d: {} };      // a scene that follows straight on
  return st;
}

// Which player finds the 'one' notes. Fixed by the town's seed.
const first = seed => dice((seed || 0) + ':who finds what')() < .5 ? 'A' : 'B';
export const clues = (st0, seed, who) => { const st = whole(st0), me = first(seed) === who ? 'one' : 'two'; return CLUES.filter(c => c.at <= st.t && (c.to === 'both' || c.to === me)).map(c => ({ id: c.id, t: c.at, from: c.from, text: c.text })); };

export const form = () => ({ who: WHO.map(id => ({ id, name: BY[id].name })), why: WHY.map(([id, text]) => ({ id, text })), letters: ANSWER.name.length });
const plain = x => String(x ?? '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 30), same = (a, b) => a && b && a.who === b.who && a.name === b.name && a.why === b.why;
export const mayAccuse = st0 => { const st = whole(st0), last = st.tries[st.tries.length - 1]; return !st.solved && !st.told && st.t > 0 && !(last && last.t >= st.t); };
export function accuse(st0, a, by, solo) {
  const was = whole(st0); if (!mayAccuse(was) || !P.includes(by) || !a) return was; const mine = { who: String(a.who), name: plain(a.name), why: String(a.why) }; if (!WHO.includes(mine.who) || !mine.name || !WHY.some(w => w[0] === mine.why)) return was;
  if (same(was.file?.[by], mine) && !solo) return was; const st = copy(was); (st.file ||= {})[by] = mine; if (!solo && !same(st.file.A, st.file.B)) return st;
  const right = ['who', 'name', 'why'].filter(k => mine[k] === ANSWER[k]).length; st.tries.push({ t: st.t, ...mine, right }); st.file = {}; if (right === 3) { st.solved = st.t; st.said = null; } else st.said = right; return st;
}
// What to show about the accusation: null, the judge's answer, or how it came out.
export const answer = st0 => { const st = whole(st0); return st.solved ? { how: 'solved', text: SOLVED } : st.told ? { how: 'told', text: CONFESSED } : st.said !== null && st.said !== undefined ? { how: 'wrong', text: [WRONG[st.said]] } : null; };

export function extras(st0, t, names) {
  const st = whole(st0), out = PRINTED.filter(p => p.t === t).map(({ t: _, ...p }) => p); let big = 0;
  for (const s of SCENES) { if (st.paper[s.id] !== t) continue; const won = st.done[s.id], f = view(st, s.id, names), p = typeof s.paper === 'function' ? s.paper(f) : s.opts.find(o => o.id === won.pick)?.paper; if (!p) continue; const text = lines(p.text, f, st), head = p.head && fill(p.head, f); if (!text.length || p.head && !head) continue; if (p.head && big++ > 1) continue; out.push({ ...p, head, text: p.head ? text : text.join(' ') }); }
  return out;
}
