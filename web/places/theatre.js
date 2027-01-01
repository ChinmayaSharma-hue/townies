// First, plain version: choose a play and read it, one line at a time, alone on this screen. See build/theatre/HANDOFF.md for what is still to be built.
import { PLAYS_1 } from '../theatre/plays-1.js'; import { PLAYS_2 } from '../theatre/plays-2.js'; import { CLASSICS } from '../theatre/classics.js'; import { parse, next } from '../theatre/script.js';
const PLAYS = [...PLAYS_1, ...PLAYS_2, ...CLASSICS];
export default { id: 'theatre', name: 'The Magpie Theatre', line: 'Short plays for two people and two chairs.', open(root, ctx) {
  const box = document.createElement('div'); box.className = 'p-theatre'; root.append(box); let play = null, trail = [], picks = {};
  const el = (tag, text, cls, click) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; if (click) e.onclick = click; return e; };
  const go = () => { const i = trail[trail.length - 1]; if (!play || i < 0 || play.steps[i].t === 'ask') return; trail.push(next(play, i, picks)); show(); };
  function show() {
    box.replaceChildren();
    if (!play) { box.append(el('h1', 'The Magpie Theatre')); const list = el('div', '', 'bills'); PLAYS.forEach(p => { const b = el('button', '', 'bill', () => { play = parse(p); trail = [0]; picks = {}; show(); }); b.append(el('b', p.title), el('span', p.mood)); list.append(b); }); box.append(list, el('button', 'Leave', 'btn alt', () => ctx.close())); return; }
    const i = trail[trail.length - 1], s = play.steps[i], name = w => w ? play.parts[w].name : 'Both of you'; box.append(el('h2', play.title));
    if (!s) box.append(el('p', 'Curtain.', 'words')); else box.append(el('p', s.t === 'cue' ? name(s.who) + ' has the sound' : name(s.who) + (s.how ? ' (' + s.how + ')' : ''), 'who'), el('p', s.text, 'words ' + s.t));
    const bar = el('div', '', 'bar'); if (trail.length > 1) bar.append(el('button', 'Back', 'btn alt', () => { trail.pop(); show(); }));
    if (s?.t === 'ask') s.to.forEach(([id, t]) => bar.append(el('button', t, 'btn', () => { picks[i] = id; trail.push(next(play, i, picks)); show(); }))); else if (s) bar.append(el('button', 'Next (space)', 'btn', go));
    bar.append(el('button', 'All plays', 'btn alt', () => { play = null; show(); })); if (play.credit) bar.append(el('small', play.credit)); box.append(bar);
  }
  const key = e => { if (e.code === 'Space' && play && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); if (!e.repeat) go(); } };
  addEventListener('keydown', key); show(); return () => { removeEventListener('keydown', key); box.remove(); };
} };
