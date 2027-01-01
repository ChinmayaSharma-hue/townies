// Facts for the play screens, read from the town and laid out. Nothing here changes the town, and no economics is worked out here:
// costs and limits come from the engine's own helpers, called on a shallow copy of the town that has the plan in it.
export const mine = (S, me) => S.firms[me];
// The calendar the host page uses: the first month is March.
const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'];
export const monthName = t => MONTHS[(t - 1 + 1200) % 12], monthYear = t => `${monthName(t)}, year ${Math.floor((t - 1) / 12) + 1}`;
export const last = a => a && a.length ? a[a.length - 1] : null;
// A player's company is called after them until the engine lets them name it.
export const firmName = (S, id, names) => { const f = S.firms[id]; return !f ? 'A company that has closed' : f.kind === 'player' && f.name === 'Company ' + id ? names[id] + '’s company' : f.name; };

// What has opened so far. One new system at a time (PLAN.md): an evening is three months. A town big enough for the exchange has everything.
export function stage(E, S) {
  const all = E.exchange.isOpen(S), t = S.t, on = n => all || t >= n;
  return { ads: on(1), more: on(3), people: on(3), bank: on(3), research: on(6), owners: on(6), away: on(9), shops: on(12), floor: all };
}
export const OPENED = { 1: 'Adverts are open: tell people your product exists.', 3: 'Now open: staff, bank loans, machines, and more than one product.', 6: 'Now open: research, paying yourself and dividends.', 9: 'Now open: selling to the other towns by rail.', 12: 'Now open: branches. Your company can have a shop in another part of town.' };

// The product as it will be next month, with the plan's changes in it.
export const draftOf = (p, x = {}) => ({ ...p, price: x.price ?? p.price, make: typeof x.make === 'number' ? x.make : p.make, ads: x.ads ?? p.ads, q: x.q ?? p.goal ?? p.q });
export const newDraft = (S, me, o, i) => ({ id: 'new' + i, firm: me, cat: o.cat, kind: o.kind, name: o.name, q: o.q, style: o.style, local: o.local, price: o.price, make: o.make, ads: o.ads || 0, export: {}, stock: 0, val: 0, known: .3, rep: .5, buzz: 0, born: S.t + 1, hist: [], fresh: true });
// The branches the plan opens: [{ q: the engine's quote, at: the part of town }].
export const opens = (E, S, f, plan) => (plan.branch || []).map(id => ({ q: E.firms.branchQuote(S, f, id), at: S.map.districts.find(x => x.id === id) })).filter(o => o.q.ok);
export const homesIn = (S, id) => S.homes.filter(k => k.d === id && k.hh).length;
// What one more branch would add in a month: sales, and what is left of them after materials, sales tax and its rent. A sample of homes, the same ones with and without it.
export function branchGain(E, S, me, plan, id) {
  const a = planned(E, S, me, plan), b = planned(E, S, me, { ...plan, branch: [...(plan.branch || []), id] }), step = Math.max(1, Math.floor(S.hh.length / 200)), q = E.firms.branchQuote(S, S.firms[me], id); let money = 0, left = -q.rent;
  for (const p of a.products) { const c = costs(E, S, me, plan, p.id), n = E.shop.expect(b.Z, p, {}, step).units - E.shop.expect(a.Z, p, {}, step).units; money += n * p.price; left += n * (p.price - c.tax - c.mat); }
  return { money, left };
}
// A copy of the town with the plan applied as far as it can be known beforehand: products, machines, people let go and people wanted.
export function planned(E, S, me, plan) {
  const f = S.firms[me], drop = new Set(plan.drop || []), prods = { ...S.products }, ids = [];
  for (const id of f.products) if (!drop.has(id)) { prods[id] = draftOf(S.products[id], plan.products?.[id]); ids.push(id); }
  (plan.new || []).forEach((o, i) => { prods['new' + i] = newDraft(S, me, o, i); ids.push('new' + i); });
  const opening = opens(E, S, f, plan), shut = new Set(plan.closeBranch || []), branches = [...(f.branches || []).filter(b => !shut.has(b.d)), ...opening.map(({ at }) => ({ d: at.id, x: at.x, y: at.y, since: S.t }))];
  const g = { ...f, products: ids, branches, plant: f.plant + (plan.plant || 0) + opening.reduce((a, o) => a + Math.round(o.q.cost * .5), 0), wage: plan.wage ?? f.wage, jobs: plan.jobs ?? f.jobs }, gone = new Set(plan.fire || []);
  const now = E.state.staffOf(S, me).length, want = Math.max(0, g.jobs - (now - gone.size));
  let hh = gone.size ? S.hh.map(h => h.people.some(p => gone.has(p.id)) ? { ...h, people: h.people.map(p => gone.has(p.id) ? { ...p, job: null } : p) } : h) : S.hh;
  if (want) hh = hh.concat({ id: 'h0', people: Array.from({ length: want }, (_, i) => ({ id: 'r0' + i, age: 30, stage: 'adult', job: me, skill: 1, wage: g.wage, since: S.t })) });
  const Z = { ...S, firms: { ...S.firms, [me]: g }, products: prods, hh }; return { Z, f: g, ids, products: ids.map(id => prods[id]) };
}
// What one costs, and how many the hours allow if only this product is made.
export function costs(E, S, me, plan, id) {
  const { Z, f } = planned(E, S, me, plan), p = Z.products[id], cap = E.firms.capacity(Z, f), u = E.firms.unitCost(Z, f, p, cap), each = E.firms.hoursEach(S, f, p);
  let other = 0; for (const q of f.products) if (q !== id) other += (Z.products[q].make || 0) * E.firms.hoursEach(S, f, Z.products[q]);
  const tax = S.council.tax.sales || 0;
  return { ...u, each, hours: cap.hours, most: Math.max(0, Math.floor((cap.hours - other) / each)), alone: !E.state.staffOf(Z, me).length, tax: Math.round(p.price * tax / (1 + tax)), rate: tax, factor: cap.factor };
}
// What having several products costs: hours lost to keeping them all going, and custom shared with near-copies of your own.
export function spread(E, S, me, plan, id) {
  const { Z, f, ids } = planned(E, S, me, plan), hours = ids.length > 1 ? Math.round(E.firms.capacity(Z, { ...f, products: ids.slice(0, 1) }).hours - E.firms.capacity(Z, f).hours) : 0;
  const p = Z.products[id], n = T => E.shop.shelf(T, p.cat).find(x => x.p.id === id)?.n || 1, all = n(Z), like = ids.filter(q => q !== id && Z.products[q].cat === p.cat).map(q => { const { [q]: _, ...rest } = Z.products; return { name: Z.products[q].name, part: 1 - n({ ...Z, products: rest }) / all }; }).filter(x => x.part > .08);
  return { count: ids.length, hours, like };
}
// Everything the plan pays for before a single thing is sold.
export function upfront(E, S, me, plan) {
  const { Z, f, products } = planned(E, S, me, plan), cap = E.firms.capacity(Z, f), rows = []; let need = 0; for (const p of products) need += p.make * E.firms.hoursEach(S, f, p); const part = need > cap.hours ? cap.hours / need : 1;
  const row = (name, v, note) => { if (v > 0) rows.push({ name, v: Math.round(v), note }); };
  (plan.new || []).forEach(o => row(`Designing ${o.name || o.kind}`, E.firms.designFee(S, o.cat, o.q), 'Paid once, when a product is launched. Finer things cost more to design.'));
  for (const p of products) row(`Materials for ${p.name}`, Math.floor(p.make * part) * E.firms.unitCost(Z, f, p, cap).mat, `${Math.floor(p.make * part)} at ${(E.firms.unitCost(Z, f, p, cap).mat / 100).toFixed(2)} dollars each.`);
  opens(E, S, S.firms[me], plan).forEach(o => row(`Opening in ${o.at.name}`, o.q.cost, 'Paid once. Half becomes fittings, which count as machines.'));
  row('Adverts', products.reduce((a, p) => a + (p.ads || 0), 0), 'Spent at the start of the month.'); row('Machines', plan.plant || 0); row('Research', plan.research || 0); row('Survey', plan.survey?.cents || 0);
  row('Wages', E.state.staffOf(Z, me).reduce((a, s) => a + s.p.wage, 0), 'Everyone you employ, and the people you hope to hire at the pay you offer.');
  return { rows, total: rows.reduce((a, r) => a + r.v, 0), cash: (S.acc[me] || 0) + (plan.borrow || 0) + (plan.invest || 0), need, hours: cap.hours, part };
}

// ---- statements, to the cent ----
export const LINES = {
  sales: ['Sales in town', 'What residents paid you, sales tax included.'],
  export: ['Sales to other towns', 'What came in from buyers up and down the railway line.'],
  other: ['Other income and losses', 'One-off things: subsidies, clearing old stock, gains and losses on machines or shares.'],
  cogs: ['Materials in what was sold', 'Materials become a cost only when the goods are sold or spoil. Until then they count as stock, which you still own.'],
  wages: ['Wages', 'What your staff were paid, and half a month’s pay to anyone let go.'],
  founder: ['Your own pay', 'What you chose to pay yourself.'], rent: ['Rent', 'For your premises.'], ads: ['Adverts', 'Half goes to the Paper Shop, half out of town.'],
  power: ['Heat and light', 'Goes up with your machines and your sales.'], design: ['Design, research and surveys', 'Design is paid once for each new product.'],
  fees: ['Fees', 'Agents, brokers, listing costs and goods sent back.'], interest: ['Interest', 'What the bank charged for your loans.'],
  wear: ['Wear on machines', 'Machines lose about one per cent of their value a month. No money leaves the bank for this.'], tax: ['Taxes', 'Sales tax on everything sold in town, and profit tax when there is a profit.'],
};
const KEEP = new Set(['t', 'profit', 'cash', 'stock', 'plant', 'inv', 'debt', 'eq']);
// One month of f.hist as three statements. Lines the engine adds later still show, so the sums always tie.
export function statement(f, i = f.hist.length - 1) {
  const m = f.hist[i]; if (!m) return null; const start = m.eq - m.profit;
  // The first month has no earlier entry: the company began with the founder's money in the bank and nothing else.
  const was = f.hist[i - 1] || (m.t === f.born + 1 ? { cash: start, stock: 0, plant: 0, inv: 0, debt: 0, eq: start } : null);
  const keys = [...Object.keys(LINES).filter(k => m[k]), ...Object.keys(m).filter(k => !KEEP.has(k) && !LINES[k] && typeof m[k] === 'number' && m[k])];
  const income = keys.map(k => ({ k, name: LINES[k]?.[0] || k, v: m[k], note: LINES[k]?.[1] || '' })), sum = income.reduce((a, r) => a + r.v, 0);
  const own = [['cash', 'Money in the bank'], ['stock', 'Stock, at what it cost'], ['plant', 'Machines, after wear'], ['inv', 'Shares in other companies, at cost']].map(([k, name]) => ({ k, name, v: m[k] || 0 })), total = own.reduce((a, r) => a + r.v, 0);
  let flow = null; if (was) { const d = k => (m[k] || 0) - (was[k] || 0), wear = -(m.wear || 0), owners = d('eq') - m.profit;
    flow = [{ k: 'profit', name: 'Profit', v: m.profit, note: 'From the income statement.' }, { k: 'wear', name: 'Add back wear on machines', v: wear, note: 'It lowered profit, but no money left the bank.' }, { k: 'stock', name: d('stock') > 0 ? 'Put into stock' : 'Came out of stock', v: -d('stock'), note: 'Materials you have paid for and not yet sold.' }, { k: 'plant', name: 'Machines bought', v: -(d('plant') + wear), note: 'Money that is now machines.' }, { k: 'inv', name: 'Shares in other companies', v: -d('inv') }, { k: 'debt', name: d('debt') < 0 ? 'Loans paid back' : 'Borrowed', v: d('debt') }, { k: 'owners', name: owners < 0 ? 'Paid to owners' : 'Put in by owners', v: owners, note: 'Dividends, buybacks and new shares. Not part of profit.' }].filter(r => r.v || r.k === 'profit'); }
  const moved = flow && flow.reduce((a, r) => a + r.v, 0);
  return { t: m.t, income, profit: m.profit, own, total, debt: m.debt || 0, eq: m.eq, flow, moved, before: was ? was.cash : null, after: m.cash, ties: sum === m.profit && total - (m.debt || 0) === m.eq && (!flow || was.cash + moved === m.cash) };
}
