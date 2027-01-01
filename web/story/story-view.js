// The story on screen: one scene at a time, a private notebook, and the paper both must sign. Lives inside web/places/gazette.js; the host page may open it too.
//   const close = open(root, ctx, { back })      await month(ctx) after each month      count(ctx) -> how many things are waiting for me
// Shared under story:state. What I have already read is private: story:seen.
import * as T from './story.js';
import { h, curl, para, svg, style, naming, solo } from './bits.js';
const KEY = 'story:state', get = ctx => ctx.store.get(KEY);
export const month = ctx => ctx.town?.S?.t ? ctx.store.patch(KEY, st => T.advance(st, ctx.town.S)) : Promise.resolve();
// Things to look at: decided scenes I have not read the end of, then open ones I have not answered.
function list(ctx) {
  const st = get(ctx), seen = ctx.store.mine.get('story:seen') || [], n = naming(ctx), me = ctx.me; if (!st) return [];
  const ended = T.past(st, n).filter(s => !seen.includes(s.id)), a = T.answer(st); if (a && a.how !== 'wrong' && !seen.includes('answer')) ended.push({ id: 'answer', head: a.how === 'solved' ? 'The Inspector’s drawer' : 'He came to find you', place: 'A small office with one chair', text: [], then: a.text, done: true, cast: [], opts: [], picks: {} });
  return [...ended, ...T.due(st, n).filter(s => !(s.who === 'lead' && s.lead !== me && !solo(ctx)))];
}
export const count = ctx => list(ctx).filter(s => s.done || !s.picks[ctx.me]).length;

// A row of roofs behind the words, a few windows lit.
const roofs = () => { let s = ''; for (let i = 0, x = -10; x < 1290; i++) { const w = 62 + (i * 37) % 58, t = 62 + (i * 53) % 46; s += `<path d="M${x} 150V${t}l${w / 2}-${22 + (i * 11) % 14}l${w / 2} ${22 + (i * 11) % 14}V150z" fill="${['#163a63', '#1a4470', '#15355a'][i % 3]}"/>`; if (i % 3 !== 1) s += `<path d="M${x + w * .3} ${t + 14}h12v16h-12z" fill="#fbdf9a"/>`; x += w + 3; } const e = svg(1280, 150, s); e.setAttribute('class', 'roofs'); return e; };
export function open(root, ctx, { back } = {}) {
  style('gazette'); const box = h('div', { class: 'p-gazette story' }); root.append(box); let book = false, shown = false, at = null, draft = { who: '', name: '', why: '' };
  const other = ctx.other, name = w => ctx.names?.[w] || (w === 'A' ? 'Player A' : 'Player B'), patch = fn => ctx.store.patch(KEY, st => fn(st));
  const read = id => ctx.store.mine.set('story:seen', [...new Set([...(ctx.store.mine.get('story:seen') || []), id])]);
  const pick = (s, o) => patch(st => T.advance(T.choose(st, s.id, o.id, ctx.me, solo(ctx)), ctx.town.S));
  const bar = (...kids) => h('div', { class: 'bar' }, kids, h('button', { class: 'btn alt', onclick: () => { book = !book; shown = false; draw(); } }, book ? 'Back to the story' : 'Notebook'), h('button', { class: 'btn alt', onclick: () => back ? back() : ctx.close() }, back ? 'Back to the paper' : 'Back to town'));
  function sceneCard(s) {
    const mine = s.picks[ctx.me], theirs = s.picks[other], each = s.who === 'each';
    const note = s.done ? null : each ? (mine ? `Yours is in. Waiting for ${name(other)}.` : 'Choose on your own. It opens when you have both chosen.') : s.who === 'both' ? (mine && theirs && mine !== theirs ? 'You have picked different things. Talk it over; either of you can change.' : mine ? `Waiting for ${name(other)} to agree.` : theirs ? `${name(other)} has picked. You both have to agree.` : 'You both have to agree.') : s.who === 'lead' ? 'This one is yours to answer.' : 'Either of you can answer this.';
    return h('div', { class: 'scene' }, h('p', { class: 'where' }, curl(s.place)), h('h1', {}, curl(s.head)), s.done ? [s.opts.length ? h('p', { class: 'picked' }, curl(each ? 'You have both chosen.' : s.opts.find(o => o.id === s.pick)?.text)) : null, para(s.then)] : para(s.text),
      s.done ? h('div', { class: 'opts' }, h('button', { class: 'btn', onclick: async () => { await read(s.id); at = null; draw(); } }, 'Go on')) : h('div', { class: 'opts' }, s.opts.map(o => h('button', { class: 'opt' + (mine === o.id ? ' on' : ''), 'aria-pressed': mine === o.id ? 'true' : 'false', disabled: each && mine ? true : false, onclick: () => pick(s, o) }, curl(o.text), !each && theirs === o.id ? h('small', {}, `${name(other)} picked this`) : null))), note ? h('p', { class: 'note', role: 'status' }, curl(note)) : null);
  }
  function notebook() {
    const st = get(ctx), f = T.form(), ans = T.answer(st); if (!shown) return h('div', { class: 'scene' }, h('h1', {}, 'Your notebook'), para(`What is in here is yours. ${name(other)} has a different one. If your screen is shared, this is the moment to say so.`), h('div', { class: 'opts' }, h('button', { class: 'btn', onclick: () => { shown = true; draw(); } }, 'Open it')));
    const notes = T.clues(st, ctx.town?.S?.seed, ctx.me).reverse(), file = st?.file?.[ctx.me], theirs = st?.file?.[other], sel = (k, label, opts) => h('label', {}, label, h('select', { onchange: e => { draft[k] = e.target.value; } }, h('option', { value: '' }, 'Choose'), opts.map(([v, t]) => h('option', { value: v, selected: draft[k] === v }, curl(t)))));
    const may = T.mayAccuse(st), sign = h('form', { onsubmit: e => { e.preventDefault(); if (draft.who && draft.name && draft.why) patch(s => T.accuse(s, draft, ctx.me, solo(ctx))); } }, h('h2', {}, 'Sign a paper'), para(`Who keeps the sign blank, what the town was called, and why. You must both sign the same thing. If it is wrong, the judge will not look at another until next month.`),
      sel('who', 'Who', f.who.map(w => [w.id, w.name])), h('label', {}, `The town's old name (${f.letters} letters)`.replace("'", '’'), h('input', { value: draft.name, maxlength: 20, autocomplete: 'off', oninput: e => { draft.name = e.target.value; } })), sel('why', 'Why', f.why.map(w => [w.id, w.text])), h('button', { class: 'btn' }, 'Sign it'),
      file ? h('p', { class: 'note', role: 'status' }, theirs ? 'You have both signed, but not the same paper.' : `Signed. Waiting for ${name(other)} to sign the same.`) : theirs ? h('p', { class: 'note', role: 'status' }, `${name(other)} has signed something. Talk first.`) : null);
    return h('div', { class: 'book' }, h('section', {}, h('h1', {}, 'Your notebook'), notes.length ? notes.map(c => h('div', { class: 'clue' }, h('b', {}, curl(c.from)), para(c.text))) : para('Nothing yet. Keep your eyes open.')), h('section', {}, ans ? para(ans.text, ans.how === 'wrong' ? 'judge' : '') : null, may ? sign : !ans ? para('Nothing to sign yet.') : ans.how === 'wrong' ? para('You may try again next month.') : null));
  }
  function draw() {
    const keep = document.activeElement, typing = box.contains(keep) && /INPUT|SELECT/.test(keep.tagName); if (typing && book) return;
    if (book) { box.replaceChildren(notebook(), bar()); return; }
    const a = list(ctx), todo = a.find(s => s.id === at) || a.find(s => s.done || !s.picks[ctx.me]) || a[0]; at = todo?.id || null;
    box.replaceChildren(roofs(), todo ? sceneCard(todo) : h('div', { class: 'scene' }, h('h1', {}, 'Nobody is at the door'), para(ctx.town?.S?.t ? 'It is quiet. Something will turn up next month; it generally does, and then it wants a biscuit.' : 'The town is only just unpacking. Come back when the first month is over.')), bar(a.length > 1 ? h('button', { class: 'btn alt', onclick: () => { at = a[(a.indexOf(todo) + 1) % a.length].id; draw(); } }, `Something else is waiting too`) : null));
  }
  const offs = [ctx.store.on(KEY, () => draw()), ctx.town?.on(w => month(ctx)) || (() => {})]; month(ctx).then(draw); draw();
  return () => { offs.forEach(f => f()); box.remove(); };
}
