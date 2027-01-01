// Rehearsals: next month, run several times with different luck and your plan in it. The engine does all of it, so a forecast can never
// disagree with the rules. The real month uses other luck, so this gives nothing away. The other company is assumed to carry on as it is.
export function once(E, json, me, plan, k) {
  const Z = JSON.parse(json), had = new Set(Z.firms[me].products); Z.sim = 1; Z.seed = (Z.seed + 104729 * (k + 1)) | 0; Z.rs = {};
  E.month(Z, { [me]: plan });
  const f = Z.firms[me], line = f.hist[f.hist.length - 1], prod = {}, left = f.products.filter(id => !had.has(id));
  const tell = p => { const x = p.hist[p.hist.length - 1]; return { made: x.made || 0, sold: x.sold, lost: x.lost, sent: x.sent || 0, stock: x.stock, bad: x.bad || 0, price: p.price }; };
  for (const id of f.products) if (had.has(id)) prod[id] = tell(Z.products[id]);
  (plan.new || []).forEach((o, i) => { const j = left.findIndex(id => Z.products[id].cat === o.cat && Z.products[id].name === o.name); if (j >= 0) prod['new' + i] = tell(Z.products[left.splice(j, 1)[0]]); });
  return { line, prod, staff: E.state.staffOf(Z, me).length, used: f.mem.used };
}
// The middle of the road: drop the best and worst few, and say how many were inside.
export function band(values) { const a = values.slice().sort((x, y) => x - y), cut = Math.round(a.length * .07), b = a.slice(cut, a.length - cut); return { lo: b[0], mid: a[a.length >> 1], hi: b[b.length - 1], in: b.length, of: a.length, all: a }; }
// From single runs to ranges: one for the company, and one for each product (new ones are called new0, new1 ...).
export function digest(runs) {
  const of = f => band(runs.map(f)), ids = [...new Set(runs.flatMap(r => Object.keys(r.prod)))], prod = {};
  for (const id of ids) { const r = runs.filter(x => x.prod[id]); if (!r.length) continue; const b = f => band(r.map(x => f(x.prod[id]))); prod[id] = { sold: b(x => x.sold), made: b(x => x.made), lost: b(x => x.lost), stock: b(x => x.stock), bad: b(x => x.bad), sent: b(x => x.sent), want: b(x => x.sold + x.lost) }; }
  return { n: runs.length, profit: of(r => r.line.profit), cash: of(r => r.line.cash), sales: of(r => (r.line.sales || 0) + (r.line.export || 0)), staff: of(r => r.staff), used: of(r => r.used || 0), prod };
}
