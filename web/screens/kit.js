// A small shared kit for the screens that show figures: numbers, fields, sliders, tables, charts, panels. Look: kit.css (pull it in with @import).
// Nothing here knows about the economy. Money comes in as whole cents and is only ever formatted.
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  return fill(e, props, kids);
}
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, props, ...kids) { const e = document.createElementNS(NS, tag); return fill(e, props, kids); }
function fill(e, props, kids) {
  for (const k in props || {}) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style' && typeof v === 'object') for (const c in v) e.style.setProperty(c, v[c]); else if (k in e && !(e instanceof SVGElement) && !['list', 'form', 'role'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  add(e, kids); return e;
}
export const add = (e, ...kids) => { for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) e.append(k); return e; };
export const swap = (e, ...kids) => { e.replaceChildren(); return add(e, kids); };
export const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// ---- numbers ----
const nf = d => new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), NF = [nf(0), nf(1), nf(2)];
export const num = (n, d = 0) => NF[d].format(n || 0);
// usd(c) picks cents for small sums and whole dollars for large ones. d forces it. usd(c, 2) always ties to the cent.
export const usd = (c, d) => { c = Math.round(c || 0); const a = Math.abs(c); d ??= a >= 100000 || a % 100 === 0 ? 0 : 2; return (c < 0 && Math.round(a / (d ? 1 : 100)) ? '-' : '') + '$' + NF[d].format(a / 100); };
export const acct = c => { c = Math.round(c || 0); const t = NF[2].format(Math.abs(c) / 100); return c < 0 ? '(' + t + ')' : t; };       // accountants' brackets, always to the cent
export const plus = (c, d) => (c > 0 ? '+' : '') + usd(c, d);
export const pct = (x, d = 0) => num(x * 100, d) + '%';
export const many = (n, one, more) => num(n) + ' ' + (Math.round(n) === 1 ? one : more || one + 's');
export const span = (a, b, f = num) => f(a) === f(b) ? f(a) : f(a) + ' to ' + f(b);
export const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;

// ---- fields that can't hold nonsense ----
let uid = 0;
// unit '$' means value, min, max and step are cents. onInput gets a good value every time; anything typed wrong is ignored and put right on leaving the field.
export function numberField({ label, value, min = 0, max = 1e12, step, unit = '', dp, onInput, hint, hideLabel, over }) {
  const cash = unit === '$', d = dp ?? (cash ? 2 : 0), k = cash ? 100 : 1, id = 'kf' + ++uid; step ??= cash ? 10 : 1; let v = value;
  const show = x => cash ? num(x / 100, x % 100 ? 2 : d === 2 && max < 200000 ? 2 : 0) : num(x, d);
  const note = h('p.k-note', { id: id + 'n', role: 'status' }, hint || '');
  const i = h('input.k-num', { id, type: 'text', inputMode: 'decimal', autocomplete: 'off', value: show(v), 'aria-describedby': id + 'n', size: 7 });
  const take = (x, quiet) => { const r = Math.round(x * k * (cash ? 1 : 10 ** d)) / (cash ? 1 : 10 ** d), c = clamp(r, min, max); note.textContent = r > max ? over || `The most is ${cash ? usd(max) : num(max, d)}.` : r < min ? `The least is ${cash ? usd(min) : num(min, d)}.` : hint || ''; if (c !== v) { v = c; if (!quiet) onInput?.(v); } };
  const read = () => { const t = i.value.replace(/[$,\s]/g, ''); if (t === '') return null; const x = Number(t); return Number.isFinite(x) && /^-?\d*\.?\d*$/.test(t) ? x : null; };
  i.addEventListener('input', () => { const x = read(); const odd = x === null && i.value.trim() !== ''; i.classList.toggle('bad', odd); if (odd) note.textContent = `That is not a number. Keeping ${cash ? usd(v) : show(v)}.`; if (x !== null) take(x); });
  i.addEventListener('blur', () => { i.classList.remove('bad'); i.value = show(v); }); i.addEventListener('focus', () => i.select());
  i.addEventListener('keydown', e => { const m = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (m) { e.preventDefault(); take((v + m * step * (e.shiftKey ? 10 : 1)) / k); i.value = show(v); } if (e.key === 'Enter') i.blur(); });
  const box = h('div.k-field', null, label && h('label', { htmlFor: id, className: hideLabel ? 'k-sr' : '' }, label), h('span.k-box', null, cash && h('i', null, '$'), i, unit && !cash && h('i', null, unit)), note);
  box.set = x => { v = clamp(x, min, max); if (document.activeElement !== i) i.value = show(v); }; box.get = () => v; box.limits = (a, b) => { min = a; max = b; }; return box;
}
export function slider({ label, value, min, max, step = 1, ends, say, onInput, hideLabel }) {
  const id = 'ks' + ++uid, out = h('output', { htmlFor: id }), i = h('input', { id, type: 'range', min, max, step, value });
  const paint = () => { i.style.setProperty('--at', (max > min ? (i.value - min) / (max - min) * 100 : 0) + '%'); if (say) { out.textContent = say(+i.value); i.setAttribute('aria-valuetext', out.textContent); } };
  i.value = value; i.addEventListener('input', () => { paint(); onInput?.(+i.value); }); paint();
  const box = h('div.k-slider', null, h('div.k-top', null, h('label', { htmlFor: id, className: hideLabel ? 'k-sr' : '' }, label), say && out), i, ends && h('div.k-ends', { 'aria-hidden': 'true' }, h('span', null, ends[0]), h('span', null, ends[1])));
  box.set = v => { i.value = v; paint(); }; box.get = () => +i.value; return box;
}
export const stepper = ({ label, value, min, max, say = num, onInput, hint }) => {
  let v = value; const out = h('output', { 'aria-live': 'polite' }, say(v)), go = d => { v = clamp(v + d, min, max); out.textContent = say(v); a.disabled = v <= min; b.disabled = v >= max; onInput?.(v); };
  const a = h('button', { type: 'button', 'aria-label': 'One fewer', onclick: () => go(-1), disabled: v <= min }, '-'), b = h('button', { type: 'button', 'aria-label': 'One more', onclick: () => go(1), disabled: v >= max }, '+');
  return h('div.k-stepper', { role: 'group', 'aria-label': label }, h('span.k-lab', null, label), a, out, b, hint && h('p.k-note', null, hint));
};
export const toggle = ({ label, value, onInput }) => { const b = h('button.k-toggle', { type: 'button', role: 'switch', 'aria-checked': String(!!value), onclick: () => { value = !value; b.setAttribute('aria-checked', String(value)); onInput(value); } }, h('i'), h('span', null, label)); return b; };
// A row of choices: one is on. Arrow keys move.
export function choices({ label, items, value, onPick, kind = 'chips' }) {
  const box = h('div.k-' + kind, { role: 'radiogroup', 'aria-label': label }), bs = items.map(it => h('button', { type: 'button', role: 'radio', 'aria-label': it.say, disabled: it.off, onclick: () => pick(it.id, 1) }, it.art ? h('span.k-art', { html: it.art }) : null, it.name));
  const pick = (id, tell) => { bs.forEach((b, k) => { const on = items[k].id === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on || (k === 0 && !items.some(x => x.id === id)) ? 0 : -1; }); if (tell) { value = id; onPick(id); } };
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); let k = bs.indexOf(document.activeElement); do k = (k + d + bs.length) % bs.length; while (bs[k].disabled); bs[k].focus(); pick(items[k].id, 1); });
  pick(value); add(box, bs); box.set = id => pick(id); return box;
}
export function tabs(items, value, onPick, label = 'Sections') {
  const box = h('div.k-tabs', { role: 'tablist', 'aria-label': label }), bs = items.map(it => h('button', { type: 'button', role: 'tab', onclick: () => go(it.id) }, it.name, it.dot && h('i.k-dot', { title: it.dot })));
  const mark = id => bs.forEach((b, k) => { const on = items[k].id === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }), go = id => { mark(id); onPick(id); };
  box.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const k = (bs.indexOf(document.activeElement) + d + bs.length) % bs.length; bs[k].focus(); go(items[k].id); });
  mark(value); add(box, bs); box.set = mark; return box;
}

// ---- panels ----
// panel(root, {...}) -> Promise of true, false or null. Escape closes. Focus goes in and comes back.
export function panel(root, { title, body, yes, no = 'Close', danger, wide }) {
  return new Promise(done => {
    const was = document.activeElement, end = v => { d.close(); d.remove(); was?.focus?.({ preventScroll: true }); done(v); };
    const d = h('dialog.k-panel' + (wide ? '.wide' : ''), { 'aria-label': title, oncancel: e => { e.preventDefault(); end(null); }, onclick: e => { if (e.target === d) end(null); } }, h('div.k-in', null, h('h2', null, title), h('div.k-body', null, body), h('div.k-foot', null, h('button.btn.alt', { type: 'button', onclick: () => end(false) }, no), yes && h('button.btn' + (danger ? '.danger' : ''), { type: 'button', onclick: () => end(true) }, yes))));
    root.append(d); d.showModal(); (d.querySelector('.k-body input') || d.querySelector('.k-foot .btn:last-child')).focus(); d.end = end;
  });
}
export const confirm = (root, o) => panel(root, { no: 'Go back', yes: 'Yes', ...o });
export const explain = (root, title, ...body) => panel(root, { title, body, no: 'Close' });
export const list = rows => h('dl.k-facts', null, rows.filter(Boolean).map(([a, b, c]) => h('div' + (c ? '.' + c : ''), null, h('dt', null, a), h('dd', null, b))));
export const card = (title, ...kids) => h('section.k-card', null, title && h('h3', null, title), kids);

// A number that opens to show where it came from: openable(root, text, title, () => body).
export const openable = (root, text, title, body) => h('button.k-open', { type: 'button', 'aria-label': `${typeof text === 'string' ? text : ''}. Where does this come from?`, onclick: () => explain(root, title, body()) }, text);

// ---- tables ----
// cols: [{ name, get, right, cls }]. Rows that open something get onRow.
export function table({ cols, rows, caption, onRow, foot, empty }) {
  if (!rows.length) return h('p.k-empty', null, empty || 'Nothing here yet.');
  return h('div.k-scroll', null, h('table.k-table', null, caption && h('caption', null, caption), h('thead', null, h('tr', null, cols.map(c => h('th' + (c.right ? '.r' : ''), { scope: 'col' }, c.name)))),
    h('tbody', null, rows.map(r => { const t = h('tr' + (onRow ? '.go' : ''), { onclick: onRow && (() => onRow(r)) }, cols.map((c, i) => { const v = c.get(r); return h((i ? 'td' : 'th') + (c.right ? '.r' : '') + (c.cls ? '.' + c.cls : ''), i ? null : { scope: 'row' }, !i && onRow ? h('button.k-link', { type: 'button' }, v) : v); })); return t; })), foot && h('tfoot', null, foot)));
}

// ---- charts: drawn again at the real width, so text never shrinks ----
function fit(height, draw, label, count, tipOf) {
  const box = h('div.k-chart', { role: 'img', tabIndex: count ? 0 : -1, 'aria-label': label }), tip = h('div.k-tip', { hidden: true, role: 'status' }); let W = 0, at = -1, geo = null;
  const paint = () => { const w = Math.round(box.clientWidth); if (!w) return; if (w !== W) { W = w; box.querySelector('svg')?.remove(); geo = null; const g = s('svg', { width: w, height, viewBox: `0 0 ${w} ${height}` }); geo = draw(g, w); box.prepend(g); show(at); } };
  const show = k => { at = k; if (!geo || k < 0 || k >= count) { tip.hidden = true; geo?.mark?.(-1); return; } geo.mark?.(k); swap(tip, tipOf(k)); tip.hidden = false; const x = geo.x(k), w = tip.offsetWidth; tip.style.left = clamp(x - w / 2, 0, W - w) + 'px'; tip.style.top = (geo.y ? Math.max(0, geo.y(k) - tip.offsetHeight - 10) : 0) + 'px'; };
  box.append(tip); new ResizeObserver(paint).observe(box);
  if (count) { box.addEventListener('pointermove', e => { if (!geo) return; const x = e.clientX - box.getBoundingClientRect().left, y = e.clientY - box.getBoundingClientRect().top; let b = 0, d = 1e9; for (let k = 0; k < count; k++) { const q = Math.abs(geo.x(k) - x) + (geo.vert ? Math.abs(geo.y(k) - y) * 4 : 0); if (q < d) { d = q; b = k; } } show(b); }); box.addEventListener('pointerleave', () => show(-1)); box.addEventListener('blur', () => show(-1));
    box.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); show(clamp(at < 0 ? count - 1 : at + d, 0, count - 1)); } if (e.key === 'Escape') show(-1); }); }
  return box;
}
export function ticks(lo, hi, n = 4) { if (!(hi > lo)) hi = lo + 1; const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(m => m * p).find(x => x >= raw) || raw, a = []; for (let x = Math.floor(lo / st) * st; x < hi + st * .999; x += st) a.push(+x.toFixed(10)); return a; }
const wide = t => String(t).length * 9.2;
// series: [{ name, color, y: [numbers or null] }], x: labels. Lines are named at their ends. ref: { y, name }.
export function lineChart({ series, x, height = 190, fmt = num, zero, ref, label, tip }) {
  const all = series.flatMap(q => q.y).filter(v => v !== null && v !== undefined).concat(ref ? [ref.y] : []), T = ticks(zero ? Math.min(0, ...all) : Math.min(...all), Math.max(...all)), n = x.length, lo = T[0], hi = T[T.length - 1];
  return fit(height, (g, w) => {
    const named = series.length > 1, L = Math.max(...T.map(t => wide(fmt(t)))) + 10, R = named ? Math.max(...series.map(q => wide(q.name))) + 16 : 14, top = 12, bot = height - 28, X = k => n < 2 ? (L + w - R) / 2 : L + (w - L - R) * k / (n - 1), Y = v => bot - (bot - top) * (v - lo) / (hi - lo);
    for (const t of T) add(g, s('line', { x1: L, x2: w - R, y1: Y(t), y2: Y(t), class: t === 0 ? 'k-axis' : 'k-grid' }), s('text', { x: L - 8, y: Y(t) + 6, class: 'k-t', 'text-anchor': 'end' }, fmt(t)));
    const every = Math.max(1, Math.ceil(n * 34 / (w - L - R))); for (let k = n - 1; k >= 0; k -= every) g.append(s('text', { x: X(k), y: height - 6, class: 'k-t', 'text-anchor': 'middle' }, x[k]));
    if (ref) add(g, s('line', { x1: L, x2: w - R, y1: Y(ref.y), y2: Y(ref.y), class: 'k-ref' }), s('text', { x: L + 6, y: Y(ref.y) - 6, class: 'k-t' }, ref.name));
    const ends = []; for (const q of series) { let d = '', on = false, e = -1; q.y.forEach((v, k) => { if (v === null || v === undefined) { on = false; return; } d += (on ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1); on = true; e = k; }); if (e < 0) continue; add(g, s('path', { d, fill: 'none', stroke: q.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }), s('circle', { cx: X(e), cy: Y(q.y[e]), r: 4.5, fill: q.color, class: 'k-ring' })); ends.push({ q, y: Y(q.y[e]) + 6, x: X(e) + 10 }); }
    if (named) { ends.sort((a, b) => a.y - b.y); ends.forEach((e, i) => { if (i && e.y < ends[i - 1].y + 19) e.y = ends[i - 1].y + 19; g.append(s('text', { x: e.x, y: e.y, class: 'k-t k-strong' }, e.q.name)); }); }
    const cross = s('line', { y1: top, y2: bot, class: 'k-cross', visibility: 'hidden' }), dots = series.map(q => s('circle', { r: 5, fill: q.color, class: 'k-ring', visibility: 'hidden' })); add(g, cross, dots);
    return { x: X, y: k => Math.min(...series.map(q => q.y[k] ?? lo).map(Y)), mark: k => { const on = k >= 0; cross.setAttribute('visibility', on ? 'visible' : 'hidden'); if (on) { cross.setAttribute('x1', X(k)); cross.setAttribute('x2', X(k)); } dots.forEach((d, i) => { const v = series[i].y[k]; d.setAttribute('visibility', on && v !== null && v !== undefined ? 'visible' : 'hidden'); if (on && v !== null && v !== undefined) { d.setAttribute('cx', X(k)); d.setAttribute('cy', Y(v)); } }); } };
  }, label, n, tip || (k => [h('b', null, x[k]), series.map(q => h('span', null, `${q.name}: ${q.y[k] === null || q.y[k] === undefined ? 'nothing' : fmt(q.y[k])}`))]));
}
// Columns, stacked when there is more than one series. series: [{ name, color, y }]
export function columnChart({ series, x, height = 190, fmt = num, label, tip }) {
  const n = x.length, tot = x.map((_, k) => series.reduce((a, q) => a + Math.max(0, q.y[k] || 0), 0)), low = Math.min(0, ...series.flatMap(q => q.y)), T = ticks(low, Math.max(1, ...tot)), lo = T[0], hi = T[T.length - 1];
  const c = fit(height, (g, w) => {
    const L = Math.max(...T.map(t => wide(fmt(t)))) + 10, top = 20, bot = height - 28, slot = (w - L - 6) / n, bw = Math.min(24, Math.max(5, slot - 6)), X = k => L + slot * (k + .5), Y = v => bot - (bot - top) * (v - lo) / (hi - lo);
    for (const t of T) add(g, s('line', { x1: L, x2: w, y1: Y(t), y2: Y(t), class: t === 0 ? 'k-axis' : 'k-grid' }), s('text', { x: L - 8, y: Y(t) + 6, class: 'k-t', 'text-anchor': 'end' }, fmt(t)));
    const every = Math.max(1, Math.ceil(34 / slot)), bars = [];
    for (let k = 0; k < n; k++) { let up = 0; const b = s('g'); series.forEach((q, i) => { const v = q.y[k] || 0; if (!v) return; const last = !series.slice(i + 1).some(z => z.y[k] > 0), y0 = Y(Math.max(0, up)) - (up ? 2 : 0), y1 = Y(v > 0 ? up + v : v), hgt = Math.abs(y0 - y1), r = last ? Math.min(4, hgt) : 0, x0 = X(k) - bw / 2, sg = v > 0 ? 1 : -1; if (hgt > .5) b.append(s('path', { d: `M${x0} ${y0}V${y1 + r * sg}q0 ${-r * sg} ${r} ${-r * sg}H${x0 + bw - r}q${r} 0 ${r} ${r * sg}V${y0}Z`, fill: q.color })); if (v > 0) up += v; }); bars.push(b); g.append(b); if ((n - 1 - k) % every === 0) g.append(s('text', { x: X(k), y: height - 6, class: 'k-t', 'text-anchor': 'middle' }, x[k])); }
    if (n) g.append(s('text', { x: X(n - 1), y: Y(Math.max(0, tot[n - 1])) - 6, class: 'k-t k-strong', 'text-anchor': 'middle' }, fmt(series.length > 1 ? tot[n - 1] : series[0].y[n - 1])));
    return { x: X, y: k => Y(Math.max(0, tot[k])), mark: k => bars.forEach((b, i) => b.setAttribute('opacity', k < 0 || i === k ? 1 : .45)) };
  }, label, n, tip || (k => [h('b', null, x[k]), series.map(q => h('span', null, `${q.name}: ${fmt(q.y[k] || 0)}`))]));
  return series.length > 1 ? h('div', null, h('div.k-legend', null, series.map(q => h('span', null, h('i', { style: { background: q.color } }), q.name))), c) : c;
}
// Left and right of a middle line: what helped and what hurt. rows: [{ name, v, note }], v in per cent.
export function swing({ rows, left = 'Fewer sales', right = 'More sales', fmt = v => (v > 0 ? '+' : '') + num(v) + '%' }) {
  const top = Math.max(20, ...rows.map(r => Math.abs(r.v)));
  return h('div.k-swing', { role: 'list' }, h('div.k-swhead', { 'aria-hidden': 'true' }, h('span', null, left), h('span', null, right)), rows.map(r => h('div', { role: 'listitem', title: r.note || '' }, h('span.k-sn', null, r.name), h('span.k-bar', { 'aria-hidden': 'true' }, h('i', { className: r.v < 0 ? 'neg' : 'pos', style: { width: Math.abs(r.v) / top * 50 + '%' } })), h('b', null, fmt(r.v)))));
}
// One thing built up in steps: a price and where it goes. parts: [{ name, v, color, note }], of: the whole.
export function build({ parts, of, fmt = usd, onPart }) {
  const top = Math.max(of, parts.reduce((a, p) => a + Math.max(0, p.v), 0)); let x = 0;
  return h('div.k-build', null, parts.map(p => { const from = p.v < 0 ? of : x, w = Math.abs(p.v) / top * 100; x += Math.max(0, p.v); return h(onPart ? 'button' : 'div', { type: onPart && 'button', className: p.cls || '', onclick: onPart && (() => onPart(p)), title: p.note || '' }, h('span.k-sn', null, p.name), h('span.k-bar', { 'aria-hidden': 'true' }, h('i', { style: { left: clamp(from / top * 100, 0, 100) + '%', width: Math.min(w, 100) + '%', background: p.color } })), h('b', null, fmt(p.v))); }));
}
// Every rehearsal as a dot, so a range is never mistaken for a promise. line: { x, name }
export function dots({ values, fmt = num, line, height = 88, label, color = 'var(--b)' }) {
  const a = values.slice().sort((p, q) => p - q), lo = Math.min(a[0], line ? line.x : a[0]), hi = Math.max(a[a.length - 1], line ? line.x : 0), T = ticks(lo, Math.max(hi, lo + 4), 3);
  return fit(height, (g, w) => { const P = 34, l = T[0], r = T[T.length - 1], X = v => P + (w - 2 * P) * (v - l) / (r - l || 1), bot = height - 25, put = [];
    g.append(s('line', { x1: P - 8, x2: w - P + 8, y1: bot, y2: bot, class: 'k-axis' })); for (const t of T) g.append(s('text', { x: X(t), y: height - 5, class: 'k-t', 'text-anchor': 'middle' }, fmt(t)));
    for (const v of a) { const x = X(v); let y = bot - 7; while (put.some(p => Math.hypot(p[0] - x, p[1] - y) < 10.5)) y -= 5; put.push([x, y]); g.append(s('circle', { cx: x, cy: Math.max(24, y), r: 5, fill: color, class: 'k-ring' })); }
    if (line && line.x > 0) add(g, s('line', { x1: X(line.x), x2: X(line.x), y1: 16, y2: bot, class: 'k-ref' }), s('text', { x: clamp(X(line.x), 40, w - 44), y: 13, class: 'k-t', 'text-anchor': 'middle' }, line.name)); return { x: k => X(a[k]), y: k => put[k][1] }; }, label, a.length, k => h('span', null, fmt(a[k])));
}
