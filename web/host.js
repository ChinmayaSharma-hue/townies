// The host page: opens places, shows the month, and notices when both plans are in. See docs/HOST.md.
import { makeTown } from '/web/town.js';
import { month as storyMonth, count as storyCount } from '/web/story/story-view.js'; import { newest } from '/web/story/gazette-view.js'; import { waiting as letters } from '/web/places/post.js';
const q = new URLSearchParams(location.search), $ = s => document.querySelector(s), placeBox = $('#place'), bars = $('#bars'), over = $('#over');
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter(k => k != null)); return e; };
const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'];
const PLACES = [['desk', 'Your desk'], ['council', 'Town hall'], ['floor', 'Exchange'], ['gazette', 'Gazette'], ['cafe', 'Cafe'], ['theatre', 'Theatre'], ['house', 'Houses'], ['post', 'Post office'], ['library', 'Library'], ['work', 'Work station']];
const HOME = 'town3d';   // the main view. 'map' is the flat one, for computers that cannot draw 3D
// server/home.py writes who is signed in on the page. Without it this is the version for one computer.
const online = document.documentElement.dataset.me, me = (online || q.get('me')) === 'B' ? 'B' : 'A', other = me === 'A' ? 'B' : 'A';
if (!online && !q.get('me')) chooseSeat(); else run(online ? await (await import('/web/store-online.js')).onlineStore() : { ...(await import('/web/store-local.js')).localStore(me), now: () => Date.now() });

function chooseSeat() {
  const go = who => { q.set('me', who); location.search = q; };
  over.replaceChildren(h('div', { className: 'h-over' }, h('div', { className: 'h-card' }, h('h1', { textContent: 'Who is this?' }), h('p', { textContent: 'This is the version for one computer. Open the page twice, in two tabs, and pick a different player in each.' }),
    h('div', { className: 'row' }, h('button', { className: 'btn', textContent: 'First player', onclick: () => go('A') }), h('button', { className: 'btn alt', textContent: 'Second player', onclick: () => go('B') })))));
}
function run({ store, live, now }) {
  const names = () => ({ A: 'Player A', B: 'Player B', ...(store.get('names') || {}) });
  let shut = null, here = '', turn = 0;
  const ctx = window.ctx = { me, other, get names() { return names(); }, store, live, sound: null, now, close: () => ctx.go(HOME), go: id => { if (location.hash === '#' + id) open(id); else location.hash = id; },
    event: (type, data) => store.patch('town:events', a => [...(a || []).slice(-199), { id: me + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type, data, by: me, t: town.month }]) };
  const town = ctx.town = makeTown(ctx);

  async function open(id) {
    if (!/^[a-z0-9]+$/.test(id)) id = HOME;
    const n = ++turn; countMail(); try { shut?.(); } catch (e) { console.error(e); } shut = null; here = id; placeBox.replaceChildren(); placeBox.scrollTop = 0; drawBars();
    if (!document.getElementById('css-' + id)) await new Promise(r => { const l = h('link', { rel: 'stylesheet', id: 'css-' + id, href: `/web/places/${id}.css` }); l.onload = l.onerror = r; document.head.append(l); });
    try { const m = await import(`/web/places/${id}.js`); if (n !== turn) return; shut = m.default.open(placeBox, ctx); }
    catch (e) { if (n !== turn) return; console.error(e); placeBox.replaceChildren(h('div', { className: 'h-over' }, h('div', { className: 'h-card' }, h('h2', { textContent: 'This place is not open yet' }), h('p', { textContent: 'It is still being built, or something in it broke.' }), h('button', { className: 'btn', textContent: 'Back to town', onclick: () => ctx.go('map') })))); }
  }
  const openNow = id => id === 'floor' ? !!town.E.exchange.isOpen(town.S) : true;
  function drawBars() {
    if (here !== HOME && here !== 'map' || !town.started()) return bars.replaceChildren();
    const S = town.S, l = town.locked(), n = names(), st = S.stats[S.stats.length - 1];
    const wait = l[me] ? (solo() ? 'Running the month' : `You are ready. Waiting for ${n[other]}.`) : l[other] ? `${n[other]} is ready and waiting for you.` : 'Nobody is ready yet. Plan at your desk.';
    bars.replaceChildren(
      h('div', { className: 'h-top' }, h('h1', { textContent: store.get('town:name') || 'A town with no name' }), h('div', { className: 'facts' }, h('span', { textContent: `Planning ${MONTHS[S.t % 12]}, year ${Math.floor(S.t / 12) + 1}` }), h('span', { textContent: `${S.hh.length} households` }), st ? h('span', { textContent: `${(st.unemployment * 100).toFixed(0)}% out of work` }) : null), h('p', { role: 'status', textContent: wait })),
      h('nav', { className: 'h-bot' }, [...PLACES, here === 'map' ? [HOME, 'See it in 3D'] : ['map', 'Flat map']].filter(([id]) => openNow(id)).map(([id, name]) => h('button', { textContent: badge(id, name), className: id === 'desk' ? 'main' : '', onclick: () => ctx.go(id) }))));
  }
  // A new town begins with the first evening, until the town has a name.
  const entry = () => town.started() && !store.get('town:name') && !store.get('first:done') ? 'first' : HOME;
  const waiting = () => { try { return storyCount(ctx) || 0; } catch (e) { console.error(e); return 0; } };
  let mail = 0; const countMail = async () => { try { const n = await letters(store, me, ctx.now()); if (n !== mail) { mail = n; drawBars(); } } catch (e) { console.error(e); } };
  const badge = (id, name) => { const n = id === 'gazette' ? waiting() : id === 'post' ? mail : 0; return n ? `${name} (${n} new)` : name; };
  const solo = () => !!store.get('town:solo');
  function begin() {
    const a = h('input', { maxLength: 24, autocomplete: 'off' }), b = h('input', { maxLength: 24, autocomplete: 'off' }), say = h('p', { className: 'say', role: 'alert' });
    const go = async alone => { const A = a.value.trim(), B = b.value.trim(); if (!A || !B) { say.textContent = 'Both players need a name.'; return; } await store.set('names', { A, B }); await store.set('town:solo', alone); await town.start({ seed: 1 + Math.floor(Math.random() * 1e6) }); };
    over.replaceChildren(h('div', { className: 'h-over' }, h('div', { className: 'h-card' }, h('h1', { textContent: 'The night train is about to arrive' }), h('p', { textContent: 'Sixty households, one mill, and two people with an idea each.' }), h('label', {}, 'First player', a), h('label', {}, 'Second player', b), say,
      h('div', { className: 'row' }, h('button', { className: 'btn', textContent: 'Start for two', onclick: () => go(false) }), online ? null : h('button', { className: 'btn alt', textContent: 'Try it alone', onclick: () => go(true) })))));
  }
  async function monthDone(S) {
    const t = S.t; let head = ''; try { await storyMonth(ctx); head = (await newest(ctx))?.lead?.head || ''; } catch (e) { console.error(e); } if (t !== town.month) return; drawBars();
    const done = MONTHS[(S.t - 1) % 12], close = () => over.replaceChildren(), to = id => () => { close(); ctx.go(id); };
    over.replaceChildren(h('div', { className: 'h-over' }, h('div', { className: 'h-card', role: 'dialog' }, h('h2', { textContent: `${done} is over` }), h('p', { textContent: `The town has ${S.hh.length} households now.` }), head ? h('p', {}, 'In the Gazette: ', h('b', { textContent: head })) : null,
      h('div', { className: 'row' }, h('button', { className: 'btn', textContent: 'Read the Gazette', onclick: to('gazette') }), h('button', { className: 'btn alt', textContent: 'See how you did', onclick: to('desk') }), h('button', { className: 'btn alt', textContent: 'Back to town', onclick: to(HOME) })))));
    over.querySelector('button').focus();
  }
  town.on((S, why) => { if (why === 'start') { over.replaceChildren(); entry() === 'first' ? ctx.go('first') : open(here || HOME); } if (why === 'month') monthDone(S); if (why === 'lock' && solo() && town.locked()[me]) setTimeout(() => town.alone(), 50); drawBars(); });
  store.on('town:name', drawBars); store.on('post:bell', countMail); setInterval(countMail, 60000); countMail(); store.on('story:state', drawBars); store.on('names', drawBars); addEventListener('hashchange', () => open(location.hash.slice(1) || HOME));
  if (!town.started()) begin(); open(location.hash.slice(1) || entry());
  if (solo() && town.locked()[me]) town.alone();
}
