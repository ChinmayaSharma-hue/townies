// The Gazette: this month's paper, the old ones, and whoever is waiting to see you.
import { show, pages } from '../story/gazette-view.js';
import * as story from '../story/story-view.js';
import { h, curl } from '../story/bits.js';
export default { id: 'gazette', name: 'The Gazette', line: 'The town paper, and everything it has ever got wrong.', open(root, ctx) {
  const el = h('div', { class: 'p-gazette room' }), stage = h('div', { class: 'stage' }), foot = h('nav', { class: 'foot', 'aria-label': 'Gazette' }); root.append(el); let shut = null, months = [], t = 0, mode = 'paper';
  const clear = () => { shut?.(); shut = null; stage.replaceChildren(); };
  const btn = (text, onclick, off, cls = 'btn alt') => h('button', { class: cls, onclick, disabled: !!off }, text);
  function paper() { mode = 'paper'; if (!stage.isConnected) el.replaceChildren(stage, foot); clear(); shut = show(stage, ctx, t || undefined, { inside: true }); feet(); }
  function feet() {
    const i = months.indexOf(t), n = story.count(ctx);
    foot.replaceChildren(...[btn('Older', () => { t = months[i - 1]; paper(); }, i <= 0), btn('Newer', () => { t = months[i + 1]; paper(); }, i < 0 || i >= months.length - 1), btn('All the papers', shelf, months.length < 2), btn(n ? 'Somebody wants a word' : 'The story so far', tale, false, n ? 'btn' : 'btn alt'), btn('Back to town', () => ctx.close())]);
  }
  function shelf() { mode = 'shelf'; clear(); stage.append(h('div', { class: 'shelf' }, h('h1', {}, 'Every paper so far'), h('ol', {}, months.slice().reverse().map(m => { const p = ctx.store.get('gazette:' + m); return h('li', {}, h('button', { onclick: () => { t = m; paper(); } }, h('span', {}, curl(p.date)), h('b', {}, curl(p.lead.head)))); })))); stage.querySelector('button')?.focus(); }
  function tale() { mode = 'story'; clear(); el.replaceChildren(); shut = story.open(el, ctx, { back: () => { clear(); el.replaceChildren(stage, foot); paper(); } }); }
  async function load(jump) { await story.month(ctx); const a = await pages(ctx); if (!el.isConnected) return; months = a; if (jump || !t) t = a[a.length - 1] || 0; if (mode === 'paper') paper(); else if (mode === 'shelf') shelf(); }
  const key = e => { if (mode !== 'paper' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const i = months.indexOf(t); if (e.key === 'ArrowLeft' && i > 0) { t = months[i - 1]; paper(); } if (e.key === 'ArrowRight' && i >= 0 && i < months.length - 1) { t = months[i + 1]; paper(); } };
  addEventListener('keydown', key); const offs = [ctx.town?.on((S, why) => { if (why === 'month' || why === 'start') load(true); }), ctx.store.on('story:state', () => mode === 'paper' && feet())];
  el.append(stage, foot); load(true).catch(e => { console.error(e); paper(); });
  return () => { removeEventListener('keydown', key); offs.forEach(f => f?.()); clear(); el.remove(); };
} };
