// node build/story/story.test.mjs        plays the whole story many ways on real engine months: nothing sticks, repeats or leaks.   Add "print" to read it all.
import * as E from '../../engine/index.js'; import * as T from '../../web/story/story.js'; import { SCENES } from '../../web/story/chapters.js'; import { frontPage } from '../../web/story/gazette.js'; import * as bots from '../../engine/bots.js'; import { PEOPLE } from '../../web/story/people.js';
const J = JSON.stringify, names = { A: 'Player A', B: 'Player B', town: 'testing' }; let bad = 0; const no = (...a) => { bad++; console.log('BAD', ...a); }, seenOpt = new Set(), print = process.argv[2] === 'print';
for (const s of SCENES) { if (!s.cast.every(c => PEOPLE.some(p => p.id === c))) no('unknown person in', s.id); if (s.who !== 'each' && s.opts.some(o => !o.then.length)) no('option without an outcome in', s.id); }
const same = (st, f) => { const a = f(st), b = f(a); if (J(a) !== J(b)) no('not safe to run twice'); return a; };
for (let run = 0; run < 12; run++) {
  const S = E.create(run + 1), pa = bots.player('premium', 'A', run), pb = bots.player('cheap', 'B', run), late = run % 3 === 2; let st, mem, r = run * 7919; const roll = n => (r = (r * 48271 + 11) % 2147483647) % n;
  for (let t = 1; t <= 52; t++) {
    E.month(S, run % 2 ? { A: pa.plan(S), B: pb.plan(S) } : {}); const page = frontPage(S, mem, { names, extra: T.extras(st, t, names) }); mem = page.mem; if (/[{}]|undefined|NaN|\bnull\b/.test(J([page.page.lead, page.page.stories, page.page.letters]).replace(/"[a-z]+":/g, '').replace(/[{}\[\]]{1}(?=[",\]}]|$)|^[{\[]+|[{\[](?=")/g, ''))) no('leak on page', t);
    const before = J(st); st = same(st, x => T.advance(x, S)); if (before && before !== J(JSON.parse(before))) no('changed its input'); if (T.due(st, names).length > 2) no('too many at once', t);
    if (late && t % 5) continue;
    for (let k = 0; k < 4; k++) for (const s of T.due(st, names)) {
      if (s.text.length < 2) no('thin scene', s.id); const o = s.opts[(run + roll(97)) % s.opts.length].id; if (/[{}]|undefined|NaN/.test(J(s).slice(1, -1).replace(/[{}]/g, m => ''))) no('leak in', s.id);
      if (s.who === 'both') { const x = T.choose(st, s.id, o, 'A'); if (T.scene(x, s.id, names).done) no('one player decided', s.id); }
      if (s.who === 'lead') { const x = T.choose(st, s.id, o, s.lead === 'A' ? 'B' : 'A'); if (T.scene(x, s.id, names).done) no('wrong player decided', s.id); }
      const other = s.opts[roll(s.opts.length)].id; st = same(st, x => T.choose(x, s.id, o, 'A')); st = same(st, x => T.choose(x, s.id, s.who === 'each' ? other : o, 'B')); const d = T.scene(st, s.id, names); if (!d.done) no('stuck', s.id, d.who); if (!d.then.length) no('no outcome', s.id); seenOpt.add(s.id + ':' + o); if (/[{}]/.test(d.then.join())) no('leak after', s.id);
      if (J(T.choose(st, s.id, s.opts[0].id, 'A')) !== J(st)) no('decided twice', s.id);
      st = same(st, x => T.advance(x, S));
      if (print && run === 1) console.log(`\n== month ${t}, ${s.id}: ${s.head}\n${s.text.join('\n')}\n-> ${d.pick}\n${d.then.join('\n')}`);
    }
  }
  const open = T.due(st, names).map(s => s.id), count = Object.keys(st.done).length + Object.keys(st.skip).length; if (!late && (open.length || count < SCENES.length)) no('unfinished', run, open, count, SCENES.length); if (late) console.log('late players, run', run, 'saw', Object.keys(st.done).length, 'of', SCENES.length);
  const a = T.clues(st, run, 'A'), b = T.clues(st, run, 'B'); if (!a.length || a.every(c => b.some(d => d.id === c.id))) no('clues not split');
}
// accusing
{ let st = { ...T.fresh(), t: 20 }; const f = T.form(), w = { who: f.who[1].id, name: 'Nowhere', why: f.why[1].id }; st = T.accuse(st, w, 'A'); if (st.tries.length) no('one signature was enough'); st = T.accuse(st, { ...w, name: ' nowhere!' }, 'B'); if (st.tries.length !== 1 || T.mayAccuse(st)) no('wrong answer should cost a month'); st = { ...st, t: 21 }; if (!T.mayAccuse(st)) no('may try again next month'); for (const x of [null, {}, { who: 'x', name: 1, why: 'y' }]) if (T.accuse(st, x, 'A').tries.length !== 1) no('nonsense accepted'); }
const all = SCENES.flatMap(s => s.opts.map(o => s.id + ':' + o.id)).filter(x => !seenOpt.has(x)); console.log('options never tried:', process.argv[2] === 'print' ? all.join(' ') || 'none' : all.length, '| size of a finished story', J({}).length); console.log(bad ? bad + ' bad' : 'PASS');
