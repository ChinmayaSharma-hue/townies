// The desk: branches. Where the company has a shop, and what another one would cost and bring in. Costs and refusals come from the engine.
import { h, usd, num, many, card, list, table, confirm } from './kit.js';
import { planned, homesIn, branchGain } from './facts.js';
export function shops(d) {
  const { E, S, me } = d, f = S.firms[me], have = f.branches || [], adding = d.plan.branch || [], shutting = d.plan.closeBranch || [], rent = E.firms.K.rent * E.shop.mk(S).P;
  const toggle = (key, id) => { d.edit(p => { const a = new Set(p[key] || []); a.has(id) ? a.delete(id) : a.add(id); if (a.size) p[key] = [...a]; else delete p[key]; }); d.redraw(); };
  const name = id => S.map.districts.find(x => x.id === id)?.name || 'A part of town', btn = (t, label, f, c = '') => h('button.btn.small' + c, { type: 'button', 'aria-label': label, onclick: f }, t);
  // what there is now
  const one = E.firms.branchQuote(S, f, have[0]?.d ?? -1), staff = E.state.staffOf(planned(E, S, me, d.plan).Z, me).length, home = !staff && !have.length, after = have.length - shutting.length + adding.length;
  const shut = async b => { if (shutting.includes(b.d)) return toggle('closeBranch', b.d); if (await confirm(d.el, { title: `Close the shop in ${name(b.d)}?`, body: h('p', null, `The rent of ${usd(one.rent)} a month stops. What you paid to open it does not come back, and opening there again costs the full price.`), yes: 'Close it' })) toggle('closeBranch', b.d); };
  const now = card('Your shops', list([['Your workshop', home ? 'at home, no rent' : `${usd(rent)} a month`], ...have.map(b => [h('span', null, name(b.d), h('span.k-soft', null, shutting.includes(b.d) ? ', closing' : `, ${many(homesIn(S, b.d), 'home')}`)), h('span.with', null, `${usd(one.rent)} a month`, btn(shutting.includes(b.d) ? 'Keep it' : 'Close', `${shutting.includes(b.d) ? 'Keep' : 'Close'} ${name(b.d)}`, () => shut(b), '.alt'))]), ...adding.map(id => [h('span', null, name(id), h('span.k-soft', null, ', opening')), h('span.with', null, `${usd(one.rent)} a month`, btn('Cancel', `Cancel ${name(id)}`, () => toggle('branch', id), '.alt'))])]),
    h('p.k-soft', null, 'People buy more readily from a shop near home. All your products are in every one of them.'), h('p.k-soft', null, `Each branch also takes ${num(one.hours)} hours of work a month to look after.`),
    home && h('p', null, `You work from home and pay no rent. With a branch you pay for a workshop too: ${usd(rent)} a month.`));
  // where else
  const rows = S.map.districts.filter(x => x.zone !== 'works' && !have.some(b => b.d === x.id) && !adding.includes(x.id)).map(x => ({ x, q: E.firms.branchQuote(S, f, x.id), g: branchGain(E, S, me, d.plan, x.id) })).sort((a, b) => b.g.left - a.g.left || a.x.id - b.x.id);
  const full = adding.length >= 3 ? 'Three in one month is the most.' : have.length + adding.length >= E.firms.K.branch.max ? 'That is as many as one company can look after.' : '', cash = (S.acc[me] || 0) + (d.plan.borrow || 0) + (d.plan.invest || 0), cost = one.cost;
  const where = card('Open another', h('p', null, `${usd(cost)} to open, then ${usd(one.rent)} a month. Half the price buys fittings that count as machines; the other half is gone.`),
    (full || cash < cost * (adding.length + 1)) && h('p.k-bad', { role: 'status' }, full || `You have ${usd(cash)}${adding.length ? `, and need ${usd(cost * adding.length)} for what you are already opening` : ''}.`),
    table({ cols: [{ name: 'Part of town', get: r => r.x.name }, { name: 'Homes', right: 1, get: r => num(r.q.homes) }, { name: 'More sold', right: 1, get: r => usd(Math.round(r.g.money / 1000) * 1000) }, { name: 'Left after rent', right: 1, get: r => h('span' + (r.g.left < 0 ? '.k-bad' : '.k-good'), null, usd(Math.round(r.g.left / 1000) * 1000)) }, { name: '', right: 1, get: r => r.q.ok && !full && cash >= cost * (adding.length + 1) ? btn('Open', `Open in ${r.x.name}`, () => toggle('branch', r.x.id)) : '' }], rows, empty: 'There is nowhere else to open yet. New streets come from the town hall.' }),
    rows.length > 0 && h('p.k-soft', null, 'Both are guesses for one month, at today’s prices, if you make enough to fill the shelves. Materials and sales tax are already taken off the second.'));
  return h('div.shops', null, now, where);
}
