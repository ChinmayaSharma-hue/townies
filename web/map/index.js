// The town map. createMap(root, { ctx, onOpen(id), inset, hour, clock }) -> { update(S), show(id), search(text), plan(cb, o), home(), setInset(i), perf(), view, destroy() }
// Still things are painted once into tiles and reused; people, train, smoke and sky are drawn on top from the shared clock.
import { W, H, ROWS, RB, MID, LOTS, LOT, baseY } from './geo.js';
import { layout, fitsTown, planStreet, fitStreet, table, SIZE } from './layout.js';
import { light, seasonOf } from './light.js';
import { region, pen, EDGE } from './paint.js';
import { scene, router } from './scene.js';
import { sky, train, trainAt, smoke, walkers, person } from './live.js';
import { el, card, personCard, index, find, nameOf } from './cards.js';
const KEY = 'map:layout', ZONE = 'map:zone', TILE = 512, TOP = -130, BOT = H + 130, ZMAX = 5, ORDER = ['desk', 'council', 'floor', 'house', 'cafe', 'theatre', 'library', 'post', 'work'];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function createMap(root, { ctx, onOpen, inset, hour, clock = 'town' } = {}) {
  const town = ctx.town, E = town?.E, CATS = E?.data?.CATS || {}, store = ctx.store, live = ctx.live, me = ctx.me, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const offs = [], on = (t, k, f, o) => { t.addEventListener(k, f, o); offs.push(() => t.removeEventListener(k, f, o)); };
  const href = new URL('./map.css', import.meta.url).href; if (![...document.styleSheets].some(s => s.href === href)) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = href; css.onload = () => size(); document.head.append(css); }
  const box = el('div', 'townmap'); Object.assign(box.style, { position: 'relative', width: '100%', height: '100%', overflow: 'hidden' });
  const cv = el('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Map of the town. Arrow keys move, plus and minus zoom, slash searches.'); Object.assign(cv.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' });
  const marks = el('div', 'tm-marks'), tip = el('div', 'tm-tip'), info = el('section', 'tm-card'), tools = el('div', 'tm-tools'), seek = el('div', 'tm-find'), bar = el('div', 'tm-plan');
  tip.hidden = info.hidden = bar.hidden = true; info.setAttribute('aria-live', 'polite'); box.append(cv, marks, seek, tools, info, bar, tip); root.append(box); const g = cv.getContext('2d');
  const btn = (text, label, f, cls) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = f; return b; };

  let S = null, L = null, M = null, folk = null, P = null, lightKey = '', stamp = 0, w = 0, h = 0, dpr = 1, v = { x: MID, y: 560, z: 1 }, fly = null, glide = null, dirty = true, dead = false, raf = 0, last = 0;
  let list = [], seen = [], picked = null, planning = null, other = null, placed = false, touched = false; const pad = { top: 64, bottom: 72, ...inset };
  const secs = () => ctx.now() / 1000, myZone = () => -new Date().getTimezoneOffset(), zone = () => clock === 'town' ? store.get(ZONE) ?? myZone() : myZone();
  const hourNow = () => hour ?? (((ctx.now() / 60000 + zone()) / 60) % 24 + 24) % 24;
  // One clock for the town, set by whoever opens the map first, so it is evening for both of them at once. clock: 'mine' uses each player's own.
  if (clock === 'town' && (store.get(ZONE) ?? null) === null) store.patch(ZONE, z => z ?? myZone());

  // ---- the town
  function rebuild() {
    M = scene(S, L, { me, open: !!E?.exchange?.isOpen?.(S) }); folk = walkers(S, M, router(M.net)); list = index(S, M, CATS); stamp++; dirty = true; landmarks();
    if (!placed && w) { placed = true; home(true); }
    if (picked?.p) openPerson(picked.p); else if (picked) { if (M.byId[picked.id]) open(picked.id); else shut(); }
  }
  // A layout that is a month ahead of us (the other browser ran the month first) is never written over.
  const ahead = l => fitsTown(S, l) && l.t > S.t;
  function update(s = town?.S) { if (!s || dead) return; S = s; const prev = store.get(KEY); L = layout(S, prev); if (!ahead(prev) && !same(prev, L)) store.patch(KEY, p => ahead(p) ? p : layout(S, p)); rebuild(); }
  offs.push(store.on(KEY, n => { if (!dead && S && fitsTown(S, n) && !same(n, L)) { L = layout(S, n); rebuild(); } }), store.on(ZONE, () => { dirty = true; }));
  if (town) offs.push(town.on((s, why) => { if (why === 'start' || why === 'month') update(s); }));
  const go = id => onOpen ? onOpen(id) : ctx.go?.(id);

  // ---- view: v.x, v.y is the world point at the middle of the screen, v.z screen pixels per world unit
  const zmin = () => Math.min(1.2, Math.max(w / (W + EDGE * 2 - 60), h / 1640)), sx = x => (x - v.x) * v.z + w / 2, sy = y => (y - v.y) * v.z + h / 2, wx = x => (x - w / 2) / v.z + v.x, wy = y => (y - h / 2) / v.z + v.y;
  function hold(n) { const z = clamp(n.z, zmin(), ZMAX), hw = w / 2 / z, hh = h / 2 / z, a = -EDGE + 30 + hw, b = W + EDGE - 30 - hw, t = -230 + hh, u = H + 90 - hh; return { z, x: a > b ? MID : clamp(n.x, a, b), y: t > u ? (t + u) / 2 : clamp(n.y, t, u) }; }
  const set = n => { v = hold({ ...v, ...n }); dirty = true; };
  const zoom = (k, px = w / 2, py = h / 2) => { const x = wx(px), y = wy(py), z = clamp(v.z * k, zmin(), ZMAX); set({ z, x: x - (px - w / 2) / z, y: y - (py - h / 2) / z }); };
  function flyTo(n, ms = 650) { glide = null; const to = hold({ ...v, ...n }); if (calm || !ms) { fly = null; set(to); } else fly = { from: { ...v }, to, t0: performance.now(), ms }; }
  const midY = () => (pad.top - pad.bottom) / 2;                                                     // centre of the part not covered by the host's bars
  function home(quick) { const [a, b, c, d] = M.box, z = clamp(Math.min(w / (c - a), (h - pad.top - pad.bottom) / (d - b)), Math.max(zmin(), w < 600 ? .78 : .5), 1.7), wide = (c - a) * z > w * 1.1; flyTo({ z, x: wide ? MID : (a + c) / 2, y: (wide ? baseY(8, MID) - 40 : (b + d) / 2) - midY() / z }, quick ? 0 : 650); }
  const showAll = () => { const z = zmin(); flyTo({ z, x: MID, y: H / 2 - midY() / z }); };
  function show(id, o = {}) { const b = M?.byId[id]; if (!b) return false; const z = o.z || Math.max(v.z, 2), low = w < 600 ? h * .16 : 0; touched = true; flyTo({ x: b.x, y: b.y - b.h / 2 - (midY() - low) / z, z }); if (o.card !== false) open(id); return true; }

  // ---- landmarks: real buttons over the drawing
  const btns = new Map();
  function landmarks() {
    const want = new Map(); for (const id in M.byId) { const b = M.byId[id]; if (b.place && !b.lesser && !want.has(b.place)) want.set(b.place, b); }
    for (const [k, m] of btns) if (!want.has(k)) { m.e.remove(); btns.delete(k); }
    for (const k of ORDER) { const b = want.get(k); if (!b) continue; let m = btns.get(k);
      if (!m) { const e = btn('', '', () => go(k), 'tm-mark'); m = { e }; e.dataset.place = k; e.append(el('span')); if (k === 'desk') e.classList.add('mine', me === 'B' ? 'b' : 'a');
        e.onfocus = () => { if (!e.matches(':focus-visible')) return; const X = sx(m.b.x), Y = sy(m.b.y); if (X < 60 || X > w - 60 || Y < pad.top + 40 || Y > h - pad.bottom - 20) show(m.b.id, { card: false, z: v.z }); }; marks.append(e); btns.set(k, m); }
      m.b = b; m.width = 0; const t = nameOf(S, b); m.e.firstChild.textContent = t; m.e.setAttribute('aria-label', t); }
  }
  // A label that would cover a more important one moves up on a stalk, or failing that shrinks to a dot; its name still shows on hover and focus.
  function placeMarks() {
    const put = []; for (const k of ORDER) { const m = btns.get(k); if (!m) continue; if (!m.width) { m.e.classList.remove('dot'); m.width = m.e.offsetWidth; }
      const X = sx(m.b.x), Y = sy(m.b.y - m.b.h) - 6, out = X < -10 || X > w + 10 || Y < -6 || Y > h + 60, half = m.width / 2, rect = up => [X - half - 3, Y - 32 - up, X + half + 3, Y + 2 - up], free = r => !put.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]), up = free(rect(0)) ? 0 : free(rect(37)) ? 37 : free(rect(74)) ? 74 : -1;
      if (!out && up >= 0) put.push(rect(up)); m.e.classList.toggle('dot', up < 0); m.e.classList.toggle('out', out); m.e.style.setProperty('--up', Math.max(0, up) + 'px'); m.e.style.transform = `translate(${Math.round(clamp(X, 0, w))}px,${Math.round(clamp(Y - Math.max(0, up), 34, h))}px) translate(-50%,-100%)`; }
  }

  // ---- what is under the finger
  function hit(px, py) {
    const x = wx(px), y = wy(py), near = 7 / v.z; if (v.z > .7) for (const o of seen) if (Math.abs(o.x - x) < Math.max(3, near) && y < o.y + near * .6 && y > o.y - 10 - near * .6) return { p: o.p };
    for (let k = ROWS; k >= 0; k--) { const r = k < 9 ? k : k === 9 ? RB : k - 1; for (const b of M.rows[r]) if (b.kind !== 'green' && Math.abs(b.x - x) < b.w / 2 && y < b.y + 5 && y > b.y - b.h) return { b }; } return null;
  }
  function fill(c, place) {
    const top = el('header'); top.append(el('h2', '', c.title), btn('×', 'Close', shut, 'tm-x')); info.replaceChildren(top); if (c.sub) info.append(el('p', 'sub', c.sub));
    if (c.people.length) { const u = el('ul'); c.people.forEach(t => u.append(el('li', '', t))); info.append(u); } c.lines.forEach(t => info.append(el('p', '', t)));
    if (c.goods.length) { const d = el('dl'); for (const [a, b, n] of c.goods) { const r = el('div'); r.append(el('dt', '', a), el('dd', '', b)); if (n) r.append(el('dd', 'note', n)); d.append(r); } info.append(d); }
    const acts = [...(place ? [['Go in', () => go(place)]] : []), ...c.act.map(([t, id]) => [t, () => show(id)])]; if (acts.length) { const a = el('div', 'acts'); acts.forEach(([t, f]) => a.append(btn(t, '', f, 'tm-btn'))); info.append(a); }
    info.hidden = false; box.classList.add('has-card'); dirty = true;
  }
  function open(id) { const b = M.byId[id]; if (!b) return; picked = { id }; fill(card(S, b, CATS), b.place); }
  function openPerson(p) { const c = personCard(S, p); if (!c) return shut(); picked = { p }; fill(c); }
  function shut() { picked = null; info.hidden = true; box.classList.remove('has-card'); dirty = true; }
  function tap(px, py) { if (planning) return aim(wx(px), wy(py)); const t = hit(px, py); if (!t) return shut(); if (t.p) return openPerson(t.p); if (t.b.place) return go(t.b.place); open(t.b.id); }
  function hover(px, py) { const t = planning ? null : hit(px, py); cv.style.cursor = planning ? 'crosshair' : t ? 'pointer' : 'grab'; tip.hidden = !t; if (!t) return; tip.textContent = t.p ? t.p.name : nameOf(S, t.b); tip.style.transform = `translate(${clamp(px, 90, w - 90)}px,${py - 14}px) translate(-50%,-100%)`; }

  // ---- hands
  const P0 = new Map(); let pinch = null, start = null, trail = [], sent = 0;
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, two = () => { const [a, b] = [...P0.values()]; return { d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  on(cv, 'pointerdown', e => {
    if (e.button || !M) return; cv.setPointerCapture(e.pointerId); touched = true; fly = glide = null; const p = at(e); P0.set(e.pointerId, p); tip.hidden = true;
    if (P0.size === 1) { start = { p, v: { ...v }, moved: false }; trail = [[performance.now(), ...p]]; } else if (P0.size === 2) { const t = two(); pinch = { d: t.d, z: v.z, x: wx(t.x), y: wy(t.y) }; if (start) start.moved = true; }
  });
  on(cv, 'pointermove', e => {
    const p = at(e); if (!M) return;
    if (!P0.has(e.pointerId)) { if (e.pointerType === 'touch') return; hover(...p); if (planning) aim(wx(p[0]), wy(p[1]), true); if (live && performance.now() - sent > 250 && live.here().length > 1) { sent = performance.now(); live.send('map:point', { x: Math.round(wx(p[0])), y: Math.round(wy(p[1])) }); } return; }
    P0.set(e.pointerId, p); if (pinch && P0.size > 1) { const t = two(), z = clamp(pinch.z * t.d / pinch.d, zmin(), ZMAX); return set({ z, x: pinch.x - (t.x - w / 2) / z, y: pinch.y - (t.y - h / 2) / z }); }
    if (!start) return; const dx = p[0] - start.p[0], dy = p[1] - start.p[1]; if (!start.moved && Math.hypot(dx, dy) < 7) return;
    start.moved = true; cv.style.cursor = 'grabbing'; set({ x: start.v.x - dx / v.z, y: start.v.y - dy / v.z }); trail.push([performance.now(), ...p]); if (trail.length > 6) trail.shift();
  });
  const up = e => {
    if (!P0.delete(e.pointerId)) return; if (pinch) { pinch = null; const r = [...P0.values()][0]; start = r ? { p: r, v: { ...v }, moved: true } : null; trail = []; return; }
    const s = start; start = null; if (!s || e.type === 'pointercancel') return; if (!s.moved) return tap(...s.p); cv.style.cursor = 'grab';
    const a = trail[0], b = trail[trail.length - 1], dt = a ? b[0] - a[0] : 0; if (!calm && dt > 15 && performance.now() - b[0] < 60) glide = { x: -(b[1] - a[1]) / dt, y: -(b[2] - a[2]) / dt };
  };
  on(cv, 'pointerup', up); on(cv, 'pointercancel', up); on(cv, 'pointerleave', () => { tip.hidden = true; });
  on(cv, 'wheel', e => { e.preventDefault(); touched = true; fly = glide = null; zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * (e.ctrlKey ? .01 : .0022)), ...at(e)); }, { passive: false });
  on(cv, 'keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !M) return; const k = e.key, d = 90 / v.z, mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (mv) { touched = true; if (planning) nudge(...mv); else flyTo({ x: (fly?.to.x ?? v.x) + mv[0] * d, y: (fly?.to.y ?? v.y) + mv[1] * d }, 160); } else if (k === '+' || k === '=') zoom(1.3); else if (k === '-') zoom(1 / 1.3); else if (k === '0') home(); else if (k === '/') search(''); else if (k === 'Enter' && planning?.fit) confirm(); else return; e.preventDefault();
  });
  on(box, 'keydown', e => { if (e.key !== 'Escape') return; if (planning) stop(null); else if (!results.hidden) closeFind(); else if (!info.hidden) shut(); else return; e.stopPropagation(); cv.focus({ preventScroll: true }); });

  // ---- tools and search
  const sign = (e, d) => { e.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return e; };
  tools.append(sign(btn('', 'Closer', () => zoom(1.5)), 'M12 5v14M5 12h14'), sign(btn('', 'Further away', () => zoom(1 / 1.5)), 'M5 12h14'), sign(btn('', 'Back to the middle of town', () => home()), 'M4 12 12 5l8 7M7 11v8h10v-8'), sign(btn('', 'The whole valley', showAll), 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'));
  const input = el('input'), results = el('ul'); input.type = 'search'; input.placeholder = 'Find a person or a place'; input.setAttribute('aria-label', input.placeholder); input.autocomplete = 'off'; results.hidden = true; seek.append(input, results);
  const closeFind = () => { results.hidden = true; };
  const looked = () => { const r = find(list, input.value); results.replaceChildren(...r.map(x => { const li = el('li'), b = btn('', '', () => { closeFind(); input.value = ''; show(x.id); }); b.append(el('b', '', x.text), el('span', '', x.note)); li.append(b); return li; })); if (!r.length) results.append(el('li', 'none', 'Nobody here by that name.')); results.hidden = false; };
  input.oninput = input.onfocus = looked; input.onkeydown = e => { if (e.key === 'Enter') results.querySelector('button')?.click(); else if (e.key === 'ArrowDown') { results.querySelector('button')?.focus(); e.preventDefault(); } };
  results.onkeydown = e => { const a = [...results.querySelectorAll('button')], i = a.indexOf(document.activeElement); if (e.key === 'ArrowDown') a[Math.min(a.length - 1, i + 1)]?.focus(); else if (e.key === 'ArrowUp') (i > 0 ? a[i - 1] : input).focus(); else return; e.preventDefault(); };
  on(box, 'pointerdown', e => { if (!seek.contains(e.target)) closeFind(); }); on(seek, 'focusout', e => { if (e.relatedTarget && !seek.contains(e.relatedTarget)) closeFind(); });
  function search(t = '') { input.value = t; input.focus(); looked(); return find(list, t).map(x => ({ id: x.id, text: x.text, note: x.note })); }

  // ---- placing a street (or any council project): point at the ground, see the plots, say yes. cb gets { kind, x, y, d } or null.
  function plan(cb, o = {}) {
    if (!M) return () => {}; if (planning) stop(null); shut(); const kind = o.kind || 'street', n = kind === 'street' ? (o.lots || 18) + 2 : kind === 'works' ? 5 : kind === 'highstreet' ? 16 : SIZE[kind] || 3;
    const ask = kind === 'street' ? 'Point at the ground where the street should run.' : 'Point at the ground where it should stand.', say = el('p', '', ask), yes = btn('Put it here', '', confirm, 'tm-btn'); say.setAttribute('role', 'status'); yes.disabled = true;
    const mine = planning = { cb, kind, n, extra: kind === 'street' ? 2 : 0, T: table(L), fit: null, say, yes }; bar.replaceChildren(say, yes, btn('Never mind', '', () => stop(null), 'tm-btn alt')); bar.hidden = false; box.classList.add('planning');
    if (v.z > 1.1) zoom(.9 / v.z); for (const dy of [130, -130, 200, -200, 270, 330, -270]) for (const dx of [0, 250, -250]) if (!mine.fit) { aim(v.x + dx, v.y + dy, true); if (mine.fit && !inSight(mine.fit)) { mine.fit = null; yes.disabled = true; say.textContent = ask; } }
    cv.focus({ preventScroll: true }); dirty = true; return () => { if (planning === mine) stop(null); };
  }
  // Is the middle of these plots on the screen? What is about to be agreed to must be visible.
  const inSight = f => { const x = (f.from + f.to) / 2, X = sx(x), Y = sy(baseY(f.r, x)); return X > 20 && X < w - 20 && Y > pad.top + 130 && Y < h - pad.bottom - 10; };
  // soft = only looking (the mouse passing over); once a spot is chosen by tap or key, it stays until the next tap.
  function aim(x, y, soft) { const q = planning; if (!q || (soft && q.set)) return; if (!soft) q.set = true; let r = 0, low = Infinity; for (let k = 0; k < ROWS; k++) { const d = Math.abs(baseY(k, clamp(x, 0, W)) - 14 - y); if (d < low) { low = d; r = k; } } tryAt(r, x); if (!soft && q.fit && !inSight(q.fit)) flyTo({ x: (q.fit.from + q.fit.to) / 2, y: baseY(q.fit.r, x) }, 300); }
  function tryAt(r, x) { const q = planning, f = q.fit = fitStreet(L, r, clamp(x - q.n * LOT / 2, 20, W - 20), 1, q.n - q.extra, q.T, q.extra); q.yes.disabled = !f; q.say.textContent = f ? (q.kind === 'street' ? `Room for ${q.n - 2} homes, and a corner shop at each end.` : 'It fits here.') : 'No room along there. Try another row.'; dirty = true; }
  function nudge(dx, dy) { const q = planning, f = q.fit || { r: 8, from: MID, to: MID }, x = (f.from + f.to) / 2; q.set = true; if (dx) { tryAt(f.r, x + dx * LOT * 2); if (q.fit && !inSight(q.fit)) flyTo({ x: (q.fit.from + q.fit.to) / 2 }, 200); return; } for (let r = f.r + dy; r >= 0 && r < ROWS; r += dy) { tryAt(r, x); if (q.fit) break; } if (!q.fit) tryAt(f.r, x); if (q.fit) { const Y = sy(baseY(q.fit.r, x)); if (Y < pad.top + 60 || Y > h - pad.bottom - 120) flyTo({ y: baseY(q.fit.r, x) }, 200); } }
  // The exact plots are kept in the layout, so the finished street stands where it was drawn. The engine only knows x and y.
  function confirm() { const q = planning, f = q?.fit; if (!f) return; const p = { x: f.x, y: f.y, r: f.r, a: f.a, b: f.b, kind: q.kind }; store.patch(KEY, l => planStreet(fitsTown(S, l) ? l : layout(S, l), p)); stop({ kind: q.kind, x: f.x, y: f.y, d: S.map.districts.length }); }
  function stop(p) { const q = planning; if (!q) return; planning = null; bar.hidden = true; box.classList.remove('planning'); dirty = true; q.cb?.(p); }
  if (live) offs.push(live.on('map:point', d => { if (d && isFinite(d.x) && isFinite(d.y)) other = { x: +d.x, y: +d.y, t: performance.now() }; }));

  // ---- painting
  const tiles = new Map(), base = el('canvas'), bs = .42; let baseStamp = -1, tick = 0; base.width = Math.ceil((W + EDGE * 2) * bs); base.height = Math.ceil((BOT - TOP) * bs);
  const stats = { gap: [], work: [], tile: [], base: 0 }, note = (a, x) => { a.push(x); if (a.length > 600) a.shift(); };
  function paintBase() { const t = performance.now(), c = base.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, base.width, base.height); c.setTransform(bs, 0, 0, bs, EDGE * bs, -TOP * bs); region(c, M, P, [-EDGE, TOP, W + EDGE, BOT], false); baseStamp = stamp; stats.base = performance.now() - t; }
  function paintTile(t) { const a = performance.now(), c = t.c.getContext('2d'), s = t.s, x0 = t.i * TILE / s, y0 = t.j * TILE / s; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, TILE, TILE); c.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); region(c, M, P, [x0, y0, x0 + TILE / s, y0 + TILE / s], s / dpr > 1.05); t.stamp = stamp; note(stats.tile, performance.now() - a); }
  function blit(t) { const k = v.z * dpr, X = i => Math.round((i * TILE / t.s - v.x) * k + cv.width / 2), Y = j => Math.round((j * TILE / t.s - v.y) * k + cv.height / 2), a = X(t.i), b = Y(t.j), c = X(t.i + 1), d = Y(t.j + 1); if (c > 0 && d > 0 && a < cv.width && b < cv.height) g.drawImage(t.c, a, b, c - a, d - b); }
  // Returns true when there is still something to sharpen.
  function ground(k, moving) {
    g.drawImage(base, (-EDGE - v.x) * k + cv.width / 2, (TOP - v.y) * k + cv.height / 2, base.width / bs * k, base.height / bs * k);
    const lev = clamp(Math.ceil(Math.log2(k) * 2 - .3), -3, 7), s = 2 ** (lev / 2), span = TILE / s, i0 = Math.floor(Math.max(-EDGE, wx(0)) / span), i1 = Math.floor(Math.min(W + EDGE - 1, wx(w)) / span), j0 = Math.floor(Math.max(TOP, wy(0)) / span), j1 = Math.floor(Math.min(BOT - 1, wy(h)) / span), have = [], need = []; tick++;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const key = lev + ':' + i + ':' + j, t = tiles.get(key); if (t) { t.used = tick; have.push(t); if (t.stamp !== stamp) need.push(t); } else need.push({ key, i, j, s, lev }); }
    if (need.some(t => !t.c)) for (const t of [...tiles.values()].filter(t => t.lev !== lev).sort((a, b) => a.lev - b.lev)) blit(t);
    const far = t => Math.hypot(t.i - (i0 + i1) / 2, t.j - (j0 + j1) / 2); need.sort((a, b) => !!a.c - !!b.c || far(a) - far(b)); const from = performance.now(), allow = moving ? 5 : 14; let n = 0;
    for (; n < need.length && performance.now() - from < allow; n++) { let t = need[n]; if (!t.c) { let c = null; if (tiles.size > 110) { let old = null; for (const q of tiles.values()) if (!old || q.used < old.used) old = q; if (old.used < tick) { tiles.delete(old.key); c = old.c; } } if (!c) { c = el('canvas'); c.width = c.height = TILE; } t = { ...t, c, used: tick }; tiles.set(t.key, t); have.push(t); } paintTile(t); }
    have.forEach(blit); return n < need.length;
  }
  function draw(moving) {
    const t0 = performance.now(), hr = Math.floor(hourNow() * 12) / 12, lk = hr + seasonOf(S.t); if (lk !== lightKey) { lightKey = lk; P = light(hr, seasonOf(S.t)); stamp++; } if (baseStamp < 0 || (baseStamp !== stamp && !moving)) paintBase();
    const T = calm ? Math.floor(secs() / 60) * 60 + 20 : secs(), k = v.z * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hor = sy(16); if (hor > -40) sky(g, P, w, hor, v.x, T); const sea = sy(H + 60); if (sea < h) { g.fillStyle = P.c('#17475c'); g.fillRect(0, sea, w, h - sea); }
    g.setTransform(1, 0, 0, 1, 0, 0); const more = ground(k, moving);
    g.setTransform(k, 0, 0, k, cv.width / 2 - v.x * k, cv.height / 2 - v.y * k); const q = pen(g, P, v.z > 1.05), view = [wx(0) - 20, wy(0) - 20, wx(w) + 20, wy(h) + 40];
    const head = trainAt(calm ? 20 : T); if (head !== null && head > view[0] - 20 && head - 320 < view[2]) train(q, calm ? 20 : T, head);
    seen = v.z > .5 ? folk.list(T, hr).filter(o => o.x > view[0] && o.x < view[2] && o.y > view[1] && o.y < view[3]) : []; for (const o of seen) person(q, o, v.z); smoke(q, M, T, view, v.z);
    const arrow = (x, y, a) => { g.fillStyle = '#c93a2a'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - a, y - a * 1.4); g.lineTo(x + a, y - a * 1.4); g.fill(); };
    if (picked?.id && M.byId[picked.id]) { const b = M.byId[picked.id]; arrow(b.x, b.y - b.h - 9 / v.z, 9 / v.z); } if (picked?.p) { const o = seen.find(o => o.p.id === picked.p.id); if (o) arrow(o.x, o.y - 12, 7 / v.z); }
    if (planning) plots(); if (other && performance.now() - other.t < 6000) pointer(); placeMarks(); note(stats.work, performance.now() - t0); return more;
  }
  // Where the other player is pointing.
  function pointer() { const c = ctx.other === 'A' ? '#c93a2a' : '#1f6572', t = ctx.names[ctx.other]; g.save(); g.translate(other.x, other.y); g.scale(1 / v.z, 1 / v.z); g.font = "700 17px 'Zen Maru Gothic',sans-serif"; g.textAlign = 'left'; g.fillStyle = '#fff5e1'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.beginPath(); g.roundRect(13, -14, g.measureText(t).width + 16, 27, 8); g.fill(); g.fillStyle = '#fff5e1'; g.fillText(t, 21, 5.5); g.restore(); }
  function plots() {
    const { T, fit: f, kind } = planning; g.globalAlpha = .28; g.fillStyle = '#fff5e1'; for (let r = 0; r < ROWS; r++) for (let i = 0; i < LOTS[r].length; i++) if (T.st[r][i] < 0 && !T.full[r][i]) g.fillRect(LOTS[r][i] - 14, baseY(r, LOTS[r][i]) - 9, 28, 11); g.globalAlpha = 1; if (!f) return;
    for (let i = f.a; i <= f.b; i++) { const x = LOTS[f.r][i], y = baseY(f.r, x); g.fillStyle = '#dcc497'; g.fillRect(x - 17, y + 2, 34, 13); g.fillStyle = kind === 'street' && (i === f.a || i === f.b) ? '#c93a2a' : '#fbdf9a'; g.fillRect(x - 13, y - 17, 26, 17); g.beginPath(); g.moveTo(x - 15, y - 17); g.lineTo(x, y - 27); g.lineTo(x + 15, y - 17); g.fill(); g.fillStyle = '#14203a'; g.fillRect(x - 2.5, y - 8, 5, 8); }
  }
  // At rest about 30 pictures a second, as fast as the screen while moving.
  function frame(ts) {
    raf = requestAnimationFrame(frame); if (!M || !w) return; const dt = Math.min(60, ts - last);
    if (fly) { const f = clamp((ts - fly.t0) / fly.ms, 0, 1), e = f < .5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2, a = fly.from, b = fly.to; set({ z: a.z * (b.z / a.z) ** e, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }); if (f >= 1) fly = null; }
    else if (glide) { set({ x: v.x + glide.x * dt / v.z, y: v.y + glide.y * dt / v.z }); const d = .994 ** dt; glide.x *= d; glide.y *= d; if (Math.hypot(glide.x, glide.y) < .02) glide = null; }
    if (!dirty && ts - last < (calm ? 1000 : 32)) return; const moving = !!(fly || glide || P0.size); if (moving) note(stats.gap, ts - last); last = ts; dirty = false; if (draw(moving)) dirty = true;
  }
  function size() { const r = box.getBoundingClientRect(); if (dead || !r.width || !r.height) return; w = r.width; h = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); btns.forEach(m => { m.width = 0; }); if (M && !touched) { placed = true; home(true); } else v = hold(v); dirty = true; }
  const setInset = i => { Object.assign(pad, i); box.style.setProperty('--top', pad.top + 'px'); box.style.setProperty('--bottom', pad.bottom + 'px'); dirty = true; };
  const ro = new ResizeObserver(size); ro.observe(box); setInset({}); size(); document.fonts?.ready.then(() => { btns.forEach(m => { m.width = 0; }); stamp++; dirty = true; }); update(); raf = requestAnimationFrame(frame);
  const sum = a => { const s = [...a].sort((x, y) => x - y), at = p => s.length ? +s[Math.min(s.length - 1, s.length * p | 0)].toFixed(2) : 0; return { n: s.length, mid: at(.5), p95: at(.95), max: at(1) }; };
  return {
    update, show, search, plan, home: () => home(), whole: showAll, close: shut, setInset, setHour: x => { hour = x; dirty = true; }, get view() { return { ...v }; },
    // For checks: jump the view, where a building or person is on screen, the scene, and how long pictures take (milliseconds).
    look: n => { touched = true; flyTo(n, 0); }, at: id => { const b = M.byId[id]; return b && { x: sx(b.x), y: sy(b.y - b.h / 2) }; }, get people() { return seen.map(o => ({ id: o.p.id, name: o.p.name, x: sx(o.x), y: sy(o.y - 5) })); }, get scene() { return M; },
    perf(reset) { const r = { between: sum(stats.gap), draw: sum(stats.work), tile: sum(stats.tile), base: +stats.base.toFixed(1), tiles: tiles.size }; if (reset) { stats.gap = []; stats.work = []; stats.tile = []; } return r; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); offs.forEach(f => f?.()); tiles.clear(); box.remove(); },
  };
}
