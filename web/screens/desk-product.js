// The desk: making a product. Three steps for a new one (what, how, price and number); the last step is also where an old one is changed.
import { h, swap, usd, num, span, many, cap, pct, numberField, slider, choices, card, list, explain, panel, confirm, build, dots, openable } from './kit.js';
import { planned, costs, spread, upfront, draftOf, firmName, monthName } from './facts.js'; import { label } from './art.js';
const SAY = { food: 'Everybody eats. Little profit on each, and it spoils.', cafe: 'Cheap to make, quick to spoil.', clothes: 'Style matters more than price.', home: 'Sells slowly, earns well on each one.', care: 'Steady and small.', play: 'People love something new.', gadget: 'Dear to make. Few sales, big ones.', books: 'Cheap paper, lots of work.', treats: 'Cheap, and people get bored of it.' };
const STYLE = [['Classic', 'Modern'], ['Plain', 'Fancy'], ['Serious', 'Playful']];
export const MOST_NAME = 40;
const round5 = n => Math.max(1, n < 20 ? Math.round(n) : Math.round(n / 5) * 5);

// ---- step 1: what ----
export function pickCategory(d, onPick) {
  const { E, S, me } = d, C = E.data.CATS;
  return h('div.cats', { role: 'list' }, E.data.CK.map(c => {
    const e = E.shop.expect(S, { id: '-', firm: me, cat: c, q: 5, price: Math.round(C[c].base * E.shop.mk(S).P) }), n = Object.values(S.products).filter(p => p.cat === c).length;
    return h('div', { role: 'listitem' }, h('button.cat', { type: 'button', onclick: () => onPick(c) }, h('span.pic', { html: label(c, [0, 0, 0]) }), h('b', null, C[c].name), h('span', null, SAY[c]), h('span.size', null, `${usd(Math.round(e.market / 10000) * 10000)} spent here a month, ${many(n, 'choice')}`)));
  }));
}
// A sensible first guess, from the engine's own forecast. The player changes it.
export function starter(d, cat) {
  const { E, S, me } = d, C = E.data.CATS[cat], price = Math.round(C.base * 1.05 * E.shop.mk(S).P / 10) * 10, o = { cat, kind: C.kinds[0], name: cap(C.kinds[0]), q: 5, style: [0, 0, 0], local: .2, price, make: 10 };
  const e = E.shop.expect(S, { id: '-', firm: me, cat, q: 5, price }); o.make = round5(e.units * 1.15); return o;
}
// ---- step 2: how it is made ----
export function design(d, i) {
  const { E, S, me } = d, o = () => d.plan.new[i], C = E.data.CATS[o().cat], top = S.firms[me].mem.top || 7, set = (k, v) => d.edit(p => { p.new[i][k] = v; });
  const pic = h('div.pic.big'), cost = h('p'), draw = () => { pic.innerHTML = label(o().cat, o().style); const u = costs(E, S, me, d.plan, 'new' + i); swap(cost, 'Each one takes ', h('b', null, usd(u.mat, 2)), ' of materials and ', h('b', null, hoursOf(u.each)), ' of work. Designing it costs ', h('b', null, usd(E.firms.designFee(S, o().cat, o().q))), ' once.'); };
  const note = h('p.k-note', { role: 'status' }), name = h('input.k-text', { id: 'dname', value: o().name, maxLength: MOST_NAME, autocomplete: 'off', oninput: () => { const v = name.value.replace(/'/g, '’'), bad = /[<>&"`]/.test(v); note.textContent = bad ? 'Names can’t have < > & or double quotes.' : !v.trim() ? 'It needs a name.' : ''; if (!bad && v.trim()) set('name', v.trim()); }, onblur: () => { name.value = o().name; note.textContent = ''; } });
  const kinds = choices({ label: 'Kind', items: C.kinds.map(k => ({ id: k, name: cap(k) })), value: o().kind, onPick: k => { const was = cap(o().kind); d.edit(p => { const x = p.new[i]; if (x.name === was || !x.name) { x.name = cap(k); name.value = x.name; } x.kind = k; }); } });
  const styles = STYLE.map((w, k) => { const s = slider({ label: `${w[0]} or ${w[1].toLowerCase()}`, hideLabel: true, value: o().style[k], min: -1, max: 1, step: .1, ends: w, onInput: v => { d.edit(p => { p.new[i].style = p.new[i].style.map((x, j) => j === k ? v : x); }); draw(); } }); s.classList.add('mid'); return s; });
  const q = slider({ label: 'Quality', value: o().q, min: 1, max: top, step: .5, say: v => `${num(v, 1)} of 10`, ends: ['Cheap to make', 'Well made'], onInput: v => { set('q', v); draw(); } });
  const loc = slider({ label: 'Materials from here', value: o().local, min: 0, max: 1, step: .1, say: v => pct(v), ends: ['All by train', 'All from town'], onInput: v => { set('local', v); draw(); } });
  draw();
  return h('div.cols.design', null, card(null, pic, h('label', { htmlFor: 'dname' }, h('b', null, 'What is it called?')), name, note), card('What is it?', kinds, h('h3.gap', null, 'What is it like?'), h('p.k-soft', null, 'People differ. Extremes please a few and put off the rest.'), styles), card('How is it made?', q, h('p.k-soft', null, top < 10 ? `Your workshop can reach ${num(top, 1)}. Research raises it.` : 'Your workshop can make anything.'), loc, h('p.k-soft', null, 'Local costs a little more. Some people care a lot.'), h('p.sumup', null, cost)));
}
const hoursOf = x => x < 1 ? many(Math.max(1, Math.round(x * 60)), 'minute') : many(+x.toFixed(1), 'hour') === '1 hour' ? '1 hour' : num(x, 1) + ' hours';

// ---- step 3: price and number ----
// id: 'new0' for something in the plan, or the id of a product already on sale.
export function editor(d, id) {
  const { E, S, me } = d, isNew = id.startsWith('new'), i = +id.slice(3), C = () => E.data.CATS[cur().cat], P = E.shop.mk(S).P;
  const cur = () => isNew ? planned(E, S, me, d.plan).Z.products[id] : draftOf(S.products[id], d.plan.products?.[id]);
  const set = (k, v) => d.edit(p => { if (isNew) p.new[i][k] = v; else ((p.products ||= {})[id] ||= {})[k] = v; });
  const p = cur(), base = C().base * P, step = base < 2000 ? 5 : base < 8000 ? 10 : 50, lo = Math.round(base * .4 / step) * step, hi = Math.round(base * 2.4 / step) * step;
  // price
  const where = h('div'), shelf = h('button.k-open', { type: 'button', onclick: () => shelfPanel(d, cur()) }, 'What else is on the shelf?');
  const pf = numberField({ label: 'Price', value: p.price, unit: '$', min: 1, max: Math.round(base * 40), step, onInput: v => { set('price', v); ps.set(v); draw(); } }), ps = slider({ label: 'Price', hideLabel: true, value: p.price, min: lo, max: hi, step, onInput: v => { set('price', v); pf.set(v); draw(); } });
  // number
  const room = h('p.k-soft'), lines = h('div'), firstPay = h('p'), u0 = costs(E, S, me, d.plan, id), topMake = Math.max(20, u0.most, p.make);
  const mf = numberField({ label: p.stock ? 'Make this many more' : 'Make this many', value: p.make, min: 0, max: 1e6, step: 5, onInput: v => { set('make', v); ms.set(v); draw(); } }), ms = slider({ label: 'How many', hideLabel: true, value: p.make, min: 0, max: topMake, onInput: v => { set('make', v); mf.set(v); draw(); } });
  const ad = d.stage.ads && numberField({ label: 'Adverts, every month', value: p.ads || 0, unit: '$', min: 0, max: Math.max(0, S.acc[me] || 0), step: 1000, over: 'You don’t have that much in the bank.', onInput: v => { set('ads', v); draw(); } });
  const out = h('div.forecast', { 'aria-live': 'polite' });
  function draw() {
    const x = cur(), u = costs(E, S, me, d.plan, id), left = x.price - u.tax - u.mat - (u.alone ? 0 : u.labour);
    swap(where, build({ of: x.price, fmt: c => usd(c, 2), onPart: q => explain(d.el, q.name, h('p', null, q.note)), parts: [
      { name: 'Sales tax', v: u.tax, color: 'var(--dusk)', note: `Shop prices include ${pct(u.rate, 1)} sales tax, set by the council. Of ${usd(x.price, 2)}, ${usd(u.tax, 2)} goes to the town.` },
      { name: 'Materials', v: u.mat, color: 'var(--b)', note: `Materials for one at quality ${num(x.q, 1)}, with ${pct(x.local)} bought in town. Better quality needs dearer materials.` },
      !u.alone && { name: 'Wages', v: u.labour, color: 'var(--plum)', note: `${hoursOf(u.each)} of work on each one, at what your staff earn. You pay wages by the month, so this only holds if everybody is busy.` },
      { name: left < 0 ? 'You lose' : 'Left for you', v: left, cls: left < 0 ? 'k-bad' : 'k-good', color: left < 0 ? 'var(--red)' : 'var(--leaf)', note: u.alone ? `What is left of ${usd(x.price, 2)} after tax and materials. Your own ${hoursOf(u.each)} of work on each one is unpaid, so it isn’t counted.` : `What is left of ${usd(x.price, 2)} after tax, materials and work. Rent, adverts and design come out of this.` }].filter(Boolean) }));
    swap(room, x.stock ? `${num(x.stock)} already on the shelf. ` : '', u.most >= x.make ? `There are enough hours for ${num(u.most)}.` : h('b.k-bad', null, `There are only enough hours for ${num(u.most)}.`));
    const z = spread(E, S, me, d.plan, id); swap(lines, z.hours > 0 && h('p.k-soft', null, `Keeping ${num(z.count)} products going takes ${num(z.hours)} hours a month.`), z.like.map(q => h('p.tipline', null, `Much like ${q.name}, so they share customers. This one draws about ${pct(q.part)} less.`)));
    const c = upfront(E, S, me, d.plan); swap(firstPay, 'You pay ', openable(d.el, usd(c.total), 'Paid before anything is sold', () => [list([...c.rows.map(r => [r.name, usd(r.v, 2)]), ['Total', usd(c.total, 2), 'sum'], ['You have', usd(c.cash, 2)]]), h('p', null, 'If there is not enough, wages are kept back first and fewer goods are made.')]), ' first', c.total > c.cash ? h('b.k-bad', null, `, but you only have ${usd(c.cash)}.`) : ` and have ${usd(c.cash)}.`);
  }
  const suggest = v => h('button.btn.alt.small', { type: 'button', onclick: () => { set('make', v); mf.set(v); ms.set(v); draw(); } }, `Make ${num(v)} instead`);
  d.onForecast(fc => {
    const x = cur(), f = fc?.prod?.[id]; if (!fc) return swap(out, h('p.k-soft', null, 'Rehearsing the month...')); if (!f) return swap(out, h('p', null, fc.error ? 'The rehearsal did not work this time. Your plan is safe.' : 'In the rehearsals it was never launched. Check you can pay for the design.'));
    // Things that keep are worth having spare; things that spoil are not.
    const have = f.made.mid + (x.stock || 0), want = f.want, keep = (E.firms.K.spoil?.[x.cat] || 0) < .2, aim = keep ? want.hi * 1.05 : want.mid * 1.05, tip = want.mid > have * 1.03 ? [`You may run out. About ${num(want.mid)} could sell${keep ? '' : ', and what is left over spoils'}.`, round5(Math.max(0, aim - (x.stock || 0)))] : have - want.mid > Math.max(4, want.mid * (keep ? .5 : .15)) && x.make ? [`About ${num(have - want.mid)} would be left over${keep ? '' : ', and most of that spoils'}.`, round5(Math.max(0, aim - (x.stock || 0)))] : null, most = costs(E, S, me, d.plan, id).most; if (tip) tip[1] = Math.min(tip[1], most);
    swap(out, h('p', null, 'How many people wanted, in ', openable(d.el, many(fc.n, 'rehearsal'), 'How the forecast is made', () => [h('p', null, `We ran ${monthName(S.t + 1)} ${fc.n} times with your plan and different luck each time. Every dot is one run.`), h('p', null, 'The real month uses luck nobody has seen. It also assumes the other company carries on as it is, which it may not.')]), ':'),
      dots({ values: f.want.all, line: { x: have, name: `You have ${num(have)}` }, label: `Between ${f.want.lo} and ${f.want.hi} wanted` }),
      list([['Sold', span(f.sold.lo, f.sold.hi)], ['Left at the end', span(f.stock.lo, f.stock.hi)], f.bad.hi > 0 && ['Spoiled', span(f.bad.lo, f.bad.hi)], f.lost.hi > 0 && ['Asked for after you ran out', span(f.lost.lo, f.lost.hi)], f.made.mid < x.make && ['Made, of ' + num(x.make), span(f.made.lo, f.made.hi)]]),
      tip && tip[1] !== x.make && h('div.tip', null, h('p', null, tip[0]), suggest(tip[1])));
  });
  draw();
  const extra = h('div.acts', null, isNew ? h('button.btn.alt.small', { type: 'button', onclick: () => d.go('products', { step: 2, id }) }, 'Change the design') : [h('button.btn.alt.small', { type: 'button', onclick: () => qualityPanel(d, id) }, 'Quality'), h('button.btn.alt.small', { type: 'button', onclick: () => surveyPanel(d, p.cat) }, 'Ask people'), d.stage.away && h('button.btn.alt.small', { type: 'button', onclick: () => awayPanel(d, id) }, 'Other towns')], h('button.btn.alt.small', { type: 'button', onclick: () => stop(d, id, isNew, i) }, isNew ? 'Scrap it' : 'Stop selling it'));
  return h('div.cols.price', null,
    card(null, h('div.who', null, h('span.pic', { html: label(p.cat, p.style) }), h('div', null, h('h3', null, p.name), h('p.k-soft', null, `${C().name}, quality ${num(p.q, 1)}`))), pf, ps, h('p.k-soft', null, 'Where the price goes'), where, shelf),
    card('How many?', mf, ms, room, lines, ad, ad && h('p.k-soft', null, `${pct(p.known)} of people know about it.`), firstPay, extra),
    card('What will probably happen', out));
}
async function stop(d, id, isNew, i) {
  if (!await confirm(d.el, { title: isNew ? 'Scrap this design?' : 'Stop selling it?', body: h('p', null, isNew ? 'Nothing has been spent on it yet.' : 'What is on the shelf is sold off for less than half of what it cost. It can’t be undone once the month runs.'), yes: isNew ? 'Scrap it' : 'Stop selling it', danger: true })) return;
  d.edit(p => { if (isNew) p.new.splice(i, 1); else { p.drop = [...new Set([...(p.drop || []), id])]; if (p.products) delete p.products[id]; } }); d.go('products');
}
// Everything else a shopper sees in this category. Prices on a shelf are public, the other player's too.
function shelfPanel(d, x) {
  const { E, S, me, ctx } = d, rows = E.shop.shelf(S, x.cat).filter(j => j.p.id !== x.id && j.p.firm !== me).sort((a, b) => a.price - b.price);
  explain(d.el, `On the shelf: ${E.data.CATS[x.cat].name.toLowerCase()}`, list([...rows.map(j => [h('span', null, h('b', null, j.p.name), ` from ${j.imp ? E.data.NEIGH[j.p.firm.slice(2)]?.name || 'out of town' : firmName(S, j.p.firm, ctx.names)}, quality ${num(j.p.q, 1)}`), usd(j.price, 2)]), [h('b', null, `${x.name}, quality ${num(x.q, 1)}`), usd(x.price, 2), 'sum']]), rows.length ? null : h('p', null, 'Nothing else. People will compare you with going without.'));
}
async function qualityPanel(d, id) {
  const { E, S, me } = d, p = S.products[id], top = S.firms[me].mem.top || 7; let v = d.plan.products?.[id]?.q ?? p.goal ?? p.q; const say = h('p'), draw = () => { const a = costs(E, S, me, d.plan, id), b = costs(E, S, me, { ...d.plan, products: { ...d.plan.products, [id]: { ...d.plan.products?.[id], q: v } } }, id); say.textContent = `Materials for one: ${usd(b.mat, 2)}, now ${usd(a.mat, 2)}. Work: ${hoursOf(b.each)}.`; }; draw();
  const ok = await panel(d.el, { title: `How well made is ${p.name}?`, body: [slider({ label: 'Quality to aim for', value: v, min: 1, max: top, step: .5, say: x => num(x, 1) + ' of 10', ends: ['Cheaper', 'Better'], onInput: x => { v = x; draw(); } }), say, h('p', null, `It is ${num(p.q, 1)} now. It can rise by half a point a month and fall by one. People notice, a little late.`)], yes: 'Use this', no: 'Leave it' });
  if (ok) { d.edit(q => { ((q.products ||= {})[id] ||= {}).q = v; }); d.redraw(); }
}
async function awayPanel(d, id) {
  const { E, S, me } = d, p = draftOf(S.products[id], d.plan.products?.[id]), now = { ...p.export, ...(d.plan.products?.[id]?.export || {}) }, u = costs(E, S, me, d.plan, id);
  const rows = Object.keys(E.data.NEIGH).map(t => { const N = E.data.NEIGH[t], out = h('p.k-soft'), draw = () => { const v = now[t] || 0; if (!v) return swap(out, `Not sold there. Theirs cost about ${usd(E.trade.quoteExport(S, p, t, p.price)?.rival || 0, 2)}.`); const q = E.trade.quoteExport(S, p, t, v, { unitCost: u.alone ? u.mat : u.total }); swap(out, q ? `${span(q.units[0], q.units[1])} next month, ${span(q.later[0], q.later[1])} once they know you. On their shelves it costs ${usd(q.shelf.total ?? q.shelf.price ?? v, 2)}. Costs ${usd(q.monthly)} a month${q.startCost ? ` and ${usd(q.startCost)} to begin` : ''}. ${q.note}` : ''); };
    draw(); return h('div.town', null, h('div', null, h('b', null, N.name), `, ${N.what}`), numberField({ label: `Price for ${N.name}, nothing for not sold`, hideLabel: true, value: now[t] || 0, unit: '$', min: 0, max: Math.round(E.data.CATS[p.cat].base * 40), onInput: v => { now[t] = v; draw(); } }), out); });
  if (await panel(d.el, { title: `Send ${p.name} by train`, wide: true, body: [h('p', null, 'This is the price you are paid at the station. Put 0 for towns you don’t want.'), rows], yes: 'Use these prices', no: 'Leave it' })) { d.edit(q => { ((q.products ||= {})[id] ||= {}).export = now; }); d.redraw(); }
}
// A survey: paid for next month, answered with next month's results. Small ones mislead, which is the engine's doing.
async function surveyPanel(d, cat) {
  const { E, S, me } = d, old = S.firms[me].mem.survey, name = c => E.data.CATS[c].name.toLowerCase(), now = d.plan.survey; let v = now?.cents || 30000;
  const lean = s => s.map((x, k) => Math.abs(x) < .12 ? null : (Math.abs(x) > .35 ? 'very ' : 'rather ') + STYLE[k][x > 0 ? 1 : 0].toLowerCase()).filter(Boolean).join(', ') || 'nothing in particular', n = h('p'), tell = () => { n.textContent = `That asks about ${many(E.shop.surveySize(S, v), 'household')}.`; }; tell();
  const r = await panel(d.el, { title: `Ask people about ${name(cat)}`, wide: true, no: now ? 'Keep it' : 'Not now', yes: 'Ask them', body: [old && h('div', null, h('p', null, h('b', null, `Last answers, from ${monthName(old.t)}: ${name(old.cat)}, ${many(old.asked, 'household')} asked`)), list(old.groups.map(g => [`${cap(g.group)} (${g.asked}): like it ${lean(g.style)}`, `${usd(g.spend)} a month`]))), numberField({ label: 'Spend', value: v, unit: '$', min: 7500, max: Math.max(7500, S.acc[me] || 0), step: 2500, hint: 'Ask more people and the answers mislead you less.', onInput: x => { v = x; tell(); } }), n, now && h('p', null, `A survey about ${name(now.cat)} is already in the plan. This replaces it.`)] });
  if (r) d.edit(p => { p.survey = { cat, cents: v }; });
}
