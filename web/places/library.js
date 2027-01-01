// The library: reading aloud for each other, and notes left in the margins of a book both are reading. Keys:
//   library:snd:ID:N        one piece of a recording, base64 text under 90 KB (N from 0). Written before library:rec:ID, so a recording is only on the shelf once it is whole.
//   library:rec:ID          { id, by, title, line, at, ms, mime, n (pieces), size (bytes as stored) }. Taken down: the key is removed first, then the pieces
//   library:book:ID         { id, title, by, unit: 'page' | 'chapter', from, at, done (ms or null) }
//   library:mark:ID:P       { n, at } how far P has read, written only by P
//   library:note:ID:NOTE    { id, from, n (page or chapter), at, opened (ms) }
//   library:noteword:ID:NOTE { w } folded words, fetched only when the note is opened
//   library:bell            { n, rec: { A: id, B: id }, note: { A: id, B: id } } the last thing left for each; changed through patch so that the other page looks again
//   mine library:at         { ID: seconds } where I stopped listening
// A note's seal is a rule this page keeps, not a lock.
import { record, pack, unpack, canRecord } from '../rooms/tape.js';
import { h, uid, fold, unfold, clock, dayYear, mmss, sheet, say, keeper, isFull } from '../rooms/bits.js';
const LONGEST = 30 * 60000, HUES = ['#c93a2a', '#1f6572', '#d99a2b', '#5d3059', '#3c7a5a', '#1d4a78', '#a8683c'];
const mb = n => n < 1e6 ? Math.max(1, Math.round(n / 1000)) + ' KB' : (n / 1e6).toFixed(1) + ' MB', hue = id => HUES[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
// A recording that is not on the shelf yet lives here, outside the place, so that walking out of the library does not lose it. Closing the tab would, so the browser asks first.
let loose = null; const guard = e => { e.preventDefault(); e.returnValue = ''; };
const hold = x => { loose = x; removeEventListener('beforeunload', guard); if (x) addEventListener('beforeunload', guard); };

export default { id: 'library', name: 'The library', line: 'Read to each other, or leave notes in the margins.', open(root, ctx) {
  const { me, other, names, store, now } = ctx, K = keeper(), stage = h('div', { cls: 'stage' }), el = h('div', { cls: 'p-library' }, stage); root.append(el);
  let tab = 'tapes', recs = [], books = [], notes = {}, bookId = null, gone = false, tape = null, asking = false, stopPlay = null; const rang = JSON.parse(JSON.stringify(store.get('library:bell') || {}));
  const fail = x => { console.warn(x); if (!gone) say(el, isFull(x) ? 'There’s no room left to save that.' : 'That did not save. Try again.'); };
  const all = async p => { const o = []; for (const k of await store.keys(p)) { const v = await store.get(k); if (v) o.push(v); } return o; };
  const ring = (kind, id) => store.patch('library:bell', b => ({ ...(b || {}), n: now(), ...(kind ? { [kind]: { ...(b?.[kind] || {}), [other]: id } } : {}) }));
  const mark = (id, p) => store.get(`library:mark:${id}:${p}`)?.n || 0;
  async function load() { const r = (await all('library:rec:')).filter(v => !v.gone).sort((a, b) => b.at - a.at), b = (await all('library:book:')).sort((a, c) => !!a.done - !!c.done || c.at - a.at), n = {}; for (const q of b) n[q.id] = await all(`library:note:${q.id}:`); recs = r; books = b; notes = n; }
  const btn = (t, f, cls = '') => h('button', { type: 'button', cls: 'btn ' + cls, onclick: f }, t);
  const field = (label, o, tag = 'input') => h('label', { cls: 'field' }, label, h(tag, tag === 'input' ? { type: 'text', ...o } : o));

  const back = `<svg class="wall" viewBox="0 0 1280 640" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="1280" height="640" fill="#285a41"/>${[0, 1].map(r => `<rect y="${108 + r * 96}" width="1280" height="12" fill="#6b4226"/>${Array.from({ length: 64 }, (_, i) => { const t = 46 + (i * 13 + r * 7) % 30, w = 13 + (i * 5) % 7; return (i * 7 + r) % 11 === 0 ? '' : `<path d="M${i * 20 + 1} ${108 + r * 96}v-${t}h${w}v${t}z" fill="${HUES[(i * 3 + r) % 7]}"/>${i % 3 ? '' : `<path d="M${i * 20 + 1} ${108 + r * 96 - t + 9}h${w}v5h-${w}z" fill="#fbdf9a"/>`}`; }).join('')}`).join('')}</svg>`;
  const spool = r => `<svg viewBox="0 0 120 84" aria-hidden="true"><rect width="120" height="84" rx="7" fill="${hue(r.id)}"/><rect x="10" y="9" width="100" height="26" rx="2" fill="#fff5e1"/><path d="M18 18h70M18 26h44" stroke="#9fb0b4" stroke-width="3"/><rect x="22" y="42" width="76" height="30" rx="15" fill="#14203a"/><circle cx="38" cy="57" r="10" fill="#fff5e1"/><circle cx="82" cy="57" r="10" fill="#fff5e1"/><circle cx="38" cy="57" r="4" fill="#14203a"/><circle cx="82" cy="57" r="4" fill="#14203a"/></svg>`;
  function show() {
    if (gone) return; stopPlay?.(); stopPlay = null; const foc = stage.contains(document.activeElement) ? document.activeElement.textContent : null, top = stage.querySelector('.floor')?.scrollTop || 0;
    const t = (id, n) => h('button', { cls: tab === id ? 'on' : '', 'aria-pressed': String(tab === id), onclick: () => { tab = id; bookId = null; show(); } }, n), book = bookId && books.find(b => b.id === bookId);
    stage.replaceChildren(h('div', { html: back }), h('div', { cls: 'front' }, h('header', {}, btn('Back to town', () => ctx.close(), 'alt'), h('h1', {}, 'The library')), h('nav', { 'aria-label': 'Library' }, t('tapes', 'Reading aloud'), t('books', 'Reading together')), h('div', { cls: 'floor' }, tab === 'tapes' ? tapes() : book ? openBook(book) : shelf())));
    stage.querySelector('.floor').scrollTop = top; if (foc) [...stage.querySelectorAll('button')].find(b => b.textContent === foc)?.focus({ preventScroll: true });
  }

  // ---------- reading aloud
  function tapes() {
    const size = recs.reduce((a, r) => a + (r.size || 0), 0);
    return h('div', { cls: 'wide' }, h('section', { cls: 'booth' }), recs.length ? h('ul', { cls: 'tapes' }, recs.map(r => h('li', {}, h('span', { cls: 'pic', html: spool(r) }), h('div', { cls: 'about' }, h('h2', {}, r.title), r.line ? h('p', {}, r.line) : null, h('p', { cls: 'quiet' }, `${names[r.by]}, ${dayYear(r.at)}. ${mmss(r.ms)}`)), h('div', { cls: 'row' }, btn('Listen', () => listen(r)), r.by === me ? btn('Take it down', () => drop(r), 'alt') : null)))) : h('div', { cls: 'none' }, h('h2', {}, 'Nothing on the shelf yet.'), h('p', {}, `A page, a poem, the back of a cereal box. Record it and ${names[other]} can listen whenever they like.`)),
      size ? h('p', { cls: 'quiet end' }, `All the recordings together take up ${mb(size)}.`) : null, (queueMicrotask(booth), null));
  }
  function booth() {
    const box = stage.querySelector('.booth'); if (!box) return;
    if (tape) return box.replaceChildren(h('span', { cls: 'lamp' + (tape.state === 'recording' ? ' lit' : '') }), h('strong', { cls: 'count', role: 'timer' }, mmss(tape.ms || 0)), h('span', { cls: 'state', role: 'status' }, tape.state === 'paused' ? 'Paused' : 'Recording'), h('div', { cls: 'row' }, btn(tape.state === 'paused' ? 'Carry on' : 'Pause', () => { tape.state === 'paused' ? tape.resume() : tape.pause(); booth(); box.querySelector('.btn').focus(); }, 'alt'), btn('Stop', () => tape.stop())));
    if (loose) return keepForm(box);
    box.replaceChildren(h('p', {}, asking ? 'Your browser is asking about the microphone.' : canRecord() ? `Half an hour at most. ${names[other]} hears nothing until you put it on the shelf.` : 'This browser can’t record here. Listening still works.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', disabled: !canRecord() || asking, onclick: start }, 'Record')));
  }
  async function start() {
    if (tape || asking) return; stopPlay?.(); asking = true; booth(); let t;
    try {
      t = await record({ onTick: ms => { if (!tape) return; tape.ms = ms; const c = stage.querySelector('.count'); if (c) c.textContent = mmss(ms); if (ms >= LONGEST) { tape.stop(); say(el, 'That’s half an hour, so it stopped there. It’s all kept.'); } }, onEnd: async () => { const q = await t.stop(); tape = null; ctx.sound?.duck?.(false); if (q.blob.size && q.ms > 300) { hold({ ...q, id: uid(now()), title: '', line: '' }); } if (!gone) { if (tab !== 'tapes') { tab = 'tapes'; show(); } else booth(); stage.querySelector('.booth input')?.focus(); } } });
    } catch (x) { asking = false; booth(); return say(el, x.name === 'NotAllowedError' ? 'The browser said no to the microphone. You can change that by the address bar.' : x.name === 'NotFoundError' ? 'No microphone found. Plug one in and press Record again.' : 'The microphone did not start. Something else may be using it.'); }
    asking = false; if (gone) return t.cancel(); tape = t; ctx.sound?.duck?.(true); booth(); stage.querySelectorAll('.booth .btn')[1]?.focus();
  }
  function keepForm(box) {
    const q = loose, title = h('input', { type: 'text', maxlength: 80, value: q.title, oninput: e => { q.title = e.target.value; } }), line = h('input', { type: 'text', maxlength: 200, value: q.line, oninput: e => { q.line = e.target.value; } }), go = h('button', { cls: 'btn', type: 'submit' }, 'Put it on the shelf');
    const url = URL.createObjectURL(q.blob), ext = q.mime.includes('mp4') ? 'm4a' : q.mime.includes('ogg') ? 'ogg' : 'webm';
    const note = h('p', { cls: 'quiet', role: 'status' }, `${mmss(q.ms)}, about ${mb(q.blob.size * 4 / 3)}. Not on the shelf yet.`);
    box.replaceChildren(h('form', { onsubmit: async e => { e.preventDefault(); if (!q.title.trim()) { title.focus(); return say(el, 'Give it a title first.'); } go.disabled = true; note.textContent = 'Putting it on the shelf.'; const r = await shelve(q); if (r === true) return; go.disabled = false; note.textContent = r; } },
      h('div', { cls: 'pair' }, h('label', { cls: 'field' }, 'What is it?', title), h('label', { cls: 'field' }, 'Anything to add', line)), note,
      h('div', { cls: 'row' }, go, btn('Hear it back', () => player(q.blob, q.ms, 'Your recording'), 'alt'), h('a', { cls: 'btn alt', href: url, download: (q.title.trim().replace(/[^\p{L}\p{N} -]/gu, '') || 'recording') + '.' + ext }, 'Save a copy'), btn('Throw it away', () => { const d = sheet(el, 'small', [h('h2', {}, 'Throw this recording away?'), h('p', {}, 'There’s no other copy.'), h('div', { cls: 'row' }, btn('Throw it away', () => { hold(null); d.close(); booth(); }), btn('Keep it', () => d.close(), 'alt'))], null, 'Throw it away'); }, 'alt'))));
  }
  // true when it is safely on the shelf, otherwise what to tell the person. Until then the recording stays in the booth.
  async function shelve(q) {
    const bits = await pack(q.blob), wrote = [];
    try {
      for (let i = 0; i < bits.length; i++) { const k = `library:snd:${q.id}:${i}`; wrote.push(k); await store.set(k, bits[i]); }
      await store.set('library:rec:' + q.id, { id: q.id, by: me, title: q.title.trim(), line: q.line.trim(), at: now(), ms: q.ms, mime: q.mime, n: bits.length, size: bits.reduce((a, s) => a + s.length, 0) });
    } catch (x) {
      console.warn(x); for (const k of wrote) try { await store.remove(k); } catch {} // leave no half recordings behind
      return isFull(x) ? `There’s no room on the shelf for this one (it needs ${mb(q.blob.size * 4 / 3)}). It’s still here: save a copy, or take an old recording down and try again.` : 'That did not reach the shelf. The recording is still here, so try again.';
    }
    hold(null); try { await ring('rec', q.id); } catch (x) { console.warn(x); } ctx.event('library.recorded', { by: me, ms: q.ms }); await load(); show(); if (!gone) say(el, 'It’s on the shelf.'); return true;
  }
  function drop(r) {
    const d = sheet(el, 'small', [h('h2', {}, 'Take this one down?'), h('p', {}, `“${r.title}” goes for both of you, for good.`), h('div', { cls: 'row' }, btn('Take it down', async () => { d.close(); try { await store.remove('library:rec:' + r.id); for (let i = 0; i < r.n; i++) await store.remove(`library:snd:${r.id}:${i}`); await ring(); } catch (x) { return fail(x); } await load(); show(); }), btn('Leave it up', () => d.close(), 'alt'))], null, 'Take it down');
  }
  async function listen(r) {
    const bits = []; for (let i = 0; i < r.n; i++) { const s = await store.get(`library:snd:${r.id}:${i}`); if (typeof s !== 'string') return say(el, 'Part of this recording is missing, so it can’t be played.'); bits.push(s); }
    if (gone) return; let blob; try { blob = unpack(bits, r.mime); } catch { return say(el, 'This recording is damaged, so it can’t be played.'); } player(blob, r.ms, r.title, r);
  }
  function player(blob, ms, title, r) {
    stopPlay?.(); const a = new Audio(), url = URL.createObjectURL(blob), places = () => store.mine.get('library:at') || {}, secs = ms / 1000; a.src = url;
    const keepAt = () => { if (!r) return; const t = a.currentTime, o = { ...places() }; if (t > 3 && t < secs - 3) o[r.id] = Math.floor(t); else delete o[r.id]; Promise.resolve(store.mine.set('library:at', o)).catch(() => {}); };
    const go = h('button', { cls: 'btn', onclick: () => a.paused ? a.play().catch(() => say(el, 'This browser can’t play that kind of recording.')) : a.pause() }, 'Play'), bar = h('input', { type: 'range', min: 0, max: Math.ceil(secs), step: 1, value: 0, 'aria-label': 'Where in the recording', oninput: () => { a.currentTime = +bar.value; } }), t = h('span', { cls: 'count' }, '');
    const tell = () => { const s = Math.min(a.currentTime, secs); if (document.activeElement !== bar || !bar.matches(':active')) bar.value = s; bar.setAttribute('aria-valuetext', mmss(s * 1000)); t.textContent = `${mmss(s * 1000)} of ${mmss(ms)}`; }, hop = s => () => { a.currentTime = Math.max(0, Math.min(secs, a.currentTime + s)); tell(); };
    a.ontimeupdate = tell; a.onplay = () => { go.textContent = 'Pause'; ctx.sound?.duck?.(true); }; a.onpause = a.onended = () => { go.textContent = 'Play'; ctx.sound?.duck?.(false); keepAt(); }; a.onerror = () => { if (!over) say(el, 'This browser can’t play that kind of recording.'); };
    let over = false; const end = () => { if (over) return; over = true; if (!a.paused) a.pause(); ctx.sound?.duck?.(false); a.onpause = null; a.removeAttribute('src'); URL.revokeObjectURL(url); };
    const was = r && places()[r.id]; if (was) a.currentTime = was;
    const d = sheet(el, 'small', [h('span', { cls: 'pic', html: spool(r || { id: 'mine' }) }), h('h2', {}, title), r?.line ? h('p', {}, r.line) : null, bar, t, h('div', { cls: 'row' }, btn('Back 15', hop(-15), 'alt'), go, btn('On 15', hop(15), 'alt'))], () => { keepAt(); end(); stopPlay = null; }, title); tell(); go.focus(); stopPlay = () => { end(); if (d.open) d.close(); };
  }

  // ---------- reading together
  const waitingFor = b => (notes[b.id] || []).filter(q => q.from === other && !q.opened && q.n <= mark(b.id, me));
  function shelf() {
    return h('div', { cls: 'wide' }, h('div', { cls: 'row centre' }, btn('Add a book', addBook)), books.length ? h('ul', { cls: 'books' }, books.map(b => { const n = waitingFor(b).length; return h('li', {}, h('button', { cls: 'book', onclick: () => { bookId = b.id; show(); } }, h('span', { cls: 'cover', style: `background:${hue(b.id)}` }, h('b', {}, b.title), h('i', {}, b.by || '')), h('span', {}, b.done ? 'Finished' : where(b)), n ? h('strong', {}, n === 1 ? 'A note to open' : `${n} notes to open`) : null)); })) :
      h('div', { cls: 'none' }, h('h2', {}, 'No book on the go.'), h('p', {}, 'Add one you’re both reading. You can each leave notes at a page, and they open when the other one gets there.')));
  }
  const spot = (b, n) => n ? `${b.unit} ${n}` : 'the start', where = b => { const a = mark(b.id, me), c = mark(b.id, other); return a === c ? `Both at ${spot(b, a)}` : `You’re at ${spot(b, a)}, ${names[other]} at ${spot(b, c)}`; };
  function addBook() {
    const t = h('input', { type: 'text', maxlength: 120 }), by = h('input', { type: 'text', maxlength: 80 }); let unit = 'page'; const u = (v, n, line) => h('label', { cls: 'pick' }, h('input', { type: 'radio', name: 'unit', checked: v === unit, onchange: () => { unit = v; } }), h('span', {}, h('strong', {}, n), line));
    const d = sheet(el, 'small', h('form', { onsubmit: async e => { e.preventDefault(); if (!t.value.trim()) { t.focus(); return say(el, 'It needs a title.'); } const id = uid(now()); try { await store.set('library:book:' + id, { id, title: t.value.trim(), by: by.value.trim(), unit, from: me, at: now(), done: null }); await ring(); } catch (x) { return fail(x); } d.close(); await load(); bookId = id; show(); } }, h('h2', {}, 'A book to read together'), h('label', { cls: 'field' }, 'Title', t), h('label', { cls: 'field' }, 'Who wrote it', by), h('fieldset', {}, h('legend', {}, 'Count in'), u('page', 'Pages', 'Best if you have the same edition.'), u('chapter', 'Chapters', 'Best if you don’t.')), h('button', { cls: 'btn', type: 'submit' }, 'Put it on the table')), null, 'Add a book'); t.focus();
  }
  function openBook(b) {
    const mine = mark(b.id, me), theirs = mark(b.id, other), list = (notes[b.id] || []).slice().sort((x, y) => x.n - y.n || x.at - y.at), ready = waitingFor(b), ahead = list.filter(q => q.from === other && !q.opened && q.n > mine), U = b.unit === 'page' ? 'Page' : 'Chapter';
    const at = h('input', { type: 'number', min: 0, max: 99999, value: mine || '', inputmode: 'numeric' }), n = h('input', { type: 'number', min: 1, max: 99999, inputmode: 'numeric', value: draft(b).n, oninput: () => { draft(b).n = n.value; hint(); } }), words = h('textarea', { rows: 3, maxlength: 6000, 'aria-label': 'Your note', placeholder: 'Your note', value: draft(b).t, oninput: () => { draft(b).t = words.value; } }), tip = h('p', { cls: 'quiet' });
    const hint = () => { const v = +n.value; tip.textContent = !v ? `It opens when ${names[other]} gets there. The seal is a promise this page keeps, not a lock.` : v <= theirs ? `${names[other]} is already at ${spot(b, theirs)}, so it can be opened straight away.` : `Sealed until ${names[other]} gets to ${spot(b, v)}.`; }; hint();
    const open = async q => { const t = now(), k = `library:note:${b.id}:${q.id}`; try { if (!q.opened && q.from !== me) { await store.patch(k, v => !v || v.opened ? v : { ...v, opened: t }); await ring(); } } catch (x) { return fail(x); } const w = await store.get(`library:noteword:${b.id}:${q.id}`); await load(); if (gone) return; show(); sheet(el, 'small note', [h('p', { cls: 'quiet' }, `${U} ${q.n}. ${names[q.from]}, ${dayYear(q.at)}`), h('blockquote', {}, w ? unfold(q.id, w.w) : 'The words in this note could not be found.')], null, 'A note'); };
    const pull = async q => { try { await store.remove(`library:note:${b.id}:${q.id}`); await store.remove(`library:noteword:${b.id}:${q.id}`); await ring(); } catch (x) { return fail(x); } await load(); show(); };
    return h('div', { cls: 'open' }, h('section', { cls: 'page left' }, h('div', { cls: 'title' }, h('button', { cls: 'link', onclick: () => { bookId = null; show(); } }, 'All books'), h('h2', {}, b.title), b.by ? h('p', { cls: 'quiet' }, b.by) : null),
      h('form', { cls: 'mark', onsubmit: async e => { e.preventDefault(); const v = Math.max(0, Math.min(99999, Math.round(+at.value) || 0)); try { await store.set(`library:mark:${b.id}:${me}`, { n: v, at: now() }); await ring(); } catch (x) { return fail(x); } const old = ready.length; await load(); show(); const c = waitingFor(b).length; say(el, c > old ? (c - old === 1 ? 'There’s a note for you here.' : `There are ${c - old} notes for you here.`) : 'Bookmark moved.'); } }, h('label', { cls: 'field' }, `I’ve got to ${b.unit}`, at), h('button', { cls: 'btn', type: 'submit' }, 'Move my bookmark')),
      h('p', {}, `${names[other]} is at ${spot(b, theirs)}.`), ahead.length ? h('p', {}, ahead.length === 1 ? `There’s a note waiting for you at ${spot(b, ahead[0].n)}.` : `${ahead.length} notes are waiting further on. The next is at ${spot(b, ahead[0].n)}.`) : null,
      h('button', { cls: 'link', onclick: async () => { const t = b.done ? null : now(); try { await store.patch('library:book:' + b.id, v => ({ ...(v || b), done: t })); await ring(); } catch (x) { return fail(x); } await load(); show(); } }, b.done ? 'Start reading it again' : 'We’ve finished this one')),
    h('section', { cls: 'page right' }, h('h3', {}, 'Leave a note'), h('form', { cls: 'leave', onsubmit: async e => { e.preventDefault(); const v = Math.round(+n.value), t = words.value.trim(); if (!t) { words.focus(); return say(el, 'The note is empty.'); } if (!(v > 0)) { n.focus(); return say(el, `Say which ${b.unit} it belongs to.`); } const id = draft(b).id ||= uid(now()); try { await store.set(`library:noteword:${b.id}:${id}`, { w: fold(id, t) }); await store.patch(`library:note:${b.id}:${id}`, q => q || { id, from: me, n: v, at: now() }); await ring('note', id); } catch (x) { return fail(x); } delete drafts[b.id]; ctx.event('library.note', { from: me }); await load(); show(); say(el, 'Tucked in.'); } }, words, h('div', { cls: 'row' }, h('label', { cls: 'field' }, U, n), h('button', { cls: 'btn', type: 'submit' }, 'Tuck it in')), tip),
      list.length ? h('ul', { cls: 'notes' }, list.filter(q => !ahead.includes(q)).map(q => h('li', {}, h('button', { cls: 'slip' + (ready.includes(q) ? ' ready' : ''), onclick: () => open(q) }, h('b', {}, `${U} ${q.n}`), h('span', {}, ready.includes(q) ? `From ${names[q.from]}. Open it` : q.from === me ? (q.opened ? `Yours. ${names[other]} has read it` : 'Yours. Still sealed') : `From ${names[q.from]}`)), q.from === me && !q.opened ? h('button', { cls: 'link', onclick: () => pull(q) }, 'Take it out') : null))) : null));
  }
  const drafts = {}, draft = b => drafts[b.id] ||= { t: '', n: '' };

  // ---------- news from the other side
  const busy = () => tape || asking || el.querySelector('dialog') || stage.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName); let late = false;
  const freshen = () => { if (gone) return; if (busy()) late = true; else { late = false; show(); } };
  K.add(store.on('library:bell', async b => {
    await load(); if (gone) return; freshen();
    for (const kind of ['rec', 'note']) { const id = b?.[kind]?.[me]; if (!id || id === rang[kind]?.[me]) continue; (rang[kind] ||= {})[me] = id; if (kind === 'rec') { const r = recs.find(q => q.id === id); if (r) say(el, `${names[r.by]} has put a recording on the shelf: ${r.title}.`); } else { const q = books.find(c => (notes[c.id] || []).some(v => v.id === id)); if (q) say(el, `${names[other]} has tucked a note into ${q.title}.`); } }
  }));
  K.every(700, () => { if (late) freshen(); });
  show(); load().then(show);
  return () => { gone = true; if (tape) tape.stop(); stopPlay?.(); K.stop(); el.remove(); };
} };
