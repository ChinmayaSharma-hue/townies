// The Gazette on screen. Used by web/places/gazette.js and by the host page:
//   const close = show(root, ctx, t)     draws the front page for month t (left out: the newest). Makes the page first if nobody has. Returns a function that removes it.
//   await pages(ctx)                     makes sure every finished month has a page; gives the months there are, oldest first
//   await newest(ctx)                    the newest page as data, for a headline on the map: { date, lead: { head } ... } or null
// A page is worked out from the town, then stored under gazette:<t>, first writer wins, so both browsers show the same paper for ever.
// gazette:mem remembers which jokes have been used. If months are missing (both pages were closed), the town is replayed from its log to print them.
import { frontPage } from './gazette.js';
import { extras } from './story.js';
import { h, curl, para, style, naming } from './bits.js';
const K = t => 'gazette:' + t, copy = x => JSON.parse(JSON.stringify(x));
const own = ctx => { const law = ctx.store.get('first:law'); return law?.text ? [{ slot: 'small', text: `The town's first law has been nailed up at the station. It says: "${law.text}"` }] : []; };
const more = (ctx, t, names) => [...extras(ctx.store.get('story:state'), t, names), ...(t === 1 ? own(ctx) : [])];

let busy = null;
export function pages(ctx) { return busy ||= make(ctx).finally(() => { busy = null; }); }
async function make(ctx) {
  const { store, town } = ctx, S = town?.S, now = S?.t || 0, names = naming(ctx);
  const save = async (X, mem) => { const r = frontPage(X, mem, { names, extra: more(ctx, X.t, names) }); await store.patch(K(X.t), v => v || r.page); await store.patch('gazette:mem', v => v && v.t >= X.t ? v : { t: X.t, mem: r.mem }); return r.mem; };
  if (now && !store.get(K(now))) {
    const m = store.get('gazette:mem'), start = store.get('town:start'), E = town.E;
    if (now === 1 || m?.t === now - 1 || !start) await save(S, m?.mem);
    else { const X = E.create(start.seed, start.households ? { households: start.households } : {}); let mem; while (X.t < now) { const t = X.t + 1, D = t <= (start.skip || 0) ? {} : store.get('town:log:' + t); if (!D) break; E.month(X, copy(D)); if (!store.get(K(t)) || t > (m?.t || 0)) mem = await save(X, t - 1 === m?.t ? m.mem : mem); } if (!store.get(K(now))) await save(S, mem); }
  }
  return Array.from({ length: now }, (_, i) => i + 1).filter(t => store.get(K(t)));
}
export async function newest(ctx) { const a = await pages(ctx); return a.length ? ctx.store.get(K(a[a.length - 1])) : null; }

const art = s => h('article', {}, h('h3', {}, curl(s.head)), para(s.body));
function front(p) {
  const [a, b, c, d] = p.stories;
  return h('div', { class: 'front' }, h('article', { class: 'lead' }, h('h2', {}, curl(p.lead.head)), para(p.lead.body), p.figures.length ? h('table', {}, h('caption', {}, 'The town in figures'), h('tbody', {}, p.figures.map(f => h('tr', {}, h('th', { scope: 'row' }, curl(f.label)), h('td', {}, f.value), h('td', { class: 'was' }, f.was ? 'was ' + f.was : ''))))) : null),
    h('div', { class: 'col' }, a && art(a), c && art(c)), h('div', { class: 'col' }, b && art(b), d && art(d)));
}
function back(p) {
  return h('div', { class: 'back' },
    h('section', {}, h('h2', {}, 'Letters'), p.letters.map(l => h('blockquote', {}, para(l.text), h('cite', {}, curl(l.from)))), p.correction ? [h('h3', {}, 'Correction'), para(p.correction)] : null),
    h('section', {}, h('h2', {}, 'Short notices'), p.brief.length ? h('ul', {}, p.brief.map(x => h('li', {}, curl(x)))) : para('None this month. Nobody has died, married or moved a wardrobe.'), h('h3', {}, 'Seen about town'), para(p.small)),
    h('section', { class: 'ads' }, h('h2', {}, 'Advertisements'), p.ads.map(x => h('div', { class: 'ad' }, curl(x)))));
}
export function show(root, ctx, t, o = {}) {
  style('gazette'); const box = h('div', { class: 'p-gazette' + (o.inside ? ' inside' : '') }); root.append(box); let gone = false, side = 0;
  const draw = p => {
    const turn = h('button', { class: 'turn', onclick: () => { side = 1 - side; draw(p); box.querySelector('.turn').focus(); } }, side ? 'Back to the front page' : 'Turn over');
    box.replaceChildren(h('div', { class: 'paper', 'data-side': side ? 'back' : 'front' }, h('header', {}, h('p', { class: 'date' }, curl(p.date)), h('h1', {}, curl(p.name)), turn), h('p', { class: 'weather' }, h('b', {}, 'Weather. '), curl(p.weather)), side ? back(p) : front(p)));
  };
  box.append(h('p', { class: 'wait' }, 'The presses are warm.'));
  pages(ctx).then(a => { if (gone) return; const p = ctx.store.get(K(t || a[a.length - 1] || 0)); if (p) draw(p); else box.replaceChildren(h('div', { class: 'paper blank' }, h('header', {}, h('p', { class: 'date' }, 'Before the first edition'), h('h1', {}, 'The Gazette'), h('span')), h('p', { class: 'none' }, 'There is no paper yet. Mrs Tansy is upstairs with her sleeves rolled up. The first one comes out when the first month is over.'))); })
    .catch(e => { console.error(e); if (!gone) box.replaceChildren(h('p', { class: 'wait' }, 'The press has jammed. Mrs Tansy is hitting it.')); });
  return () => { gone = true; box.remove(); };
}
