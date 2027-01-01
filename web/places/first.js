// The first evening: the night train, a blank sign, two keys, a name for the town, and its first law.
// Everyone walks through at their own pace; the name and the law need both players (or one, when town:solo is set).
// Leaves behind: town:name (text), first:law { text, t }, first:done. Opening it again later just shows the sign.
import { h, curl, para, svg, solo } from '../story/bits.js';
const MAX = 24, tidy = s => String(s || '').replace(/[\u0000-\u001f<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX), low = s => tidy(s).toLowerCase();
const LAWS = ['Anybody who gets off the night train is given something hot to drink.', 'The last one of anything must be offered to somebody else first.', 'Nobody may say “with respect” and then not show any.', 'Whoever is losing chooses the music.', 'Ducks have right of way.', 'The kettle goes on before the argument does.'];

// ---- pictures
const stars = [[90, 60], [210, 34], [330, 92], [470, 44], [600, 78], [760, 30], [880, 88], [1010, 48], [1150, 84], [1220, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#fbdf9a"/>`).join('');
const sky = `<path fill="#102a4c" d="M0 0h1280v640H0z"/><path fill="#1d4a78" d="M0 210h1280v430H0z"/>${stars}<circle cx="880" cy="120" r="38" fill="#fbdf9a"/><circle cx="866" cy="110" r="36" fill="#102a4c"/>`;
const hills = `<path fill="#1f6572" d="M0 400Q180 300 380 380T760 350T1280 390V640H0z"/><path fill="#17495f" d="M0 460Q260 380 520 450T1280 430V640H0z"/>`;
const homes = [[150, 428], [210, 436], [690, 424], [770, 432], [850, 418], [980, 430]].map(([x, y], i) => `<path fill="#14203a" d="M${x} ${y + 40}v-26l20-17 20 17v26z"/><path fill="#fbdf9a" d="M${x + 14} ${y + 20}h11v12h-11z"${i % 2 ? ' opacity=".6"' : ''}/>`).join('');
const car = x => `<g transform="translate(${x} 470)"><path fill="#7c2016" d="M0 8Q0 0 8 0H292Q300 0 300 8V92H0z"/><path fill="#c93a2a" d="M0 58h300v20H0z"/>${[18, 76, 134, 192, 250].map(w => `<path fill="#fbdf9a" d="M${w} 18h34v30h-34z"/>`).join('')}<circle cx="50" cy="98" r="13" fill="#14203a"/><circle cx="250" cy="98" r="13" fill="#14203a"/></g>`;
const train = `<g class="train"><g transform="translate(958 470)"><path fill="#14203a" d="M0 92V4h70v28h96q28 0 28 30v30z"/><path fill="#fbdf9a" d="M16 18h38v26H16z"/><path fill="#14203a" d="M130 34V4h22v30z"/><circle cx="192" cy="62" r="9" fill="#fff5e1"/><circle cx="40" cy="98" r="14" fill="#2f5f7a"/><circle cx="96" cy="98" r="14" fill="#2f5f7a"/><circle cx="152" cy="98" r="14" fill="#2f5f7a"/></g>${car(648)}${car(338)}${car(28)}</g><path fill="#14203a" d="M0 580h1280v60H0z"/><path fill="#2f5f7a" d="M0 580h1280v5H0z"/>`;
const signSize = t => Math.min(58, 620 / Math.max(6, t.length) * 1.15);
const esc = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const platform = name => sky + hills + homes + `<path fill="#c9ab74" d="M0 520h1280v120H0z"/><path fill="#a98a56" d="M0 520h1280v9H0z"/><path fill="#fff5e1" d="M0 542h1280v5H0z"/>
  <path fill="#14203a" d="M352 300h16v222h-16zM912 300h16v222h-16z"/><path fill="#14203a" d="M286 206h708v128H286z"/><path fill="#fff5e1" d="M296 216h688v108H296z"/>${name ? `<text x="640" y="272" text-anchor="middle" dominant-baseline="central" font-family="'Dela Gothic One','Zen Maru Gothic',sans-serif" font-size="${signSize(name)}" fill="#1d4a78">${esc(name)}</text>` : ''}
  <path fill="#14203a" d="M1096 250h9v272h-9zM1076 214h50l-9 40h-32z"/><path fill="#fbdf9a" d="M1083 221h36l-6 27h-24z"/><path fill="#fbdf9a" opacity=".13" d="M1083 248h36l100 272H983z"/>`;
// Mr Pettifer: round, buttoned, with a cap and a lantern that is always lit.
const porter = `<g transform="translate(560 372)"><path fill="#14203a" d="M0 150q-6-92 46-92t46 92z"/><circle cx="46" cy="38" r="23" fill="#d9a27a"/><path fill="#14203a" d="M19 31q0-26 27-26t27 26l7 6H19z"/><path fill="#c93a2a" d="M20 25h52v7H20z"/><path fill="#fff5e1" d="M34 46q12 8 24 0v6q-12 7-24 0z"/><circle cx="46" cy="86" r="3" fill="#fbdf9a"/><circle cx="46" cy="104" r="3" fill="#fbdf9a"/><circle cx="46" cy="122" r="3" fill="#fbdf9a"/><path fill="none" stroke="#14203a" stroke-width="11" stroke-linecap="round" d="M84 90l26 16"/><path fill="#14203a" d="M102 108h20v32h-20z"/><path fill="#fbdf9a" d="M106 113h12v22h-12z"/></g>`;
const key = (colour, teeth, x, rot) => `<g transform="translate(${x} 388) rotate(${rot})" fill="${colour}"><path fill-rule="evenodd" d="M0-56a40 40 0 1 1 0 80a40 40 0 0 1 0-80zm0 21a19 19 0 1 0 0 38a19 19 0 0 0 0-38z"/><path d="M-9 20h18v132H-9z"/><path d="${teeth}"/></g>`;
const keys = mine => sky + hills + `<path fill="#c9ab74" d="M0 300h1280v340H0z"/><path fill="#a98a56" d="M0 300h1280v10H0z"/>` + key(mine === 'A' ? '#c93a2a' : '#7c5a3a', 'M9 112h30v14H9zM9 134h22v14H9z', 510, 14) + key(mine === 'B' ? '#2b7d8c' : '#7c5a3a', 'M9 104h22v14H9zM9 126h34v22H9z', 770, -14);

export default { id: 'first', name: 'The first evening', line: 'A night train, a blank sign and two keys.', open(root, ctx) {
  const { store, me, other } = ctx, el = h('div', { class: 'p-first' }), pic = h('div', { class: 'pic' }), box = h('div', { class: 'box' }); el.append(pic, box); root.append(el);
  const name = w => ctx.names?.[w] || (w === 'A' ? 'Player A' : 'Player B'), alone = () => solo(ctx), town = () => tidy(store.get('town:name')); let step = store.mine.get('first:step') || 0, err = '';
  const go = n => { step = n; store.mine.set('first:step', n); err = ''; draw(); }, next = (text, n = step + 1) => h('button', { class: 'btn', onclick: () => go(n) }, text);
  const picture = (key, inner, label) => { if (pic.dataset.at !== key) { pic.dataset.at = key; pic.replaceChildren(svg(1280, 640, inner, label)); } };
  const words = (head, text, ...rest) => box.replaceChildren(...[h('h1', {}, curl(head)), ...para(text), ...rest].filter(Boolean));
  const row = (...k) => h('div', { class: 'row' }, k), status = t => h('p', { class: 'status', role: 'status' }, curl(t));
  // Names: first:names holds what each has put forward. When they match (or one player is alone) the town has its name, and the first one written stays.
  const offer = async v => {
    const n = tidy(v); if (!/[\p{L}\p{N}]/u.test(n)) { err = 'It needs at least one letter.'; return draw(); } err = '';
    await store.patch('first:names', a => ({ ...(a || {}), [me]: n })); await settle();
  };
  const settle = async () => { const a = store.get('first:names') || {}; if (!town() && (alone() ? a[me] : a.A && a.B && low(a.A) === low(a.B))) await store.patch('town:name', v => v || (alone() ? a[me] : a.A)); };
  const vote = async v => { const t = tidyLaw(v); if (!t) return; await store.patch('first:laws', a => ({ ...(a || {}), [me]: t })); await settleLaw(); };
  const tidyLaw = s => String(s || '').replace(/[\u0000-\u001f<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);
  const settleLaw = async () => { const a = store.get('first:laws') || {}; if (!store.get('first:law') && (alone() ? a[me] : a.A && a.A === a.B)) await store.patch('first:law', v => v || { text: a[me], t: ctx.town?.month || 0 }); };

  function draw() {
    const typing = box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' ? { v: document.activeElement.value, id: document.activeElement.id, at: document.activeElement.selectionStart } : null;
    el.dataset.step = step;
    if (step === 0) { picture('train', sky + hills + homes + train, 'A night train crossing dark hills, all its windows lit'); words('The night train', ['You have a letter, a suitcase and a seat by the window. The letter says there is a town at the end of the line that could use somebody with an idea.', 'It does not say what the town is called. You did notice that. You got on anyway.'], row(next('Get off when it stops'))); }
    else if (step === 1) { picture('blank', platform('') + porter, 'A station platform at night. The big sign is blank. A round stationmaster holds a lantern'); words('The sign is blank', ['“It is nine fourteen,” says the stationmaster, “and you are the first people to get off here on purpose in some while.”', 'His name is Solomon Pettifer. You ask him what the town is called. He looks up at the sign as if it might have changed. “We say here,” he says. “We find it covers it.”'], row(next('Ask where to sleep'))); }
    else if (step === 2) {
      const k = store.get('first:keys') || {}; picture('keys' + (k[me] ? me : ''), keys(k[me] ? me : ''), 'Two old keys on a counter, cut differently');
      words('Two keys', ['There are two houses, side by side, and two keys on the counter. They are not alike. Nobody has told Mr Pettifer whose is whose, so he has put them exactly the same distance from everybody.', k[me] ? `Yours is the ${me === 'A' ? 'one on the left, with two thin teeth' : 'one on the right, with the big square tooth'}. It fits.` : ''].filter(Boolean),
        k[me] && !alone() ? status(k[other] ? `${name(other)} has the other one.` : `The other one is still on the counter, for ${name(other)}.`) : null, row(k[me] ? next('Put it in your pocket') : h('button', { class: 'btn', onclick: () => store.patch('first:keys', a => ({ ...(a || {}), [me]: 1 })) }, 'Pick up a key')));
    }
    else if (step === 3) {
      const a = store.get('first:names') || {}, done = town(), mine = a[me], theirs = alone() ? '' : a[other]; picture('sign:' + (done || mine || ''), platform(done || mine || '') + porter, done ? `The station sign says ${esc(done)}` : 'The station sign');
      if (done) { words(`${done}`, [`Mr Pettifer reads it under his breath, and then aloud, in the voice he keeps for announcements. “${done},” he says. “This is ${done}. All change.”`], row(next('Go in'))); return; }
      const input = h('input', { id: 'f-name', maxlength: MAX, autocomplete: 'off', value: typing?.id === 'f-name' ? typing.v : mine || '' });
      words('What is it called?', ['Mr Pettifer has found a pot of blue and a brush. “It wants a name,” he says. “It wants you both to like it. I can wait. I am a railwayman.”'],
        h('form', { class: 'name', onsubmit: e => { e.preventDefault(); offer(input.value); } }, h('label', { for: 'f-name' }, 'Put a name forward'), row(input, h('button', { class: 'btn' }, mine ? 'Change it' : 'Try it on the sign'))),
        theirs && low(theirs) !== low(mine) ? row(h('button', { class: 'btn alt', onclick: () => offer(theirs) }, `Yes to ${name(other)}’s: ${theirs}`)) : null, err ? status(err) : alone() ? null : mine && !theirs ? status(`Waiting to hear what ${name(other)} thinks.`) : mine && theirs ? status(`Yours is ${mine}. ${name(other)}’s is ${theirs}. It has to be the same one.`) : null);
      if (typing?.id === 'f-name') { input.focus(); input.setSelectionRange(typing.at, typing.at); }
    }
    else if (step === 4) {
      const law = store.get('first:law'), a = store.get('first:laws') || {}, mine = a[me], theirs = alone() ? '' : a[other]; picture('sign:' + town(), platform(town()) + porter, 'The station, with its new name');
      if (law) { words('The first law', [`“${law.text}”`, 'Judge Chappy reads it from the bench by the radiator, once, without moving. Then she puts a paw on it. That makes it a law.'], row(h('button', { class: 'btn', onclick: () => { store.patch('first:done', v => v || { t: ctx.town?.month || 0 }); ctx.event('first.done', { by: me }); ctx.close(); } }, `Good night, ${town() || 'town'}`))); return; }
      const opts = [...new Set([...LAWS, ...[mine, theirs].filter(Boolean)])], input = h('input', { id: 'f-law', maxlength: 110, autocomplete: 'off', 'aria-label': 'Write your own law', placeholder: 'Or write your own', value: typing?.id === 'f-law' ? typing.v : '' });
      words('One law, before bed', ['A town has to have at least one. Pick something you would both keep.'], h('div', { class: 'laws' }, opts.map(t => h('button', { class: 'law' + (mine === t ? ' on' : ''), 'aria-pressed': mine === t ? 'true' : 'false', onclick: () => vote(t) }, t, theirs === t ? h('small', {}, `${name(other)} picked this`) : null))),
        h('form', { class: 'name', onsubmit: e => { e.preventDefault(); vote(input.value); } }, row(input, h('button', { class: 'btn alt' }, 'Propose it'))), !alone() && mine ? status(theirs ? 'You have picked different ones. Either of you can change.' : `Waiting for ${name(other)}.`) : null);
      if (typing?.id === 'f-law') { input.focus(); input.setSelectionRange(typing.at, typing.at); }
    }
  }
  if (store.get('first:done')) step = 4; else if (step > 4) step = 4;
  const offs = ['first:keys', 'first:names', 'first:laws', 'first:law', 'town:name'].map(k => store.on(k, () => { if (k === 'first:names') settle(); if (k === 'first:laws') settleLaw(); draw(); })); offs.push(store.on('names', draw)); draw(); box.querySelector('button')?.focus({ preventScroll: true });
  return () => { offs.forEach(f => f()); el.remove(); };
} };
