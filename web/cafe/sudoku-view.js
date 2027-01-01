// Sudoku on the cafe table: today's puzzle, one alone, one together, or a race.
import { LEVELS, PEERS, makeSoon, solve, grade, candidates, nextStep, digits } from './sudoku.js';
import { addScore } from './score.js';
const clock = s => { s = Math.max(0, Math.floor(s)); const h = s / 3600 | 0, m = (s / 60 | 0) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const DAY = 864e5, WEEK = [3, 1, 2, 2, 3, 4, 5]; // Sunday first. Gets harder towards Saturday, as newspapers do
// The day is counted in world time, so two people in different time zones always have the same puzzle.
const dayKey = t => new Date(t).toISOString().slice(0, 10), dayLevel = k => WEEK[new Date(k + 'T12:00Z').getUTCDay()];
const dayName = k => new Date(k + 'T12:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');

export function sudoku(root, ctx, back) {
  const { store, live, me, other } = ctx, name = p => esc(ctx.names[p]), newId = () => ctx.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let stop = () => {}, dead = false; const K = 'cafe:sudoku:';
  const fresh = (id, level, g) => ({ id, level, g, v: [...g].map(Number), by: Array(81).fill(0), c: Array(81).fill(0), m: Array(81).fill(0), out: {}, t: 0, hints: 0, checks: 0, done: 0 });
  const filled = S => S ? S.v.filter((x, i) => x && S.g[i] === '0').length / [...S.g].filter(x => x === '0').length : 0;
  const pc = x => Math.round(x * 100) + '%';

  async function deal(seed, level, what) { // returns null if they walked away while it was being made
    stop(); stop = () => {}; root.innerHTML = `<div class="sud-wait" role="status"><h2>${what}</h2><p>Checking it has one answer and needs ${LEVELS[level].needs}.</p></div>`; let here = true; stop = () => { here = false; };
    const p = await makeSoon(seed, level, () => here && !dead); return here && !dead ? p : null;
  }

  function menu() {
    stop(); const today = dayKey(ctx.now()), yes = dayKey(ctx.now() - DAY); let level = store.mine.get(K + 'level') || 3;
    const draw = () => {
      const d = store.mine.get(K + 'daily:' + today), y = store.mine.get(K + 'daily:' + yes), s = store.mine.get(K + 'solo'), tg = store.get(K + 'together'), r = store.get(K + 'race'), days = store.get(K + 'days') || {}, T = days[today] || {};
      const open = x => x && !x.done, raceOn = r && !(r.end.A && r.end.B), rl = raceOn && !r.end[me];
      root.innerHTML = `<div class="sud-menu"><header><button class="link" data-do="back">Back to the room</button><h2>Sudoku</h2></header><div class="sud-cards">
        <section><h3>Today's puzzle</h3><p>${dayName(today)}. ${LEVELS[dayLevel(today)].name}. The same grid for both of you.</p>
          <p class="quiet">${T.A && T.B ? `${name('A')} ${clock(T.A.t)}, ${name('B')} ${clock(T.B.t)}.` : T[other] ? `${name(other)} has finished it. Times show once you both have.` : T[me] ? `You finished in ${clock(T[me].t)}.` : ''}</p>
          <div class="row"><button class="btn" data-do="daily">${d?.done ? 'Look at it again' : d ? `Carry on, ${pc(filled(d))} done` : 'Start'}</button>${y && !y.done ? `<button class="btn alt" data-do="yes">Finish yesterday's</button>` : ''}</div></section>
        <section class="lv"><h3>A new one</h3><div class="levels" role="radiogroup" aria-label="How hard">${[1, 2, 3, 4, 5].map(l => `<button role="radio" aria-checked="${l === level}" data-level="${l}">${LEVELS[l].name}</button>`).join('')}</div><p class="quiet">Needs ${LEVELS[level].needs}.</p>
          <div class="row"><button class="btn" data-do="solo">Play alone</button>${open(s) ? `<button class="btn alt" data-do="solo-on">Carry on, ${LEVELS[s.level].name}, ${pc(filled(s))}</button>` : ''}</div></section>
        <section><h3>Together, one grid</h3><p>Every number shows who wrote it, and you can see where the other is looking.</p>
          <div class="row">${open(tg) ? `<button class="btn" data-do="tog-on">Carry on, ${LEVELS[tg.level].name}, ${pc(filled(tg))}</button>` : ''}<button class="btn ${open(tg) ? 'alt' : ''}" data-do="tog">${open(tg) ? 'Swap for a new one' : `Start, ${LEVELS[level].name}`}</button></div></section>
        <section><h3>Race</h3><p>${raceOn ? r.end[me] ? (r.end[me] >= 1e8 ? `You conceded.` : `You are home in ${clock(r.end[me])}.`) + ` Waiting for ${name(other)}.` : r.start[me] ? `Under way, ${LEVELS[r.level].name}.` : `${LEVELS[r.level].name}, set by ${name(r.by)}. Your clock starts when you open it and does not stop.` : 'Same grid, separate tables. You see only how far along the other is. No hints. It can be run hours apart.'}</p>
          <div class="row">${rl ? `<button class="btn" data-do="race-on">${r.start[me] ? 'Carry on' : 'Start my clock'}</button>` : ''}<button class="btn ${raceOn ? 'alt' : ''}" data-do="race">${raceOn ? 'Scrap it, new race' : `Set a race, ${LEVELS[level].name}`}</button></div></section></div></div>`;
      root.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { level = +b.dataset.level; store.mine.set(K + 'level', level); draw(); root.querySelector(`[data-level="${level}"]`).focus(); });
      root.querySelectorAll('[data-do]').forEach(b => b.onclick = () => act[b.dataset.do]());
    };
    const startDaily = async k => { const key = K + 'daily:' + k; if (!store.mine.get(key)) { const p = await deal('daily:' + k, dayLevel(k), `Setting out ${dayName(k)}`); if (!p) return; store.mine.set(key, fresh('daily:' + k, p.level, p.g)); } play({ kind: 'daily', key, day: k, title: dayName(k) }); };
    const act = { back, daily: () => startDaily(today), yes: () => startDaily(yes), 'solo-on': () => play({ kind: 'solo', key: K + 'solo', title: 'On your own' }), 'tog-on': () => play({ kind: 'together', key: K + 'together', shared: true, title: 'Together' }),
      solo: async () => { const id = newId(), p = await deal(id, level, `Setting a ${LEVELS[level].name.toLowerCase()} one`); if (p) { store.mine.set(K + 'solo', fresh(id, level, p.g)); act['solo-on'](); } },
      tog: async () => { const id = newId(), p = await deal(id, level, `Setting a ${LEVELS[level].name.toLowerCase()} one`); if (p) { await store.set(K + 'together', fresh(id, level, p.g)); act['tog-on'](); } },
      race: async () => { const id = newId(), p = await deal(id, level, 'Setting the race'); if (p) { await store.set(K + 'race', { id, level, g: p.g, by: me, start: {}, fill: {}, end: {} }); menu(); } },
      'race-on': async () => { const r = store.get(K + 'race'); if (store.mine.get(K + 'race')?.id !== r.id) store.mine.set(K + 'race', fresh(r.id, r.level, r.g)); if (!r.start[me]) await store.patch(K + 'race', x => x && x.id === r.id && !x.start[me] ? { ...x, start: { ...x.start, [me]: ctx.now() } } : x); play({ kind: 'race', key: K + 'race', title: 'Race' }); } };
    const offs = ['together', 'race', 'days'].map(k => store.on(K + k, draw)); stop = () => offs.forEach(f => f()); draw(); root.querySelector('.btn').focus({ preventScroll: true });
  }

  function play(o) {
    stop(); const bag = o.shared ? store : store.mine; let S = bag.get(o.key); const id = S.id, race = o.kind === 'race'; const answer = solve([...S.g].map(Number), 1)[0];
    let sel = new Set([S.g.indexOf('0')]), cur = S.g.indexOf('0'), mode = 'v', said = null, theirs = null, bad = new Set(), lit = null, ticking = 0; const undo = [], redo = [];
    const opts = { tidy: true, clock: true, ...(store.mine.get(K + 'opts') || {}) };
    root.innerHTML = `<div class="sud-play"><div class="sud-grid" tabindex="0" role="grid" aria-label="Sudoku grid. Arrows move, numbers write, shift and a number for a corner note, alt and a number for a centre note.">${[...Array(81).keys()].map(i => `<div class="sq${i % 3 === 2 && i % 9 < 8 ? ' br' : ''}${(i / 9 | 0) % 3 === 2 && i < 72 ? ' bb' : ''}" role="gridcell" data-i="${i}" id="sq${i}"></div>`).join('')}</div>
      <div class="sud-side"><header><button class="link" data-k="menu">Back</button><h2>${o.title}</h2><span class="tag">${LEVELS[S.level].name}</span><button class="link time" data-k="clock" title="Show or hide the clock" aria-label="Show or hide the clock"></button></header>
      <div class="bars"></div><div class="modes" role="radiogroup" aria-label="What a number key writes"><button role="radio" data-m="v">Number</button><button role="radio" data-m="c">Corner</button><button role="radio" data-m="m">Centre</button></div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-d="${d}" aria-label="${d}"><b>${d}</b><i></i></button>`).join('')}</div>
      <div class="tools"><button data-k="undo">Undo</button><button data-k="redo">Redo</button><button data-k="erase">Erase</button>${race ? '<button data-k="concede">Concede</button>' : '<button data-k="check">Check</button><button data-k="hint">Hint</button>'}<button data-k="tidy" aria-pressed="${opts.tidy}">Tidy notes</button></div>
      <div class="say" role="status" aria-live="polite"></div></div></div>`;
    const $ = s => root.querySelector(s), sq = [...root.querySelectorAll('.sq')], grid = $('.sud-grid'), fixed = i => S.g[i] !== '0';
    const R = () => store.get(K + 'race');
    const keep = () => { if (!o.shared && bag.get(o.key)?.id === id) bag.set(o.key, S); };
    const tally = fn => { S = fn(S); if (o.shared) store.patch(o.key, s => s && s.id === id ? fn(s) : s); else keep(); }; // hints, checks and crossed-out numbers
    const time = () => race ? ((R()?.end[me]) || (ctx.now() - (R()?.start[me] || ctx.now())) / 1000) : S.t;

    function write(ch, log = true) { // ch: [square, number, corner notes, centre notes]
      if (S.done || !ch.length) return; const was = ch.map(([i]) => [i, S.v[i], S.c[i], S.m[i]]); if (log) { undo.push(ch.map(c => c.slice(0, 4)).map((c, k) => ({ was: was[k], now: c }))); if (undo.length > 400) undo.shift(); redo.length = 0; }
      for (const [i] of ch) bad.delete(i); lit = null; if (said?.hint) said = null;
      const put = s => { s = { ...s, v: s.v.slice(), c: s.c.slice(), m: s.m.slice(), by: s.by.slice() }; for (const [i, v, c, m] of ch) if (s.g[i] === '0') { if (s.v[i] !== v) s.by[i] = v ? me : 0; s.v[i] = v; s.c[i] = c; s.m[i] = m; } return s; };
      S = put(S); if (o.shared) store.patch(o.key, s => s && s.id === id ? put(s) : s); else keep();
      if (race) store.patch(K + 'race', r => r && r.id === id ? { ...r, fill: { ...r.fill, [me]: filled(S) } } : r);
      if (!S.v.includes(0)) full(); draw(); return was;
    }
    const swap = (from, to) => { // undo and redo; a square the other person has changed since is left alone
      const all = from.pop(); if (!all) return; const ch = all.filter(({ now: [i, v, c, m] }) => S.v[i] === v && S.c[i] === c && S.m[i] === m);
      if (ch.length) { write(ch.map(x => x.was), false); to.push(ch.map(x => ({ was: x.now, now: x.was }))); cur = ch[0].now[0]; sel = new Set([cur]); } else said = { text: `${name(other)} has changed that since, so it stays.` }; draw(); };
    function type(d, m = mode) {
      const on = [...sel].filter(i => !fixed(i)), b = 1 << d - 1; if (!on.length || S.done) return; const ch = new Map();
      if (m === 'v') { const off = on.every(i => S.v[i] === d); for (const i of on) ch.set(i, [i, off ? 0 : d, off ? S.c[i] : 0, off ? S.m[i] : 0]);
        if (opts.tidy && !off) for (const i of on) for (const j of PEERS[i]) { const a = ch.get(j) || [j, S.v[j], S.c[j], S.m[j]]; if ((a[2] | a[3]) & b) ch.set(j, [j, a[1], a[2] & ~b, a[3] & ~b]); } }
      else { const k = m === 'c' ? 2 : 3, e = on.filter(i => !S.v[i]), off = e.length && e.every(i => (k === 2 ? S.c : S.m)[i] & b); for (const i of e) { const a = [i, 0, S.c[i], S.m[i]]; a[k] = off ? a[k] & ~b : a[k] | b; ch.set(i, a); } }
      write([...ch.values()]);
    }
    const erase = () => write([...sel].filter(i => !fixed(i) && (S.v[i] || S.c[i] || S.m[i])).map(i => S.v[i] ? [i, 0, S.c[i], S.m[i]] : [i, 0, 0, 0]));
    const wrong = () => [...Array(81).keys()].filter(i => S.v[i] && S.v[i] !== answer[i]);

    async function full() {
      const w = wrong(); if (w.length) { said = { text: `The grid is full, but ${count(w.length, 'number')} ${w.length === 1 ? 'is' : 'are'} not right.`, acts: race ? [] : [['Show me where', showBad]] }; return; }
      if (S.done) return; S = { ...S, done: ctx.now() }; const q = grade([...S.g].map(Number)), t = Math.max(1, Math.round(time())), data = { id, mode: o.kind, level: S.level, seconds: t, hints: S.hints, checks: S.checks, hardest: q.hardest, who: o.shared ? ['A', 'B'] : [me] }; let tell = true;
      if (o.shared) { const at = S.done; await store.patch(o.key, s => s && s.id === id ? { ...s, done: s.done || at, told: s.told || me } : s); tell = store.get(o.key)?.told === me; data.squares = { A: S.by.filter(x => x === 'A').length, B: S.by.filter(x => x === 'B').length }; if (tell) addScore(ctx, id, 'together'); }
      else keep();
      if (o.kind === 'daily') { await store.patch(K + 'days', d => { d = { ...(d || {}) }; d[o.day] = { ...(d[o.day] || {}) }; d[o.day][me] ||= { t, hints: S.hints, checks: S.checks }; for (const k of Object.keys(d).sort().slice(0, -40)) delete d[k]; return d; }); addScore(ctx, id + me, 'daily', me); }
      if (tell) ctx.event('sudoku.finished', data); if (race) await finishRace(t); if (dead || root.querySelector('.sud-grid') !== grid) return; said = { text: endText(q), acts: [['Another', menu]], big: true }; draw();
    }
    async function finishRace(t) {
      await store.patch(K + 'race', r => { if (!r || r.id !== id || r.end[me]) return r; r = { ...r, end: { ...r.end, [me]: t }, fill: { ...r.fill, [me]: t < 1e8 ? 1 : r.fill[me] || 0 } }; if (r.end.A && r.end.B) r.told ||= me; return r; }); const r = R();
      if (r?.id === id && r.told === me) { const w = r.end.A === r.end.B ? null : r.end.A < r.end.B ? 'A' : 'B'; if (w && r.end[w] < 1e8) { addScore(ctx, id, 'race', w); ctx.event('sudoku.won', { id, mode: 'race', level: r.level, who: w, seconds: r.end[w] }); } }
    }
    function endText(q = grade([...S.g].map(Number))) {
      if (race) { const r = R(), a = r.end[me], b = r.end[other], f = x => x >= 1e8 ? 'conceded' : clock(x); return !a ? '' : a >= 1e8 ? !b || b >= 1e8 ? 'You conceded this one.' : `${name(other)} wins in ${f(b)}. You conceded.` : !b ? `Home in ${f(a)}. ${name(other)} is still out there.` : a === b ? `A dead heat at ${f(a)}.` : `${a < b ? 'You win' : name(other) + ' wins'}. You ${f(a)}, ${name(other)} ${f(b)}.`; }
      const help = S.hints || S.checks ? ` With ${[S.hints && count(S.hints, 'hint'), S.checks && count(S.checks, 'check')].filter(Boolean).join(' and ')}.` : ' No help asked for.';
      return o.shared ? `Done. ${name('A')} wrote ${count(S.by.filter(x => x === 'A').length, 'square')}, ${name('B')} wrote ${S.by.filter(x => x === 'B').length}.${help}` : `Solved in ${clock(S.t)}. The hardest thing in it was: ${q.hardest.toLowerCase()}.${help}`;
    }
    const showBad = () => { bad = new Set(wrong()); said = null; draw(); };
    function check() { const w = wrong(), n = S.v.filter((x, i) => x && !fixed(i)).length; tally(s => ({ ...s, checks: s.checks + 1 })); bad = new Set(w); said = { text: !n ? 'Nothing of yours on the grid yet.' : w.length ? `${w.length === 1 ? 'One is' : w.length + ' are'} wrong, marked in red.` : n === 1 ? 'Your one number is right.' : `All ${n} of yours are right.` }; draw(); }
    function hint() {
      if (S.done) return; if (wrong().length) { said = { text: 'Something already on the grid is wrong, so a hint would be built on sand.', acts: [['Show me where', () => { tally(s => ({ ...s, checks: s.checks + 1 })); showBad(); }]] }; return draw(); }
      const c = candidates(S.v); for (let i = 0; i < 81; i++) { c[i] &= ~(S.out[i] || 0); if (S.m[i] >> answer[i] - 1 & 1) c[i] &= S.m[i]; }
      const s = nextStep(S.v, c); if (!s) { said = { text: 'No step I can put into words from here.' }; return draw(); }
      tally(s => ({ ...s, hints: s.hints + 1 })); lit = { look: [], out: [] };
      const doIt = () => { if (s.put) { const [i, d] = s.put; sel = new Set([i]); cur = i; lit = null; type(d, 'v'); } else { const ch = new Map(); tally(x => { const out = { ...x.out }; for (const [i, d] of s.out) out[i] = (out[i] || 0) | 1 << d - 1; return { ...x, out }; }); for (const [i, d] of s.out) { const a = ch.get(i) || [i, S.v[i], S.c[i], S.m[i]]; a[2] &= ~(1 << d - 1); a[3] &= ~(1 << d - 1); ch.set(i, a); } write([...ch.values()].filter(([i, , c, m]) => S.c[i] !== c || S.m[i] !== m)); said = { text: 'Crossed out, and remembered for the next hint.', acts: [['Next hint', hint]] }; } draw(); };
      const why = () => { lit = { look: s.look, out: s.put ? [s.put[0]] : s.out.map(x => x[0]), put: !!s.put }; const gone = {}; for (const [i, d] of s.out || []) (gone[d] ||= []).push(i);
        said = { hint: 1, head: s.tech, text: s.text + (s.out ? ' Cross out ' + Object.entries(gone).map(([d, a]) => `${d} from ${a.map(i => `r${(i / 9 | 0) + 1}c${i % 9 + 1}`).join(', ')}`).join('; ') + '.' : ''), acts: [[s.put ? 'Write it' : 'Cross them out', doIt]] }; draw(); };
      said = { hint: 1, text: s.nudge, acts: [['Tell me why', why]] }; draw();
    }

    function say() { const e = $('.say'); if (S.done && !said) said = { text: endText(), acts: [['Another', menu]], big: true }; e.className = 'say' + (said?.big ? ' big' : ''); e.innerHTML = said ? `${said.head ? `<h3>${said.head}</h3>` : ''}<p>${said.text}</p>${(said.acts || []).map((a, i) => `<button class="btn alt" data-a="${i}">${a[0]}</button>`).join('')}` : `<p class="quiet keys">Arrows move. ${race ? '' : 'H for a hint. '}Shift and a number writes a corner note, Alt a centre note. Z, X and C change what the numbers write.</p>`;
      e.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { said.acts[+b.dataset.a][1](); grid.focus({ preventScroll: true }); }); }
    function draw() {
      const d = sel.size === 1 ? S.v[cur] : 0, near = sel.size === 1 ? new Set(PEERS[cur]) : new Set(), left = Array(10).fill(9); S.v.forEach(x => left[x]--);
      sq.forEach((e, i) => { const v = S.v[i], k = ['sq', e.classList[1] === 'br' || e.classList.contains('br') ? 'br' : '', e.classList.contains('bb') ? 'bb' : ''];
        if (fixed(i)) k.push('given'); else if (v && o.shared) k.push('by' + S.by[i]); if (sel.has(i)) k.push('sel'); else if (lit?.out.includes(i)) k.push(lit.put ? 'goal' : 'out'); else if (lit?.look.includes(i)) k.push('look'); else if (d && v === d) k.push('same'); else if (near.has(i) && !lit) k.push('near'); if (bad.has(i)) k.push('bad'); if (theirs?.i === i) k.push('them', 'them' + other);
        e.className = k.filter(Boolean).join(' '); e.setAttribute('aria-label', `row ${(i / 9 | 0) + 1} column ${i % 9 + 1}, ${v || 'empty'}`); e.setAttribute('aria-selected', sel.has(i));
        const m = digits(S.m[i]), c = digits(S.c[i]); e.innerHTML = v ? v : (c.length ? c.map((x, n) => `<i class="n${n}">${x}</i>`).join('') : '') + (m.length ? `<u class="${m.length > 5 ? 'many' : ''}">${m.join('')}</u>` : ''); });
      $('.sud-play').classList.toggle('over', !!S.done); grid.setAttribute('aria-activedescendant', 'sq' + cur); root.querySelectorAll('[data-d]').forEach(b => { const n = left[+b.dataset.d]; b.querySelector('i').textContent = n > 0 ? n : ''; b.classList.toggle('used', n <= 0); });
      root.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-checked', b.dataset.m === mode)); $('[data-k=undo]').disabled = !undo.length || !!S.done; $('[data-k=redo]').disabled = !redo.length || !!S.done; say(); bars(); tick0();
    }
    function bars() { const r = race && R(); $('.bars').innerHTML = race && r ? [me, other].map(p => `<div class="bar bar${p}"><span>${p === me ? 'You' : name(p)}</span><div role="img" aria-label="${pc(r.fill[p] || 0)}"><b style="width:${(r.fill[p] || 0) * 100}%"></b></div></div>`).join('') : o.shared ? `<p class="who"><span class="dot dot${me}"></span>You <span class="dot dot${other}"></span>${name(other)}${live.here().includes(other) ? ', here now' : ', not here just now'}</p>` : ''; }
    const tick0 = () => { const b = $('.time'); b.textContent = o.shared ? '' : opts.clock ? clock(time()) : 'Clock'; };
    const look = i => live.send('cafe:look', { id, i });
    const pick = (i, add) => { if (!add) sel = new Set(); if (add === 'flip' && sel.has(i) && sel.size > 1) sel.delete(i); else sel.add(i); cur = i; if (o.shared) look(i); draw(); };

    let drag = null; grid.onpointerdown = e => { const t = e.target.closest('.sq'); if (!t) return; e.preventDefault(); grid.focus({ preventScroll: true }); const i = +t.dataset.i; drag = i; pick(i, e.ctrlKey || e.metaKey ? 'flip' : e.shiftKey ? 'add' : ''); };
    grid.onpointermove = e => { if (drag === null) return; const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.sq'); if (t && +t.dataset.i !== drag) { drag = +t.dataset.i; pick(drag, 'add'); } };
    const up = () => { drag = null; }; addEventListener('pointerup', up); grid.ondblclick = e => { const t = e.target.closest('.sq'), v = t && S.v[+t.dataset.i]; if (v) { sel = new Set([...Array(81).keys()].filter(i => S.v[i] === v)); draw(); } };
    const keys = { undo: () => swap(undo, redo), redo: () => swap(redo, undo), erase, check, hint, menu, clock: () => { opts.clock = !opts.clock; store.mine.set(K + 'opts', opts); tick0(); }, tidy: () => { opts.tidy = !opts.tidy; store.mine.set(K + 'opts', opts); $('[data-k=tidy]').setAttribute('aria-pressed', opts.tidy); },
      concede: () => { said = { text: `Give this race to ${name(other)}?`, acts: [['Yes, concede', async () => { S = { ...S, done: ctx.now() }; keep(); await finishRace(1e8 + (me === 'B' ? 1 : 0)); said = null; draw(); }], ['No', () => { said = null; draw(); }]] }; draw(); } };
    root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { keys[b.dataset.k](); if (root.contains(grid)) grid.focus({ preventScroll: true }); });
    root.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { type(+b.dataset.d); grid.focus({ preventScroll: true }); }); root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); grid.focus({ preventScroll: true }); });
    const onKey = e => { const n = /^(Digit|Numpad)([1-9])$/.exec(e.code), c = e.ctrlKey || e.metaKey; if (!root.contains(document.activeElement) && document.activeElement !== document.body) return;
      if (n && !c) { e.preventDefault(); return type(+n[2], e.altKey ? 'm' : e.shiftKey ? 'c' : mode); }
      const mv = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (mv) { e.preventDefault(); const r = cur / 9 | 0, k = cur % 9, j = Math.abs(mv) === 9 ? (r + mv / 9 + 9) % 9 * 9 + k : r * 9 + (k + mv + 9) % 9; grid.focus({ preventScroll: true }); return pick(j, e.shiftKey || c ? 'add' : ''); }
      const k = e.key.toLowerCase(); if (c && k === 'z') { e.preventDefault(); return keys[e.shiftKey ? 'redo' : 'undo'](); } if (c && k === 'y') { e.preventDefault(); return keys.redo(); } if (c || e.altKey) return;
      if (k === 'backspace' || k === 'delete' || k === '0') { e.preventDefault(); return erase(); } if (k === 'z' || k === 'x' || k === 'c') { mode = { z: 'v', x: 'c', c: 'm' }[k]; return draw(); } if (k === ' ' && document.activeElement === grid) { e.preventDefault(); mode = { v: 'c', c: 'm', m: 'v' }[mode]; return draw(); } if (k === 'h' && !race) return hint(); if (k === 'escape') { sel = new Set([cur]); lit = null; said = null; draw(); } };
    addEventListener('keydown', onKey);
    const timer = setInterval(() => { if (!S.done && !o.shared && !race && !document.hidden) { S = { ...S, t: S.t + 1 }; if (++ticking % 15 === 0) keep(); } if (!S.done) tick0(); }, 1000);
    const offs = [() => clearInterval(timer), () => removeEventListener('keydown', onKey), () => removeEventListener('pointerup', up), () => { if (!S.done) keep(); }];
    if (o.shared) { offs.push(store.on(o.key, s => { if (!s || s.id !== id) { said = { text: `${name(other)} has set out a new grid.`, acts: [['Go to it', () => play(o)]] }; return say(); } S = s; if (S.done) said = null; else if (!S.v.includes(0)) full(); draw(); }), live.on('cafe:look', d => { if (d.id === id) { theirs = d.i < 0 ? null : d; draw(); } }), live.onHere(() => { bars(); }), () => live.send('cafe:look', { id, i: -1 })); look(cur); const again = setInterval(() => look(cur), 5000); offs.push(() => clearInterval(again)); }
    if (race) offs.push(store.on(K + 'race', r => { if (!r || r.id !== id) { said = { text: `${name(other)} has set a new race.`, acts: [['See it', menu]] }; return say(); } bars(); if (S.done) { said = null; say(); } }));
    stop = () => offs.forEach(f => f && f()); draw(); grid.focus({ preventScroll: true });
  }
  menu(); return () => { dead = true; stop(); };
}
