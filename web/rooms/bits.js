// Small helpers shared by the house, post, library and work station.
export function h(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'html') n.innerHTML = v; else if (k === 'cls') n.className = v; else if (k === 'value' || k === 'checked' || k === 'disabled') n[k] = v; else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false)); return n;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
export const uid = now => Math.round(now).toString(36) + Math.random().toString(36).slice(2, 6);
export const clampText = (s, n) => String(s || '').slice(0, n);
const D = (t, o) => new Intl.DateTimeFormat('en-GB', o).format(new Date(t));
export const day = t => D(t, { weekday: 'long', day: 'numeric', month: 'long' });
export const dayYear = t => D(t, { day: 'numeric', month: 'long', year: 'numeric' });
export const clock = (t, tz) => { try { return D(t, { hour: '2-digit', minute: '2-digit', timeZone: tz }); } catch { return D(t, { hour: '2-digit', minute: '2-digit' }); } };
export const hourAt = (t, tz) => { const [a, b] = clock(t, tz).split(':').map(Number); return (a % 24) + b / 60; };
export const myZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined; } catch { return undefined; } };
export const dateKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
// Folding words up so nobody reads them by accident in saved data. This is an envelope, not a lock: the page can always undo it.
function stream(seed) { let a = 2166136261; for (const ch of seed) a = Math.imul(a ^ ch.charCodeAt(0), 16777619); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) & 255; }; }
export const fold = (id, text) => { const n = stream('fold' + id), b = new TextEncoder().encode(text); let o = ''; for (const x of b) o += String.fromCharCode(x ^ n()); return btoa(o); };
export const unfold = (id, s) => { try { const n = stream('fold' + id), b = atob(s); return new TextDecoder().decode(Uint8Array.from(b, ch => ch.charCodeAt(0) ^ n())); } catch { return ''; } };
// A window over the place. Escape and the cross both close it; focus goes back where it was.
export function sheet(root, cls, kids, onclose, label) {
  const back = document.activeElement, d = h('dialog', { cls, 'aria-label': label || undefined }, h('button', { cls: 'shut', 'aria-label': 'Close', type: 'button', onclick: () => d.close() }, h('span', { html: '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' })), kids);
  d.addEventListener('close', () => { d.remove(); onclose && onclose(); if (back && back.isConnected) back.focus({ preventScroll: true }); });
  d.addEventListener('pointerdown', ev => { if (ev.target === d) { const b = d.getBoundingClientRect(); if (ev.clientX < b.left || ev.clientX > b.right || ev.clientY < b.top || ev.clientY > b.bottom) d.close(); } });
  root.append(d); d.showModal(); return d;
}
// Said inside the open window if there is one, because anything behind a window is dimmed.
export function say(root, text) { root = [...root.querySelectorAll('dialog[open]')].pop() || root; let n = root.querySelector(':scope > .say'); if (!n) { n = h('div', { cls: 'say', role: 'status' }); root.append(n); } n.textContent = text; n.classList.add('up'); clearTimeout(n.t); n.t = setTimeout(() => n.classList.remove('up'), 4200); }
// Keeps listeners and timers together so open() can hand back one function that stops everything.
export function keeper() { const off = []; return { add: f => { f && off.push(f); return f; }, every: (ms, f) => { const t = setInterval(f, ms); off.push(() => clearInterval(t)); }, stop: () => { while (off.length) try { off.pop()(); } catch (x) { console.warn(x); } } }; }
// A few plucked notes: [semitones from middle C, beats]. Null is a rest.
let box; export function pluck(notes, beat = .32, kind = 'triangle', vol = .12) {
  try { box ||= new AudioContext(); box.resume(); } catch { return () => {}; }
  let t = box.currentTime + .05; const out = box.createGain(); out.gain.value = vol; out.connect(box.destination);
  for (const [n, d] of notes) { if (n !== null) { const o = box.createOscillator(), g = box.createGain(); o.type = kind; o.frequency.value = 261.63 * 2 ** (n / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + d * beat + .7); o.connect(g).connect(out); o.start(t); o.stop(t + d * beat + .8); } t += d * beat; }
  return () => { out.gain.linearRampToValueAtTime(0, box.currentTime + .3); setTimeout(() => out.disconnect(), 500); };
}

// The moment when it is this date and time of day in that time zone. Date '2027-01-14', time '08:00'.
export function momentIn(date, time, tz) {
  const [y, m, d] = date.split('-').map(Number), [H, M] = time.split(':').map(Number), want = Date.UTC(y, m - 1, d, H, M); let t = want;
  for (let i = 0; i < 3; i++) { const q = {}; let f; const o = { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }; try { f = new Intl.DateTimeFormat('en-GB', { ...o, timeZone: tz }); } catch { f = new Intl.DateTimeFormat('en-GB', o); } for (const x of f.formatToParts(t)) q[x.type] = +x.value; t += want - Date.UTC(q.year, q.month - 1, q.day, q.hour % 24, q.minute); }
  return t;
}
// True when a write failed because there is no room left, in the browser's own store or the server's.
export const isFull = x => /quota|full|too much|space/i.test((x?.name || '') + ' ' + (x?.message || x));
