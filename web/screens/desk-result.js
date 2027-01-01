// The desk: what happened last month, on one page.
import { h, swap, usd, num, many, pct, card, list, choices, swing, build, openable } from './kit.js';
import { statement, last, firmName, monthName, OPENED } from './facts.js'; import { label } from './art.js';
const WHY = { price: 'Price', quality: 'Quality', style: 'Style', known: 'Being known', place: 'Being near', name: 'Reputation', newness: 'Being new', habit: 'Habit' };
const HELP = { price: 'People found it dear. A lower price, or better quality for the same price, would help.', quality: 'Others are better made. You can raise the quality a little each month.', style: 'The style is not what most people here like.', known: 'Too few people have heard of it. Adverts help, and so does every sale.', place: 'It loses a little for where it comes from. Local materials help.', name: 'Your company is still new to people. That improves with good value, and by not running out.', newness: 'People have got used to it. Something new would wake them up.', habit: 'People mostly buy what they bought last time. That starts to work for you once they buy yours.' };
export const headline = (p, x) => x.sold + (x.sent || 0) === 0 ? `Nobody bought ${p.name}.` : x.lost > 0 ? `${p.name} sold out at ${num(x.sold)}.` : `You sold ${num(x.sold)} of ${num(x.sold + x.stock + (x.bad || 0))}.`;
// Answers the engine gave to last month's requests, with its reasons.
export function answers(E, S, me, names) {
  const a = [], f = S.firms[me], L = S.last || {}, $ = c => usd(c);
  for (const t of S.people.talk || []) if (t.firm === me) a.push(t.kind === 'fired' ? t.why : t.yes ? `${t.name} joined you. ${t.why}` : `${t.name} said no. ${t.why}`);
  if (f.mem.unfilled) a.push(`${many(f.mem.unfilled, 'job')} stayed empty. A higher wage offer would help.`);
  for (const id of f.products) { const p = S.products[id]; if (p.made < p.make) a.push(`You wanted ${num(p.make)} of ${p.name} and made ${num(p.made)}: ${f.mem.used >= 1 ? 'there were not enough hours' : 'there was not enough money for materials'}.`); }
  const dv = L['dividend' + me]; if (dv) a.push(dv.paid < dv.want ? `You asked to pay owners ${$(dv.want)} and ${dv.paid ? 'paid ' + $(dv.paid) : 'nothing was paid'}. Dividends can only come from past profit, with six weeks of bills left in the bank.` : `Owners were paid ${$(dv.paid)}.`);
  const li = L['list' + me]; if (li) a.push(li.ok ? `You sold ${num(li.sold)} shares at ${usd(li.price, 2)} and raised ${$(li.raised)}.` : `The share sale did not happen. ${(li.why || []).join(' ')}`);
  const bid = L['bid' + me]; if (bid) a.push(bid.ok ? 'Your bid went through.' : `Your bid failed. ${(bid.why || []).join(' ')}`);
  return a;
}
export function results(d) {
  const { E, S, me, ctx } = d, f = S.firms[me], m = statement(f), t = S.t; if (!m) return h('p', null, 'Your first month has not run yet.');
  const prods = f.products.map(id => S.products[id]).filter(p => last(p.hist)), came = m.income.filter(r => r.v > 0), went = m.income.filter(r => r.v < 0), total = came.reduce((a, r) => a + r.v, 0);
  const COL = { cogs: 'var(--b)', tax: 'var(--dusk)', wages: 'var(--plum)', design: '#a8642a', ads: '#a8642a' };
  const top = prods.slice().sort((a, b) => last(b.hist).sold * b.price - last(a.hist).sold * a.price)[0], x = top && last(top.hist);
  const head = !prods.length ? 'You had nothing on sale.' : prods.length === 1 ? headline(top, x) : m.profit >= 0 ? `A profit, led by ${top.name}.` : `A loss, though ${top.name} did best.`;
  const open = (r) => h('p', null, r.note || ''), fig = (name, v, title, body, cls) => h('div', { className: cls || '' }, h('span', null, name), openable(d.el, v, title, body));
  const left = card(null, h('h2', null, head), h('div.k-figs', null,
    fig(m.profit < 0 ? 'Loss' : 'Profit', usd(Math.abs(m.profit)), `${m.profit < 0 ? 'Loss' : 'Profit'} in ${monthName(t)}`, () => [list([...m.income.map(r => [r.name, usd(r.v, 2)]), [m.profit < 0 ? 'Loss' : 'Profit', usd(m.profit, 2), 'sum']]), h('p', null, 'The full statements are under Books.')], m.profit < 0 ? 'k-bad' : 'k-good'),
    fig('In the bank', usd(m.after), 'Money in the bank', () => list([['At the start', usd(m.before, 2)], ...(m.flow || []).map(r => [r.name, usd(r.v, 2)]), ['At the end', usd(m.after, 2), 'sum']])),
    fig('Taken in', usd(total), 'Money taken in', () => list([...came.map(r => [r.name, usd(r.v, 2)]), ['Total', usd(total, 2), 'sum']]))),
    h('h3.gap', null, 'Where it went'), total || went.length ? build({ of: Math.max(total, 1), onPart: r => import('./kit.js').then(k => k.explain(d.el, r.name, open(r))), parts: [...went.map(r => ({ name: r.name, v: -r.v, note: r.note, color: COL[r.k] || 'var(--dusk)' })), { name: m.profit < 0 ? 'Loss' : 'Left for you', v: m.profit, note: 'Sales less all the costs above. Stock you still own is not a cost yet.', cls: m.profit < 0 ? 'k-bad' : 'k-good', color: m.profit < 0 ? 'var(--red)' : 'var(--leaf)' }] }) : h('p', null, 'No money moved.'),
    m.profit < 0 && -(m.income.find(r => r.k === 'wages')?.v || 0) > total * .5 ? h('p.tipline', null, h('b', null, 'Mostly wages. '), 'You employ more people than your sales can pay for. Sell more, or employ fewer, under People.') : null);
  const say = answers(E, S, me, ctx.names), box = h('div'), show = id => swap(box, why(d, S.products[id]));
  const right = card(prods.length > 1 ? 'Why' : null, prods.length > 1 && choices({ label: 'Product', items: prods.map(p => ({ id: p.id, name: p.name })), value: top.id, onPick: show }), box); if (top) show(top.id); else swap(box, h('p', null, 'Make something this month and the reasons will show up here.'));
  const news = [OPENED[t] && !E.exchange.isOpen(S) ? OPENED[t] : null, ...say].filter(Boolean);
  return h('div.cols.result', null, h('div.stack', null, left, news.length ? card('Also', h('ul.also', null, news.map(n => h('li', null, n)))) : null), right);
}
function why(d, p) {
  const { E, S } = d, x = last(p.hist), y = E.shop.why(S, p.id), parts = y ? Object.entries(y.parts).filter(([, v]) => Math.abs(v) >= 3).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])) : [], worst = parts.filter(r => r[1] < 0)[0], who = p.who || {}, all = (who.young || 0) + (who.middle || 0) + (who.older || 0);
  const big = (...k) => k.map(q => [q, who[q] || 0]).sort((a, b) => b[1] - a[1])[0], AGE = { young: 'under 35', middle: '35 to 59', older: '60 or over' }, age = big('young', 'middle', 'older'), purse = big('careful', 'comfortable', 'well off');
  const miss = [x.lost > 0 && `${many(x.lost, 'more was', 'more were')} wanted after you ran out.`, x.stock > 0 && `${num(x.stock)} left on the shelf.`, x.bad > 0 && `${num(x.bad)} spoiled.`, x.sent > 0 && `${num(x.sent)} went to other towns.`].filter(Boolean).join(' ');
  return [h('div.who', null, h('span.pic', { html: label(p.cat, p.style) }), h('div', null, h('h3', null, `${p.name}, ${usd(x.price, 2)}`), h('p', null, `${num(x.sold)} sold. ${miss || 'Nothing left over and nobody missed out.'}`))),
    parts.length ? [h('h3.gap', null, 'What helped and what hurt'), swing({ rows: parts.slice(0, 6).map(([k, v]) => ({ name: WHY[k] || k, v, note: HELP[k] })) }), h('p.k-soft', null, 'Compared with what else people could buy.')] : null,
    worst && h('p.tipline', null, h('b', null, 'Most useful next: '), HELP[worst[0]] || ''),
    all > 4 && h('p', null, `Most buyers were ${AGE[age[0]]} (${pct(age[1] / all)}) and ${purse[0]} (${pct(purse[1] / all)}).`)];
}
