// The desk: one player's company. What happened last month, and the plan for the next one. See docs/SCREENS.md and build/screens/HANDOFF.md.
// The pages live in web/screens/desk-*.js. This file holds the cover, the tabs, the draft, the forecast and the lock.
import { h, swap, tabs, panel, usd, span, many, num, card, list } from '../screens/kit.js';
import { stage, firmName, monthName, upfront, planned, costs, opens } from '../screens/facts.js'; import { forecaster } from '../screens/forecast.js'; import { desk as cover } from '../screens/art.js';
import { pickCategory, starter, design, editor } from '../screens/desk-product.js'; import { results } from '../screens/desk-result.js'; import { people } from '../screens/desk-people.js'; import { money } from '../screens/desk-money.js'; import { books } from '../screens/desk-books.js'; import { shops } from '../screens/desk-shops.js';
export default { id: 'desk', name: 'Your desk', line: 'One product, one price, one button.', open(root, ctx) {
  const el = h('div.p-desk.k'); root.append(el); const back = () => ctx.close();
  if (!ctx.town) { add('This desk needs a town to work in.'); return () => el.remove(); } function add(t) { el.append(h('p', null, t), h('button.btn', { type: 'button', onclick: back }, 'Back to town')); }
  const { town, me, other } = ctx, E = town.E; let shown = false, view = '', arg = {}, fc = null, busy = false, subs = [], heading;
  const d = { E, ctx, me, el, get S() { return town.S; }, plan: {}, stage: {},
    edit(fn) { if (town.locked()[me]) return; fn(d.plan); town.setDraft(x => ({ ...x, plan: JSON.parse(JSON.stringify(d.plan)) })); ask(); foot(); },
    onForecast(fn) { subs.push(fn); fn(fc); }, go(v, a = {}) { view = v; arg = a; draw(); el.querySelector('.main')?.focus({ preventScroll: true }); }, redraw: () => draw() };
  const fore = forecaster(r => { fc = r; busy = false; el.classList.remove('stale'); subs.forEach(f => f(fc)); foot(); }), ask = () => { busy = true; el.classList.add('stale'); fore.ask(d.S, me, d.plan); };
  const ids = () => [...d.S.firms[me].products.filter(id => !(d.plan.drop || []).includes(id)), ...(d.plan.new || []).map((_, i) => 'new' + i)], nameOf = id => id.startsWith('new') ? d.plan.new[+id.slice(3)].name : d.S.products[id].name;
  const load = () => { d.plan = JSON.parse(JSON.stringify(town.draft().plan || {})); d.stage = stage(E, d.S); fc = null; };
  const next = () => monthName(d.S.t + 1);

  function front() {
    const l = town.locked(), n = ctx.names; swap(el, h('div.cover', null, h('div.scene', { html: cover() }), h('div.sign', null, h('h1', null, `${n[me]}’s desk`), h('p', null, `Planning ${next()}. ${l[me] ? 'Your plan is in.' : 'Your plan is not in yet.'} ${l[other] ? `${n[other]} is ready.` : `${n[other]} is still planning.`}`), h('p', null, `If you are sharing your screen, make sure ${n[other]} isn’t looking.`), h('div.acts', null, h('button.btn', { type: 'button', onclick: () => { shown = true; if (!view) view = d.S.firms[me].hist.length ? 'results' : 'products'; draw(); ask(); } }, 'Show my desk'), h('button.btn.alt', { type: 'button', onclick: back }, 'Back to town')))));
  }
  const TABS = () => [d.S.firms[me].hist.length && { id: 'results', name: monthName(d.S.t) }, { id: 'products', name: 'Products' }, d.stage.people && { id: 'people', name: 'People' }, d.stage.bank && { id: 'money', name: 'Money' }, d.stage.shops && { id: 'shops', name: 'Branches' }, d.S.firms[me].hist.length && { id: 'books', name: 'Books' }].filter(Boolean);
  let footEl = h('footer'), main;
  function draw() {
    subs = []; if (!shown) return front(); const T = TABS(); if (!T.some(t => t.id === view)) view = 'products'; const locked = town.locked()[me];
    const body = view === 'results' ? results(d) : view === 'books' ? books(d) : locked ? waiting() : view === 'people' ? people(d) : view === 'money' ? money(d) : view === 'shops' ? shops(d) : products();
    heading = h('h1', null, firmName(d.S, me, ctx.names)); main = h('div.main', { tabIndex: -1, role: 'group', 'aria-label': 'Desk' }, body); footEl = h('footer');
    swap(el, h('header', null, h('button.btn.alt.small', { type: 'button', onclick: back }, 'Back to town'), heading, T.length > 1 && tabs(T, view, v => d.go(v)), h('button.btn.alt.small.hide', { type: 'button', onclick: () => { shown = false; front(); } }, 'Hide my desk')), main, footEl); foot();
  }
  function products() {
    const all = ids(), full = all.length >= E.firms.K.maxProducts, can = (d.stage.more || !all.length) && !full && (d.plan.new || []).length < E.firms.K.newAMonth;
    if (arg.step === 1 || !all.length) { arg = { step: 1 }; return h('div.stack.fill', null, h('h2', null, d.S.t ? 'What will you make?' : 'You have $30,000 and an idea. What will you make?'), pickCategory(d, c => { d.edit(p => { (p.new ||= []).push(starter(d, c)); }); d.go('products', { step: 2, id: 'new' + (d.plan.new.length - 1) }); })); }
    if (arg.step === 2 && arg.id?.startsWith('new') && d.plan.new?.[+arg.id.slice(3)]) return design(d, +arg.id.slice(3));
    const id = all.includes(arg.id) ? arg.id : all[0]; arg = { id };
    return h('div.stack.fill', null, (all.length > 1 || can) && h('div.bar.k-tabs', { role: 'group', 'aria-label': 'Your products' }, all.map(x => h('button', { type: 'button', 'aria-selected': String(x === id), onclick: () => d.go('products', { id: x }) }, nameOf(x))), can && h('button.plus', { type: 'button', onclick: () => d.go('products', { step: 1 }) }, '+ Something new')), editor(d, id));
  }
  function waiting() {
    const l = town.locked(), u = upfront(E, d.S, me, d.plan); return card(null, h('h2', null, 'Your plan is in'), h('p', null, l[other] ? 'Both plans are in. The month is running.' : `${next()} starts when ${ctx.names[other]} is ready too.`), list([...planned(E, d.S, me, d.plan).products.map(p => [`${p.name}: make ${num(p.make)}`, usd(p.price, 2)]), ...opens(E, d.S, d.S.firms[me], d.plan).map(o => [`Opening a branch in ${o.at.name}`, usd(o.q.cost)]), ...(d.plan.closeBranch || []).map(id => [`Closing the branch in ${d.S.map.districts.find(x => x.id === id)?.name}`, '']), (town.draft().orders || []).length > 0 && ['Orders for the exchange', num(town.draft().orders.length)], ['Paid before anything is sold', usd(u.total), 'sum']]), !l[other] && h('div.acts', null, h('button.btn.alt', { type: 'button', onclick: async () => { await town.unlock(); draw(); } }, 'Change my plan')));
  }
  // What is wrong with the plan. stop: it can't be locked in. ask: it can, but say so first.
  function check() {
    const { Z, products: ps } = planned(E, d.S, me, d.plan), stop = [], warn = [], u = upfront(E, d.S, me, d.plan); if (!ps.length) stop.push('Choose something to sell first.');
    for (const p of ps) { const c = costs(E, d.S, me, d.plan, p.id); if (!p.name?.trim()) stop.push('One of your products has no name.'); if (!(p.price >= 1)) stop.push(`${p.name} needs a price.`); if (p.price - c.tax < c.mat) warn.push(`${p.name} costs more in materials than you get for it. You lose money on every one.`); if (!p.make && !p.stock) warn.push(`You are not making any ${p.name}, and there are none on the shelf.`); }
    const fees = (d.plan.new || []).reduce((a, o) => a + E.firms.designFee(d.S, o.cat, o.q), 0), br = opens(E, d.S, d.S.firms[me], d.plan), n = br.length, open = br.reduce((a, o) => a + o.q.cost, 0); if (fees > u.cash) stop.push(`Designing it costs ${usd(fees)} and you have ${usd(u.cash)}. Choose a lower quality or another product.`); else if (fees + open > u.cash) stop.push(`Opening ${n > 1 ? n + ' branches' : 'a branch'} costs ${usd(open)}${fees ? `, on top of ${usd(fees)} for designs,` : ''} and you have ${usd(u.cash)}.`); else if (u.total > u.cash) warn.push(`The plan needs ${usd(u.total)} before anything is sold and you have ${usd(u.cash)}. Fewer will be made.`);
    if (u.part < .995) warn.push(`There are only hours for about ${Math.round(u.part * 100)}% of what you want to make.`); if (d.plan.borrow && d.plan.borrow < 50000) stop.push('The bank does not lend less than $500.'); return { stop, warn };
  }
  async function lock() {
    const c = check(); if (c.stop.length) return panel(el, { title: 'Not quite ready', body: c.stop.map(t => h('p', null, t)), no: 'Back to the plan' });
    if (c.warn.length && !await panel(el, { title: 'Are you sure?', body: c.warn.map(t => h('p', null, t)), no: 'Back to the plan', yes: 'Lock it in anyway' })) return;
    await town.setDraft(x => ({ ...x, plan: JSON.parse(JSON.stringify(d.plan)) })); await town.lockIn(); ctx.event?.('plan.locked', { t: d.S.t + 1 }); if (view !== 'results' || town.locked()[me]) { if (town.locked()[me]) view = 'products'; draw(); }
  }
  function foot() {
    if (!shown || !footEl) return; const l = town.locked(), btn = (t, f, c = '') => h('button.btn' + c, { type: 'button', onclick: f }, t); let say = '', acts;
    const steps = view === 'products' && (arg.step === 1 || arg.step === 2) && !l[me];
    if (l[me]) { say = l[other] ? 'Both plans are in.' : `Your plan for ${next()} is in. Waiting for ${ctx.names[other]}.`; acts = null; }
    else if (view === 'results') { say = `Next: ${next()}.`; acts = btn(`Plan ${next()}`, () => d.go('products')); }
    else if (steps && arg.step === 1) { say = 'Pick one. You can change your mind until you lock in.'; acts = ids().length ? btn('Never mind', () => d.go('products'), '.alt') : null; }
    else if (steps) { say = fcLine(); acts = [btn('Pick something else', () => { const i = +arg.id.slice(3); d.edit(p => { p.new.splice(i, 1); }); d.go('products', { step: 1 }); }, '.alt'), btn('Next: the price', () => d.go('products', { id: arg.id }))]; }
    else { say = fcLine(); acts = btn(`Lock in ${next()}`, lock); }
    swap(footEl, h('p', { role: 'status' }, say, l[other] && !l[me] ? ` ${ctx.names[other]} is ready.` : ''), h('div.acts', null, acts));
  }
  const fcLine = () => !ids().length ? '' : !fc || busy ? 'Rehearsing the month...' : fc.error ? 'No forecast this time.' : `Forecast: ${fc.profit.lo < 0 && fc.profit.hi <= 0 ? `a loss of ${span(-fc.profit.hi, -fc.profit.lo, r100)}` : fc.profit.lo < 0 ? `between ${r100(-fc.profit.lo)} lost and ${r100(fc.profit.hi)} earned` : `a profit of ${span(fc.profit.lo, fc.profit.hi, r100)}`}, with about ${r100(fc.cash.mid)} in the bank after.`;
  const r100 = c => usd(Math.round(c / 1000) * 1000);
  const off = town.on((S, why) => { if (why === 'draft') return; if (why === 'month' || why === 'start') { load(); view = d.S.firms[me].hist.length ? 'results' : 'products'; arg = {}; el.querySelector('dialog')?.end?.(null); draw(); if (shown) ask(); } else if (why === 'lock') { if (!shown) front(); else if (view === 'products' && town.locked()[me]) draw(); else foot(); } });
  load(); front(); return () => { off(); fore.stop(); el.remove(); };
} };
