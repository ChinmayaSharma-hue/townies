// The desk: income statement, balance sheet and cash flow for any month kept, tied to the cent. Every line opens.
import { h, swap, usd, acct, card, columnChart, explain } from './kit.js';
import { statement, monthName, monthYear } from './facts.js';
export function books(d) {
  const f = d.S.firms[d.me], H = f.hist; if (!H.length) return card('Your books', h('p', null, 'The books open after your first month. You start with $30,000 of your own money in the bank.'));
  let i = H.length - 1; const box = h('div.cols.books'), at = h('b'), back = h('button.btn.alt.small', { type: 'button', onclick: () => go(i - 1) }, 'Earlier'), next = h('button.btn.alt.small', { type: 'button', onclick: () => go(i + 1) }, 'Later');
  const trend = (name, note, get) => { const a = H.slice(-12); explain(d.el, name, note && h('p', null, note), columnChart({ series: [{ name, color: 'var(--b)', y: a.map(get) }], x: a.map(m => monthName(m.t).slice(0, 3)), fmt: c => usd(c, 0), label: `${name}, month by month` })); };
  const row = (r, get) => h('tr', null, h('th', { scope: 'row' }, h('button.k-open', { type: 'button', onclick: () => trend(r.name, r.note, get) }, r.name)), h('td.r', null, acct(r.v)));
  const sum = (name, v) => h('tr.sum', null, h('th', { scope: 'row' }, name), h('td.r', null, acct(v))), tab = (...rows) => h('table.k-table', null, h('tbody', null, rows));
  const flowAt = k => m => { const s = statement(f, H.indexOf(m)); return s.flow?.find(r => r.k === k)?.v || 0; };
  function go(n) {
    i = Math.max(0, Math.min(H.length - 1, n)); back.disabled = !i; next.disabled = i === H.length - 1; const s = statement(f, i); at.textContent = monthYear(s.t);
    swap(box, card('Income statement', h('p.k-soft', null, 'What you earned and what it cost'), tab(s.income.map(r => row(r, m => m[r.k] || 0)), sum(s.profit < 0 ? 'Loss' : 'Profit', s.profit))),
      card('Cash flow', h('p.k-soft', null, 'Why the bank balance moved'), s.flow ? tab(h('tr', null, h('th', null, 'Bank at the start'), h('td.r', null, acct(s.before))), s.flow.map(r => row(r, flowAt(r.k))), sum('Bank at the end', s.after)) : h('p', null, 'The month before this one is no longer kept, so there is nothing to compare with.')),
      card('Balance sheet', h('p.k-soft', null, 'What you own, and who it belongs to'), tab(s.own.filter(r => r.v || r.k === 'cash').map(r => row(r, m => m[r.k] || 0)), sum('Everything you own', s.total), row({ name: 'Owed to the bank', v: s.debt }, m => m.debt || 0), row({ name: 'Belongs to the owners', v: s.eq, note: 'What is left after every debt: the money owners put in, plus all profit, less what was paid out.' }, m => m.eq), sum('Debts and owners together', s.debt + s.eq)), h('p', { className: s.ties ? 'k-good' : 'k-bad' }, s.ties ? 'All three agree to the cent.' : 'These do not agree. That is a fault in the game, not in your company.')));
  }
  go(i); return h('div.stack.fill', null, h('div.bar', null, back, at, next, h('span', null, 'Brackets mean money going out. Press a line to see its history.')), box);
}
