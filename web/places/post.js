// The post office. Letters that open at once, on a date, or when the reader says the occasion has come. Keys:
//   post:env:ID    { id, from, to, at, kind: 'now' | 'date' | 'when', opens (ms, for 'date'), when (words, for 'when'), wax, opened (ms) }  or { id, back: ms } once taken back
//   post:words:ID  { w } the words, folded (see fold in rooms/bits.js). Written before the envelope, and fetched only when a letter is opened.
//   post:bell      { A: last letter id sent to A, B: ..., n } changed through patch whenever anything happens, so that the other page looks again
//   mine post:drafts [ { id, at, first } ] and mine post:draft:ID { id, text, kind, date, time, when, wax }, or null once posted
// A seal is a rule this page keeps, not a lock: both browsers can reach the stored words, and a changed computer clock fools a date. The page says so.
import { colour, COLOURS } from '../rooms/things.js';
import { sky, view } from '../rooms/views.js';
import { h, uid, fold, unfold, clock, hourAt, myZone, day, dayYear, dateKey, sheet, say, keeper, momentIn, isFull } from '../rooms/bits.js';

const WAX = ['red', 'teal', 'mustard', 'plum', 'leaf', 'night'];
const WHENS = ['you can’t sleep', 'it has been a long day', 'you need something to laugh at', 'we have just said goodbye'];
const LONG = 20000;
// For the map: how many letters this player could open now.
export async function waiting(store, me, t) { let n = 0; for (const k of await store.keys('post:env:')) { const v = await store.get(k); if (v && v.to === me && !v.back && !v.opened && !(v.kind === 'date' && v.opens > t)) n++; } return n; }

export default { id: 'post', name: 'The post office', line: 'Letters for now, for later, and for when they’re needed.', open(root, ctx) {
  const { me, other, names, store, now } = ctx, K = keeper(), stage = h('div', { cls: 'stage' }), el = h('div', { cls: 'p-post' }, stage); root.append(el);
  let tab = 'in', list = [], draft = null, saveT = 0, gone = false, rang = store.get('post:bell')?.[me], ripe = '';
  const zoneOf = p => p === me ? myZone() : store.get(`house:${p}:front`)?.zone;
  const shut = v => v.kind === 'date' && v.opens > now(), fresh = v => v.to === me && !v.opened && !shut(v);
  const ring = to => store.patch('post:bell', b => ({ ...(b || {}), ...to, n: now() }));
  const drafts = () => store.mine.get('post:drafts') || [];
  const whenLine = v => v.kind === 'date' ? (shut(v) ? 'Opens ' + dayYear(v.opens) + ', ' + clock(v.opens) : 'Ready since ' + dayYear(v.opens)) : v.kind === 'when' ? 'Open when ' + v.when : 'Ready to open';

  async function load() {
    const a = []; for (const k of await store.keys('post:env:')) { const v = await store.get(k); if (v && v.id && !v.back) a.push(v); }
    list = a.sort((x, y) => y.at - x.at); ripe = list.filter(fresh).map(v => v.id).join();
  }
  function envelope(v) {
    const w = colour(WAX.includes(v.wax) ? v.wax : 'red'), open = !!v.opened;
    return `<svg viewBox="0 0 220 146" aria-hidden="true">${open ? '<path d="M6 42L110 -2 214 42z" fill="#d8c197"/><path d="M22 20h176v60H22z" fill="#fffaf0"/><path d="M36 34h118M36 46h140" stroke="#9fb0b4" stroke-width="3"/>' : ''}<rect x="6" y="38" width="208" height="104" rx="3" fill="#f3e3c3"/><path d="M6 142L92 84h36l86 58z" fill="#e4d0a4"/><path d="M6 40L92 92 6 142zM214 40L128 92 214 142z" fill="#ead9b4"/>${open ? '' : `<path d="M6 38L110 104 214 38z" fill="#d8c197"/><path d="M6 38h208l-8 6H14z" fill="#f9edd2"/><circle cx="110" cy="96" r="19" fill="${w.d}"/><circle cx="109" cy="94" r="17" fill="${w.m}"/><path d="M101 89h17v12h-17zl8.500 7 8.500-7" fill="none" stroke="${w.l}" stroke-width="2.500"/>`}</svg>`;
  }
  function wall() {
    const hour = hourAt(now(), myZone()), lit = sky(hour).lamps, holes = Array.from({ length: 36 }, (_, i) => { const x = 818 + (i % 6) * 72, y = 40 + Math.floor(i / 6) * 60; return `<rect x="${x}" y="${y}" width="64" height="52" fill="#4b2d19"/>${(i * 7) % 5 < 2 ? `<path d="M${x + 10} ${y + 52}v-34l9-3v37zM${x + 23} ${y + 52}v-${26 + i % 9}h8v${26 + i % 9}z" fill="#f3e3c3"/><path d="M${x + 34} ${y + 52}l4-32 8 1-3 31z" fill="${['#9ccbd3', '#f2aaa2', '#fbdf9a'][i % 3]}"/>` : ''}`; }).join('');
    return `<svg class="wall" viewBox="0 0 1280 640" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="1280" height="640" fill="#1f5560"/><path d="M0 0h1280v24H0z" fill="#174450"/><rect x="800" y="24" width="452" height="384" fill="#7d4a28"/>${holes}
      <rect x="64" y="52" width="236" height="230" fill="#f3e3c3"/><svg x="76" y="64" width="212" height="206" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">${view('line', hour)}</svg><path d="M182 64v206M76 167h212" stroke="#f3e3c3" stroke-width="8"/>
      <path d="M560 0v58" stroke="#14203a" stroke-width="5"/>${lit ? '<path d="M510 96h100l90 544H420z" fill="#fbdf9a" opacity=".1"/>' : ''}<path d="M510 96q0-42 50-42t50 42z" fill="#c93a2a"/><path d="M536 96h48q-4 18-24 18t-24-18z" fill="${lit ? '#fbdf9a' : '#c6e4e8'}"/></svg>`;
  }
  const head = (title, left, ...right) => h('header', {}, left, h('h1', {}, title), h('span', { cls: 'gap' }), right);

  function show() {
    if (gone) return; draft = null; const mineIn = list.filter(v => v.to === me), sent = list.filter(v => v.from === me), dr = drafts(), n = mineIn.filter(fresh).length;
    const rows = tab === 'in' ? mineIn.slice().sort((a, b) => (fresh(b) - fresh(a)) || (!!a.opened - !!b.opened) || b.at - a.at) : sent;
    const t = (id, name, k) => h('button', { cls: tab === id ? 'on' : '', 'aria-pressed': String(tab === id), onclick: () => { tab = id; show(); } }, name + (k ? ` (${k})` : ''));
    const empty = { in: [`Nothing from ${names[other]} yet.`, 'Letters wait here until you want them.'], out: ['You haven’t posted anything yet.', 'The pen on the counter works, which is rare for a post office.'], drafts: ['No drafts.', 'Anything you start and don’t post is kept here, on your side only.'] }[tab];
    const cards = tab === 'drafts' ? dr.map(d => h('li', {}, h('button', { cls: 'env', onclick: () => write(d.id) }, h('span', { cls: 'pic', html: '<svg viewBox="0 0 220 146" aria-hidden="true"><path d="M34 12h150v130H34z" fill="#fffaf0"/><path d="M52 38h112M52 58h96M52 78h108M52 98h50" stroke="#9fb0b4" stroke-width="4"/><path d="M196 20l12 8-62 92-17 9 4-19z" fill="#c93a2a"/></svg>' }), h('strong', {}, d.first || 'A blank page'), h('span', {}, 'Last touched ' + day(d.at))))) :
      rows.map(v => h('li', {}, h('button', { cls: 'env' + (fresh(v) ? ' fresh' : ''), onclick: () => tab === 'in' ? take(v) : sentOne(v) }, h('span', { cls: 'pic', html: envelope(v) }), h('strong', {}, v.opened ? 'Opened ' + dayYear(v.opened) : tab === 'out' && v.kind === 'now' ? 'Not opened yet' : whenLine(v)), h('span', {}, 'Posted ' + dayYear(v.at)))));
    const old = stage.querySelector('.shelf')?.scrollTop || 0, foc = stage.contains(document.activeElement) ? document.activeElement.textContent : null;
    stage.replaceChildren(h('div', { html: wall() }), h('div', { cls: 'front' }, head('The post office', h('button', { cls: 'btn alt', onclick: () => ctx.close() }, 'Back to town'), h('button', { cls: 'btn', onclick: () => write() }, 'Write a letter')),
      h('nav', { 'aria-label': 'Letters' }, t('in', 'For you', n), t('out', 'Sent'), t('drafts', 'Drafts', dr.length)),
      h('div', { cls: 'shelf' }, cards.length ? h('ul', {}, cards) : h('div', { cls: 'none' }, h('h2', {}, empty[0]), h('p', {}, empty[1])))));
    stage.querySelector('.shelf').scrollTop = old; if (foc) [...stage.querySelectorAll('button')].find(b => b.textContent === foc)?.focus({ preventScroll: true });
  }

  // ---------- opening
  function take(v) {
    if (v.opened) return read(v);
    if (shut(v)) return sheet(el, 'small', [h('div', { cls: 'pic', html: envelope(v) }), h('h2', {}, 'Not yet'), h('p', {}, `${names[v.from]} sealed this until ${day(v.opens)} at ${clock(v.opens)}, your time.`), h('p', { cls: 'quiet' }, 'The seal is a promise this page keeps, not a lock.')], null, 'A sealed letter');
    if (v.kind !== 'when') return open(v);
    const d = sheet(el, 'small', [h('div', { cls: 'pic', html: envelope(v) }), h('h2', {}, `Open when ${v.when}`), h('p', {}, 'You’re the judge of that. Once the seal is broken it stays broken.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => { d.close(); open(v); } }, 'It’s time'), h('button', { cls: 'btn alt', onclick: () => d.close() }, 'Not yet'))], null, 'A sealed letter');
  }
  async function open(v) {
    const q = await store.get('post:words:' + v.id), t = now(); let got = null;
    try { await store.patch('post:env:' + v.id, e => got = !e || e.back ? e || { id: v.id, back: t } : e.opened ? e : { ...e, opened: t }); await ring({}); } catch (x) { return fail(x); }
    await load(); if (gone) return; show(); if (got.back) return say(el, 'That letter has been taken back.'); ctx.event('post.opened', { by: me }); read(got, q, true);
  }
  async function read(v, q, first) {
    q ||= await store.get('post:words:' + v.id); if (gone) return; const text = q ? unfold(v.id, q.w) : '';
    const d = sheet(el, 'letter' + (first ? ' first' : ''), [h('p', { cls: 'quiet' }, `${dayYear(v.at)}, ${clock(v.at)}` + (v.kind === 'when' ? `. For when ${v.when}.` : '')), h('div', { cls: 'words', tabindex: '0' }, text || 'The words in this one could not be found.'), h('p', { cls: 'sign' }, names[v.from]),
      v.to === me ? h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => { d.close(); write(); } }, 'Write back')) : null], null, 'A letter from ' + names[v.from]);
    d.querySelector('.words').focus({ preventScroll: true }); d.scrollTop = 0;
  }
  function sentOne(v) {
    if (v.opened) return read(v);
    const d = sheet(el, 'small', [h('div', { cls: 'pic', html: envelope(v) }), h('h2', {}, v.kind === 'now' ? 'Waiting to be opened' : whenLine(v)), h('p', {}, `Posted ${dayYear(v.at)}. ${names[other]}’s page shows the envelope, but not the words.`),
      h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: () => { d.close(); read(v); } }, 'Read it over'), h('button', { cls: 'btn alt', onclick: () => { d.close(); takeBack(v); } }, 'Take it back'))], null, 'A letter you sent');
  }
  async function takeBack(v) {
    const q = await store.get('post:words:' + v.id), t = now(); let got = null;
    try { if (q) await putDraft({ id: uid(now()), text: unfold(v.id, q.w), kind: v.kind, when: v.when || '', date: v.opens ? dateKey(v.opens) : '', time: v.opens ? clock(v.opens) : '08:00', wax: v.wax, myTime: true });
      await store.patch('post:env:' + v.id, e => got = e?.opened ? e : { id: v.id, back: e?.back || t }); if (got.back) await store.remove('post:words:' + v.id); await ring({}); } catch (x) { return fail(x); }
    await load(); if (gone) return; if (got.back) tab = 'drafts'; show(); say(el, got.back ? 'Back in your drafts.' : `Too late: ${names[other]} has just opened it. There’s a copy in your drafts.`);
  }
  const fail = x => { console.warn(x); if (!gone) say(el, isFull(x) ? 'There’s no room left to save that. Copy your words somewhere safe before you leave this page.' : 'That did not save. Nothing is lost yet, so try again.'); };

  // ---------- writing
  async function putDraft(d) { await store.mine.set('post:draft:' + d.id, d); const first = d.text.trim().split('\n')[0].slice(0, 46); await store.mine.set('post:drafts', [{ id: d.id, at: now(), first }, ...drafts().filter(x => x.id !== d.id)]); }
  async function dropDraft(id) { await store.mine.set('post:drafts', drafts().filter(x => x.id !== id)); await store.mine.set('post:draft:' + id, null); }
  async function keep() { clearTimeout(saveT); saveT = 0; const d = draft; if (!d || !d.text.trim() && !drafts().some(x => x.id === d.id)) return true; try { await putDraft(d); return true; } catch (x) { fail(x); return false; } }
  function write(id) {
    const d = draft = { id: uid(now()), text: '', kind: 'now', date: '', time: '08:00', when: '', wax: WAX[Math.floor(Math.random() * WAX.length)], ...(id && store.mine.get('post:draft:' + id) || {}) };
    // Times are meant as the reader's own, if their house has told us their zone. A letter taken back keeps the writer's clock, so its moment does not move.
    const tz = () => d.myTime ? myZone() : zoneOf(other) || myZone(), touch = () => { clearTimeout(saveT); saveT = setTimeout(async () => { if (await keep() && draft === d) kept.textContent = d.text.trim() ? 'Kept in your drafts.' : ''; }, 500); };
    const kept = h('p', { cls: 'quiet kept', role: 'status' }), paper = h('textarea', { 'aria-label': 'Your letter', maxlength: LONG, placeholder: `Dear ${names[other]},`, value: d.text, oninput: () => { d.text = paper.value; kept.textContent = ''; touch(); } }), more = h('div', { cls: 'more' }), go = h('button', { cls: 'btn', onclick: send }, 'Seal it and post it');
    const moment = () => d.date && d.time ? momentIn(d.date, d.time, tz()) : 0;
    const choose = (k, name, line) => h('label', { cls: 'pick' }, h('input', { type: 'radio', name: 'kind', checked: d.kind === k, onchange: () => { d.kind = k; extra(); touch(); } }), h('span', {}, h('strong', {}, name), line));
    function extra() {
      if (d.kind === 'date') {
        const line = h('p', { cls: 'quiet' }), tell = () => { const t = moment(), far = !d.myTime && zoneOf(other) && clock(t, zoneOf(other)) !== clock(t, myZone()); line.textContent = !t ? '' : t <= now() ? 'That has already been, so it could be opened straight away.' : far ? `${d.time} where ${names[other]} is. For you that’s ${day(t)}, ${clock(t)}.` : `${day(t)}, ${clock(t)}.`; };
        const box = (type, label, k) => h('input', { type, 'aria-label': label, value: d[k], min: type === 'date' ? dateKey(now()) : null, oninput: e => { d[k] = e.target.value; tell(); touch(); } });
        more.replaceChildren(h('div', { cls: 'two' }, box('date', 'Opens on', 'date'), box('time', 'Opens at', 'time')), line); tell();
      } else if (d.kind === 'when') {
        const box = h('input', { type: 'text', maxlength: 90, value: d.when, placeholder: 'you can’t sleep', oninput: e => { d.when = e.target.value; touch(); } });
        more.replaceChildren(h('label', { cls: 'when' }, 'Open when', box), h('div', { cls: 'hints' }, WHENS.map(w => h('button', { type: 'button', onclick: () => { d.when = box.value = w; touch(); } }, w))));
      } else more.replaceChildren();
    }
    extra();
    const wax = h('div', { cls: 'wax', role: 'group', 'aria-label': 'Sealing wax' }, WAX.map(w => h('button', { type: 'button', 'aria-label': COLOURS[w][0] + ' wax', title: COLOURS[w][0], 'aria-pressed': String(w === d.wax), style: `background:${colour(w).m}`, onclick: e => { d.wax = w; wax.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); touch(); } })));
    stage.replaceChildren(h('div', { cls: 'desk' }, head('To ' + names[other], h('button', { cls: 'btn alt', onclick: async () => { if (!await keep()) return; if (d.text.trim()) tab = 'drafts'; show(); } }, 'Put the pen down')),
      h('div', { cls: 'sheet' }, paper), h('div', { cls: 'side' }, h('fieldset', {}, h('legend', {}, 'When can they open it?'), choose('now', 'As soon as they like', 'It’s ready when it lands.'), choose('date', 'On a date', 'Shut until then.'), choose('when', 'On an occasion', 'They decide when it has come.')), more, wax,
        h('div', { cls: 'row' }, go, id ? h('button', { cls: 'btn alt', onclick: bin }, 'Throw it away') : null), kept, h('p', { cls: 'quiet' }, 'The seal is a promise this page keeps, not a lock.'))));
    paper.focus();
    function bin() { const q = sheet(el, 'small', [h('h2', {}, 'Throw this draft away?'), h('p', {}, 'It can’t be fished out again.'), h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: async () => { q.close(); clearTimeout(saveT); saveT = 0; try { await dropDraft(d.id); } catch (x) { return fail(x); } show(); } }, 'Throw it away'), h('button', { cls: 'btn alt', onclick: () => q.close() }, 'Keep it'))], null, 'Throw the draft away'); }
    async function send() {
      if (!d.text.trim()) { paper.focus(); return say(el, 'There’s nothing on the page yet.'); }
      if (d.kind === 'date' && !moment()) { more.querySelector('input').focus(); return say(el, 'Pick the day it opens.'); }
      if (d.kind === 'when' && !d.when.trim()) { more.querySelector('input').focus(); return say(el, 'Say what it’s for, so they know when.'); }
      const w = fold(d.id, d.text); if (w.length > 98000) return say(el, 'That’s too long for one envelope. Split it into two letters.');
      go.disabled = true; clearTimeout(saveT); saveT = 0; const env = { id: d.id, from: me, to: other, at: now(), kind: d.kind, wax: d.wax }; if (d.kind === 'date') env.opens = moment(); if (d.kind === 'when') env.when = d.when.trim();
      // The draft goes last. If anything fails before that it is still there, and posting it again writes the same letter, not a second one.
      try { await store.set('post:words:' + d.id, { w }); await store.patch('post:env:' + d.id, v => v || env); await ring({ [other]: d.id }); } catch (x) { go.disabled = false; return fail(x); }
      try { await dropDraft(d.id); } catch (x) { console.warn(x); }
      ctx.event('post.sent', { from: me, to: other, kind: d.kind }); tab = 'out'; await load(); if (gone) return; show(); say(el, 'Posted.');
    }
  }

  // ---------- news from the other side
  const again = async () => { await load(); if (!gone && !draft) show(); };
  K.add(store.on('post:bell', async b => { const id = b?.[me]; await again(); if (gone || !id || id === rang) return; rang = id; const v = list.find(x => x.id === id); if (v) say(el, `A letter from ${names[v.from]} has just come in` + (shut(v) ? `. It opens ${day(v.opens)}.` : '.')); }));
  K.every(5000, () => { const r = list.filter(fresh).map(v => v.id).join(); if (r === ripe) return; ripe = r; if (!draft) show(); say(el, 'A letter has just become ready to open.'); });
  show(); again();
  return () => { if (draft && saveT) keep(); gone = true; clearTimeout(saveT); K.stop(); el.remove(); };
} };
