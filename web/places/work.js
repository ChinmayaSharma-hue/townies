// The work station: two desks, one clock, a list each. Keys:
//   work:timer        { id, by, start (ms), work, rest (minutes), held (ms already run, when paused) } or null. Everything shown is worked out from this, so both pages agree.
//   work:list:P:DATE  { items: [ { id, t, done } ] } written only by P; the other can read it. DATE is P's own day.
//   work:call         { url, by, at } or null. https only, checked when it is saved and again before it is shown.
//   mine work:sound   { kind, vol, bell }
// live 'work:at' true or false: who is at their desk here.
import { view, sky } from '../rooms/views.js';
import { hum, HUMS } from '../rooms/hum.js';
import { h, uid, hourAt, myZone, day, dateKey, mmss, clock, sheet, say, keeper, pluck, isFull } from '../rooms/bits.js';
const LENGTHS = [[25, 5], [50, 10], [15, 3]], MIN = 60000;
export function safeLink(s) { try { const t = String(s || '').trim(), u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : 'https://' + t); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') && u.href.length < 2000 ? u : null; } catch { return null; } }
// Where a timer stands at time t: which round, working or resting, and how long is left.
export function at(v, t) { if (!v || !(v.work > 0) || !(v.rest > 0)) return null; const gone = Math.max(0, v.held ?? t - v.start), round = (v.work + v.rest) * MIN, n = Math.floor(gone / round), in_ = gone - n * round, rest = in_ >= v.work * MIN, len = (rest ? v.rest : v.work) * MIN, left = (rest ? round : v.work * MIN) - in_; return { round: n + 1, rest, left, part: 1 - left / len, held: v.held != null }; }

export default { id: 'work', name: 'The work station', line: 'Two desks, one clock, and nobody asking how it’s going.', open(root, ctx) {
  const { me, other, names, store, live, now } = ctx, K = keeper(), el = h('div', { cls: 'p-work' }); root.append(el);
  let seen = 0, playing = null, was = null, gone = false, lens = LENGTHS[0], today = dateKey(now()); const set = { kind: '', vol: .5, bell: true, ...(store.mine.get('work:sound') || {}) };
  const fail = x => { console.warn(x); if (!gone) say(el, isFull(x) ? 'There’s no room left to save that.' : 'That did not save. Try again.'); }, safely = f => async (...a) => { try { await f(...a); } catch (x) { fail(x); } };
  const zone = p => p === me ? myZone() : store.get(`house:${p}:front`)?.zone, here = p => p === me || now() - seen < 11000;
  const dayOf = p => { const z = zone(p); if (p === me || !z) return dateKey(now()); try { return new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now()); } catch { return dateKey(now()); } };
  const key = (p, d = dayOf(p)) => `work:list:${p}:${d}`, items = (p, d) => { const v = store.get(key(p, d)); return Array.isArray(v?.items) ? v.items : []; };
  const change = safely(f => store.patch(key(me), v => ({ items: f(Array.isArray(v?.items) ? v.items : []) })));

  // ---------- the scene
  const scene = h('div', { cls: 'scene' }), face = h('div', { cls: 'time', role: 'timer' }), word = h('p', { cls: 'word', 'aria-live': 'polite' }), ctl = h('div', { cls: 'row' }), cols = { [me]: h('section', { cls: 'list' }), [other]: h('section', { cls: 'list' }) }, mid = h('section', { cls: 'mid' }, face, word, ctl), low = h('div', { cls: 'low' });
  el.append(scene, h('button', { cls: 'btn alt home', onclick: () => ctx.close() }, 'Back to town'), h('div', { cls: 'desks' }, cols[me], mid, cols[other]), low);
  function draw() {
    const hour = hourAt(now(), myZone()), s = sky(hour), v = at(store.get('work:timer'), now()), ang = (v ? v.part : 0) * 359.9 * Math.PI / 180, lamp = (x, on, flip) => `<g transform="translate(${x} 0) scale(${flip} 1)">${on ? '<path d="M-46 166L-150 300H70L0 150z" fill="#fbdf9a" opacity=".28"/>' : ''}<path d="M60 296V214L-6 142" fill="none" stroke="#14203a" stroke-width="8" stroke-linejoin="round"/><rect x="34" y="290" width="52" height="10" rx="4" fill="#14203a"/><path d="M-54 172L-8 126 16 150 -18 190z" fill="${on ? '#c93a2a' : '#7c2016'}"/>${on ? '<circle cx="-34" cy="178" r="12" fill="#fff0c8"/>' : ''}</g>`;
    const desk = (x, p, flip) => `<g transform="translate(${x} 0)"><rect x="-190" y="298" width="380" height="18" fill="#a8683c"/><rect x="-190" y="298" width="380" height="7" fill="#c98d5d"/><rect x="-170" y="316" width="340" height="60" fill="#7d4a28"/>${lamp(flip * 110, here(p), flip)}<path d="M${flip * -70 - 62} 298l10-66h104l10 66z" fill="#14203a"/><path d="M${flip * -70 - 44} 290l7-50h74l7 50z" fill="${here(p) ? '#9ccbd3' : '#28455f'}"/><path d="M${flip * 30 - 14} 298v-26h28v26z" fill="${p === 'A' ? '#c93a2a' : '#2b7d8c'}"/><path d="M${flip * 30 + flip * 14} 278q${flip * 13} 0 ${flip * 13} 7t${flip * -13} 7" fill="none" stroke="${p === 'A' ? '#c93a2a' : '#2b7d8c'}" stroke-width="5"/></g>`;
    const win = x => `<rect x="${x - 130}" y="34" width="260" height="176" fill="#d8c197"/><svg x="${x - 120}" y="44" width="240" height="156" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">${view('line', hour)}</svg><path d="M${x} 44v156" stroke="#d8c197" stroke-width="8"/>`, X = 640 + 84 * Math.sin(ang), Y = 148 - 84 * Math.cos(ang);
    scene.innerHTML = `<svg viewBox="0 0 1280 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect x="-200" width="1680" height="340" fill="${s.lamps ? '#3b2c4c' : '#8c5a78'}"/><rect x="-200" y="236" width="1680" height="104" fill="${s.lamps ? '#2c2140' : '#5d3059'}"/>${win(240)}${win(1040)}
      <g transform="translate(51 60) scale(.92)"><path d="M632-70h16v110h-16z" fill="#14203a"/><circle cx="640" cy="148" r="112" fill="#14203a"/><circle cx="640" cy="148" r="100" fill="#fff5e1"/>${v ? `<path d="M640 148V64A84 84 0 ${v.part > .5 ? 1 : 0} 1 ${X} ${Y}z" fill="${v.rest ? '#93ab8c' : '#f2aaa2'}"/>` : ''}${Array.from({ length: 12 }, (_, i) => `<path d="M640 54v${i % 3 ? 9 : 16}" stroke="#14203a" stroke-width="${i % 3 ? 4 : 7}" transform="rotate(${i * 30} 640 148)"/>`).join('')}<path d="M640 148L${X} ${Y}" stroke="#c93a2a" stroke-width="7" stroke-linecap="round"/><circle cx="640" cy="148" r="10" fill="#14203a"/></g>${desk(240, me, -1)}${desk(1040, other, 1)}</svg>`;
  }

  // ---------- the clock
  const B = (t, f, alt) => h('button', { cls: 'btn' + (alt ? ' alt' : ''), onclick: f }, t);
  const begin = safely(async () => { const mine = { id: uid(now()), by: me, start: now(), work: lens[0], rest: lens[1] }; let got; await store.patch('work:timer', v => got = v || mine); if (got.id !== mine.id) say(el, `${names[got.by]} had already started it.`); else ctx.event('work.started', { by: me }); });
  // Each of these carries the moment it was pressed and the timer it was meant for, so running it twice, or after the other person did the same, changes nothing.
  const hold = safely(() => { const v = store.get('work:timer'), t = now(); return store.patch('work:timer', q => q && q.id === v.id && q.held == null ? { ...q, held: t - q.start } : q ?? null); });
  const carry = safely(() => { const v = store.get('work:timer'), t = now(); return store.patch('work:timer', q => q && q.id === v.id && q.held != null ? { ...q, start: t - q.held, held: null } : q ?? null); });
  const end = safely(() => { const v = store.get('work:timer'); return store.patch('work:timer', q => q && q.id !== v.id ? q : null); });
  function controls() {
    const v = store.get('work:timer');
    if (v) return ctl.replaceChildren(v.held != null ? B('Carry on', carry) : B('Pause', hold, 1), B('Stop', end, 1));
    const num = (i, label, max) => h('label', {}, label, h('input', { type: 'number', min: 1, max, value: lens[i], onchange: e => { lens = lens.slice(); lens[i] = Math.max(1, Math.min(max, Math.round(+e.target.value) || LENGTHS[0][i])); controls(); tick(); } }));
    ctl.replaceChildren(h('div', { cls: 'lens', role: 'group', 'aria-label': 'How long' }, LENGTHS.map(q => h('button', { 'aria-pressed': String(q[0] === lens[0] && q[1] === lens[1]), 'aria-label': `${q[0]} minutes of work, ${q[1]} of rest`, onclick: () => { lens = q; controls(); tick(); } }, q.join(' + ')))), h('div', { cls: 'own' }, num(0, 'Work', 180), num(1, 'Rest', 60), B('Start', begin)));
  }
  function tick() {
    const raw = store.get('work:timer'), v = at(raw, now()); face.textContent = v ? mmss(Math.ceil(v.left / 1000) * 1000) : mmss(lens[0] * MIN);
    const line = !v ? 'One clock for both of you' : v.held ? 'Paused' : (v.rest ? 'Rest' : 'Work') + `, round ${v.round}`; if (word.textContent !== line) word.textContent = line;
    const mark = v && !v.held ? raw.id + v.round + v.rest : null; if (mark && was && was !== mark && was.startsWith(raw.id)) { if (set.bell) pluck(v.rest ? [[7, 1], [4, 1], [0, 2]] : [[0, 1], [4, 1], [7, 2]], .3, 'sine', .2); ctx.event('work.round', { rest: v.rest, round: v.round }); } if (was !== mark) { was = mark; draw(); }
  }

  // ---------- the lists
  function list(p) {
    const box = cols[p], mine = p === me, a = items(p), z = zone(p), typed = box.querySelector('input[type=text]'), text = typed?.value || '', had = typed && document.activeElement === typed, foc = box.contains(document.activeElement) ? document.activeElement.dataset.f : null, top = box.querySelector('ul')?.scrollTop || 0;
    const row = i => h('li', {}, mine ? h('label', {}, h('input', { type: 'checkbox', checked: !!i.done, 'data-f': i.id, onchange: e => { const d = e.target.checked; change(v => v.map(q => q.id === i.id ? { ...q, done: d } : q)); } }), h('span', { cls: i.done ? 'done' : '' }, String(i.t))) : h('div', {}, h('span', { cls: 'tick' + (i.done ? ' yes' : ''), role: 'img', 'aria-label': i.done ? 'Done' : 'Not done' }), h('span', { cls: i.done ? 'done' : '' }, String(i.t))), mine ? h('button', { cls: 'drop', 'aria-label': 'Take off the list: ' + i.t, html: '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg>', onclick: () => change(v => v.filter(q => q.id !== i.id)) }) : null);
    const field = mine ? h('input', { type: 'text', maxlength: 160, 'aria-label': 'Add to your list', placeholder: 'Something to get done', value: text }) : null;
    const over = h('div');
    box.replaceChildren(h('h2', {}, mine ? 'Your list' : `${names[p]}’s list`), h('p', { cls: 'at' }, mine ? day(now()) + `. ${names[other]} can read it.` : (here(p) ? 'At their desk' : 'Not at their desk') + (z && clock(now(), z) !== clock(now(), myZone()) ? `. It’s ${clock(now(), z)} there.` : '.')),
      a.length ? h('ul', { tabindex: mine ? null : '0', 'aria-label': mine ? 'Your list' : `${names[p]}’s list` }, a.map(row)) : h('p', { cls: 'nothing' }, mine ? 'Nothing on it yet.' : 'Nothing on it today.'), over,
      mine ? h('form', { onsubmit: async e => { e.preventDefault(); const t = field.value.trim(); if (!t) return; if (items(me).length >= 60) return say(el, 'Sixty is enough for one day.'); const i = { id: uid(now()), t, done: false }; field.value = ''; await change(v => v.some(q => q.id === i.id) ? v : [...v, i]); } }, field, h('button', { cls: 'btn', type: 'submit' }, 'Add')) : '');
    const ul = box.querySelector('ul'); if (ul) ul.scrollTop = a.length > (box.n || 0) && box.n !== undefined ? 1e6 : top; box.n = a.length; if (had) { field.focus({ preventScroll: true }); } else if (foc) box.querySelector(`[data-f="${CSS.escape(foc)}"]`)?.focus({ preventScroll: true });
    if (mine) leftOver(over);
  }
  // Offers what was unfinished on the last day there was a list. Ids stay the same, so bringing things over twice adds nothing twice.
  async function leftOver(box) {
    const t = dayOf(me), last = (await store.keys(`work:list:${me}:`)).map(k => k.slice(-10)).filter(d => d < t && items(me, d).length).sort().pop(); if (!last || gone) return;
    const have = new Set(items(me).map(i => i.id)), left = items(me, last).filter(i => !i.done && !i.over && !have.has(i.id)); if (!left.length) return;
    box.replaceChildren(h('button', { cls: 'link', onclick: safely(async () => { await change(v => [...v, ...left.filter(i => !v.some(q => q.id === i.id))].slice(0, 60)); const took = new Set(items(me).map(i => i.id)); await store.patch(key(me, last), v => ({ items: (v?.items || []).map(i => took.has(i.id) ? { ...i, over: true } : i) })); list(me); }) }, `Bring over ${left.length} unfinished from ${day(new Date(last + 'T12:00').getTime())}`));
  }

  // ---------- the call and the sounds
  function bar() {
    const c = store.get('work:call'), u = safeLink(c?.url), vol = h('input', { type: 'range', min: 0, max: 1, step: .05, value: set.vol, 'aria-label': 'How loud', oninput: e => { set.vol = +e.target.value; playing?.volume(set.vol); }, onchange: keep });
    low.replaceChildren(h('div', { cls: 'call' }, u ? h('a', { cls: 'btn', href: u.href, target: '_blank', rel: 'noopener noreferrer' }, 'Join the call') : null, u ? h('span', { cls: 'on' }, u.hostname) : null, h('button', { cls: u ? 'link' : 'btn alt', onclick: link }, u ? 'Change' : 'Add a call link')),
      h('div', { cls: 'hums', role: 'group', 'aria-label': 'Background sound, only for you' }, h('span', {}, 'Just for you:'), Object.entries(HUMS).map(([k, n]) => h('button', { 'aria-pressed': String(!!playing && set.kind === k), onclick: () => { const same = playing && set.kind === k; quiet(); if (!same) { set.kind = k; playing = hum(k, set.vol); ctx.sound?.duck?.(true); } keep(); bar(); low.querySelectorAll('.hums button')[Object.keys(HUMS).indexOf(k)].focus(); } }, n)), vol,
        h('label', { cls: 'bell' }, h('input', { type: 'checkbox', checked: set.bell, onchange: e => { set.bell = e.target.checked; keep(); } }), 'Chime')));
  }
  function quiet() { if (playing) { playing.stop(); playing = null; ctx.sound?.duck?.(false); } }
  const keep = safely(() => store.mine.set('work:sound', { ...set }));
  function link() {
    const c = store.get('work:call'), box = h('input', { type: 'url', 'aria-label': 'Call link', value: safeLink(c?.url)?.href || '', placeholder: 'https://', spellcheck: 'false', autocomplete: 'off' });
    const d = sheet(el, 'link-box', h('form', { onsubmit: async e => { e.preventDefault(); const u = safeLink(box.value); if (!u) { box.focus(); return say(el, 'That needs to be a full link that starts with https.'); } try { await store.set('work:call', { url: u.href, by: me, at: now() }); d.close(); } catch (x) { fail(x); } } }, h('h2', {}, 'A link to your call'), h('p', {}, `Paste the link from whatever you two call on. ${names[other]} will see it here too.`), box, h('div', { cls: 'row' }, h('button', { cls: 'btn', type: 'submit' }, 'Keep it'), c ? h('button', { cls: 'btn alt', type: 'button', onclick: safely(async () => { await store.set('work:call', null); d.close(); }) }, 'Remove it') : null)), null, 'A link to your call'); box.focus();
  }

  // ---------- keeping up
  const timer = () => { if (ctl.contains(document.activeElement)) { controls(); ctl.querySelector('.btn')?.focus({ preventScroll: true }); } else controls(); tick(); draw(); };
  K.add(store.on('work:timer', timer)); K.add(store.on('work:call', bar)); let offs = [];
  const watch = () => { offs.forEach(f => f()); offs = [me, other].map(p => store.on(key(p), () => list(p))); }; watch(); K.add(() => offs.forEach(f => f()));
  let inNow = here(other), minute = clock(now()), theirs = dayOf(other); const look = () => { const q = here(other); if (q !== inNow) { inNow = q; draw(); list(other); } };
  K.add(live.on('work:at', w => { const first = !here(other); seen = w ? now() : 0; look(); if (w && first) live.send('work:at', true); }));
  K.every(4000, () => { live.send('work:at', true); look(); }); live.send('work:at', true); K.add(() => live.send('work:at', false));
  let n = 0; K.every(250, () => { tick(); if (++n % 20 === 0) draw(); const m = clock(now()); if (m === minute) return; minute = m; if (dateKey(now()) !== today || dayOf(other) !== theirs) { today = dateKey(now()); theirs = dayOf(other); watch(); list(me); } list(other); });
  draw(); controls(); tick(); list(me); list(other); bar();
  return () => { gone = true; quiet(); K.stop(); el.remove(); };
} };
