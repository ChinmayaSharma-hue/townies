// The two houses. Keys (P is 'A' or 'B'):
//   house:P:front        { door, wall, roof (colour ids), zone }                     written only by P
//   house:P:room:ROOM    { wall:[pattern,colour], floor:[kind,colour], view, items } written only by P. ROOM: front, bed, kitchen
//     item { id, k: thing id or 'won:<store key>', x (middle), y (bottom), c: colour id, f: turned, on: lamp lit, sit: id of what it stands on, g: gift id }
//   house:P:step         [ { id, from, k, c, wrap, at, note (folded) } ]             both write, always through patch, matched by id
//   house:P:gift:ID      one of those, after P has brought it in. Kept forever.
// Things won or made elsewhere. Any place may write these; the owner can hang them:
//   keepsakes:P:ANYTHING { kind: 'playbill' | 'portrait' | 'trophy' | 'rosette' | 'picture', title, line?, from?, at (ms), colour? (a colour id below), svg? }
//     svg is a whole '<svg ...>' string under 60 KB. It is shown as a picture, so scripts in it never run. Without it a simple version is drawn from kind and title.
import { THINGS, GIFTS, SHELVES, COLOURS, colour, WALLS, FLOORS } from '../rooms/things.js';
import { view, sky, VIEWS } from '../rooms/views.js';
import { h, esc, uid, fold, unfold, clock, hourAt, myZone, dayYear, sheet, say, keeper, pluck } from '../rooms/bits.js';

const ROOMS = { front: 'Front room', bed: 'Bedroom', kitchen: 'Kitchen' };
const FRONTS = { A: { door: 'red', wall: 'cream', roof: 'brick' }, B: { door: 'mustard', wall: 'sky', roof: 'teal' } };
const it = (k, x, y, extra) => ({ id: k + '0', k, x, y, c: THINGS[k].col, ...extra });
const START = {
  front: p => ({ wall: ['plain', p === 'A' ? 'butter' : 'sky'], floor: ['boards', 'oak'], view: p === 'A' ? 'town' : 'line', items: [it('window', 420, 270), it('armchair', 760, 462), it('floorlamp', 880, 440, { on: true })] }),
  bed: p => ({ wall: ['plain', p === 'A' ? 'rose' : 'sage'], floor: ['pale', 'oak'], view: 'roofs', items: [it('window', 760, 262), it('bed', 380, 456), it('nightstand', 590, 448), it('tablelamp', 588, 360, { on: true, sit: 'nightstand0' })] }),
  kitchen: p => ({ wall: ['tiles', p === 'A' ? 'cream' : 'sage'], floor: ['lino', 'sky'], view: 'garden', items: [it('window', 640, 232), it('sink', 640, 424), it('cooker', 470, 424), it('stool', 860, 470)] })
};
const TUNES = { 'g-musicbox': [[[12, 1], [16, 1], [19, 1], [24, 2], [19, 1], [21, 1], [17, 1], [12, 2], [11, 1], [14, 1], [19, 1], [12, 3]], .3, 'sine'], gramophone: [[[0, 1.5], [7, .5], [9, 1], [7, 2], [4, 1], [5, 1.5], [4, .5], [2, 1], [7, 3], [null, .5], [9, 1], [11, 1], [12, 3]], .36, 'triangle'], piano: [[[0, .5], [4, .5], [7, .5], [null, .5], [12, 1.5]], .34, 'triangle'], radio: [[[7, .5], [7, .5], [7, 1], [0, 2]], .28, 'sine'], drum: [[[-24, 1], [-24, .5], [-24, .5], [-29, 2]], .3, 'triangle'] };

export default { id: 'house', name: 'The two houses', line: 'Next door to each other, decorated separately.', open(root, ctx) {
  const { me, other, names, store, live, now } = ctx, K = keeper(), el = h('div', { cls: 'p-house' }), stage = h('div', { cls: 'stage' }); el.append(stage); root.append(el);
  const S = { at: 'street', who: me, room: 'front', arrange: false, sel: null, shelf: 'Seats', tab: 'things', undo: [] }, seen = {};
  let data = null, saveT = 0, gifts = {}, won = {}, offRoom = null;
  const front = p => ({ ...FRONTS[p], ...(store.get(`house:${p}:front`) || {}) }), zone = p => p === me ? myZone() : front(p).zone;
  const step = p => store.get(`house:${p}:step`) || [], theirs = p => p === me ? 'your' : names[p] + '’s';
  const isIn = p => live.here().includes(p);
  if (front(me).zone !== myZone()) store.set(`house:${me}:front`, { ...front(me), zone: myZone() });

  // ---------- things
  const keep = v => ({ kind: v?.kind || 'picture', title: String(v?.title || v?.name || 'Untitled').slice(0, 80), line: String(v?.line || v?.text || '').slice(0, 300), from: v?.from, at: +new Date(v?.at || v?.date || 0), colour: COLOURS[v?.colour] ? v.colour : 'brick', svg: typeof v?.svg === 'string' && v.svg.length < 65000 ? v.svg : '' });
  function wrap(t, n, most = 4) { const o = []; let line = ''; for (const w of t.split(/\s+/)) { if ((line + ' ' + w).trim().length > n && line) { o.push(line); line = w; } else line = (line + ' ' + w).trim(); } o.push(line); return o.slice(0, most); }
  function wonThing(key) {
    const v = keep(won[key]), k0 = v.colour, pic = v.svg ? (x, y, w, t) => `<image x="${x}" y="${y}" width="${w}" height="${t}" preserveAspectRatio="xMidYMid meet" href="data:image/svg+xml,${encodeURIComponent(v.svg)}"/>` : null;
    const txt = (x, y, n, size, f, font = 'Dela Gothic One', most = 4) => wrap(v.title, n, most).map((q, i) => `<text x="${x}" y="${y + i * size * 1.2}" font-size="${size}" text-anchor="middle" fill="${f}" font-family="${font}">${esc(q)}</text>`).join('');
    const base = { id: 'won:' + key, name: v.title, shelf: 'Won', col: k0, won: v };
    if (v.kind === 'trophy') return { ...base, w: 78, h: 104, where: 'small', draw: k => `<path d="M16 6H62V30Q60 58 39 60T16 30z" fill="#d99a2b"/><path d="M16 6H39V60Q18 56 16 30z" fill="#efbe62"/><path d="M16 14Q-2 12 4 30Q10 42 20 40M62 14Q80 12 74 30Q68 42 58 40" fill="none" stroke="#b0761a" stroke-width="6"/><path d="M34 58h10v14H34z" fill="#b0761a"/><rect x="12" y="72" width="54" height="32" rx="3" fill="${k.m}"/><rect x="17" y="78" width="44" height="20" fill="#fff5e1"/>${txt(39, 87, 12, 6.5, '#14203a', 'Zen Maru Gothic', 2)}` };
    if (v.kind === 'rosette') return { ...base, w: 66, h: 104, where: 'wall', draw: k => `<path d="M22 46L14 102L28 92L34 60zM44 46L54 102L40 92L32 60z" fill="${k.d}"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${33 + 23 * Math.cos(i * .5236)}" cy="${32 + 23 * Math.sin(i * .5236)}" r="8" fill="${i % 2 ? k.m : k.l}"/>`).join('')}<circle cx="33" cy="32" r="20" fill="#fff5e1"/>${txt(33, 31, 9, 7.5, '#14203a', 'Zen Maru Gothic', 3)}` };
    if (v.kind === 'playbill') return { ...base, w: 112, h: 158, where: 'wall', draw: k => pic ? `<rect width="112" height="158" fill="#fff5e1"/>${pic(4, 4, 104, 150)}` : `<rect width="112" height="158" rx="1" fill="#fff5e1"/><rect x="6" y="6" width="100" height="146" fill="${k.m}"/><path d="M6 6h22q-2 60-22 84zM106 6h-22q2 60 22 84z" fill="${k.d}"/><rect x="14" y="50" width="84" height="${wrap(v.title, 11).length * 16 + 12}" fill="#fff5e1"/>${txt(56, 67, 11, 13, '#14203a')}<path d="M36 34h40M30 134h52M40 142h32" stroke="#fbdf9a" stroke-width="2.5"/>` };
    return { ...base, w: 124, h: 142, where: 'wall', draw: k => `<rect width="124" height="142" rx="2" fill="${k.m}"/><path d="M118 0h6v142h-6z" fill="${k.d}"/><rect x="9" y="9" width="106" height="124" fill="#fff5e1"/>${pic ? pic(11, 11, 102, 104) : `<rect x="11" y="11" width="102" height="100" fill="#9ccbd3"/><path d="M26 111Q30 76 62 76T98 111z" fill="${k.l}"/><circle cx="62" cy="54" r="21" fill="${k.d}"/>`}${txt(62, 126, 18, 9, '#14203a', 'Klee One', 1)}` };
  }
  const thing = k => k.startsWith('won:') ? (won[k.slice(4)] ? wonThing(k.slice(4)) : null) : THINGS[k];
  const thumb = (t, c, w = 84, hh = 70) => { const s = Math.min(1, hh / t.h, w / t.w); return `<svg aria-hidden="true" width="${w}" height="${hh}" viewBox="${-(w / s - t.w) / 2} ${-(hh / s - t.h) / 2} ${w / s} ${hh / s}">${dress(t.draw(colour(c || t.col)), 12)}</svg>`; };
  let clipN = 0;
  function dress(s, hour, kind = 'town', time = [10, 9]) {
    return s.replace(/<g data-view="(\S+) (\S+) (\S+) (\S+)"( data-round="1")?><\/g>/g, (_, x, y, w, t, round) => { const id = 'hc' + ++clipN; return (round ? `<clipPath id="${id}"><circle cx="${+x + w / 2}" cy="${+y + t / 2}" r="${w / 2}"/></clipPath><g clip-path="url(#${id})">` : '<g>') + `<svg x="${x}" y="${y}" width="${w}" height="${t}" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">${view(kind, hour)}</svg></g>`; })
      .replace(/<g data-hands="(\S+) (\S+)"( data-small="1")?><\/g>/g, (_, x, y, sm) => { const q = sm ? .46 : 1; return `<g stroke="#14203a" stroke-linecap="round"><path d="M${x} ${y}v${-19 * q}" stroke-width="${6 * Math.sqrt(q)}" transform="rotate(${time[0] * 30 + time[1] / 2} ${x} ${y})"/><path d="M${x} ${y}v${-28 * q}" stroke-width="${4 * Math.sqrt(q)}" transform="rotate(${time[1] * 6} ${x} ${y})"/></g>`; });
  }

  // ---------- the street
  function houseSVG(p, x) {
    const f = front(p), w = colour(f.wall), rf = colour(f.roof), d = colour(f.door), on = isIn(p), s = sky(hourAt(now(), myZone())), g = on ? '#fbdf9a' : s.lamps ? '#28455f' : '#5f8fa3', g2 = on ? '#fff0c8' : s.lamps ? '#35536e' : '#79a7b6', box = step(p);
    const win = (X, Y, W, H) => `<rect x="${X - 6}" y="${Y - 6}" width="${W + 12}" height="${H + 12}" fill="${w.l}"/><rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="${g}"/><rect x="${X}" y="${Y}" width="${W / 2}" height="${H / 2}" fill="${g2}"/><path d="M${X + W / 2} ${Y}v${H}M${X} ${Y + H / 2}h${W}" stroke="${w.l}" stroke-width="5"/><rect x="${X - 10}" y="${Y + H + 4}" width="${W + 20}" height="8" fill="${rf.m}"/>`;
    const parcels = box.slice(0, 5).map((q, i) => { const c = colour(q.wrap), X = 216 + [0, 34, 17, 62, 48][i], Y = 232 - [0, 0, 22, 0, 22][i]; return q.k === 'note' ? `<g transform="rotate(${i % 2 ? 5 : -5} ${X + 14} ${Y})"><rect x="${X}" y="${Y - 19}" width="30" height="20" fill="#fff5e1"/><path d="M${X} ${Y - 19}l15 11 15-11" fill="none" stroke="#c9a86a" stroke-width="2"/><circle cx="${X + 15}" cy="${Y - 8}" r="3.5" fill="${c.m}"/></g>` : `<rect x="${X}" y="${Y - 22}" width="31" height="23" fill="${c.m}"/><path d="M${X + 12} ${Y - 22}h7v23h-7z" fill="#fff5e1"/><path d="M${X + 15} ${Y - 22}q-12-11-10-2zM${X + 16} ${Y - 22}q12-11 10-2z" fill="#fff5e1"/>`; }).join('');
    return `<g transform="translate(${x} 262)" class="house" data-house="${p}">
      <rect x="212" y="-112" width="30" height="64" fill="${rf.d}"/><rect x="207" y="-118" width="40" height="10" fill="${rf.m}"/>${on ? `<g class="p-house-smoke" fill="#fff5e1" opacity=".5"><circle cx="227" cy="-132" r="9"/><circle cx="238" cy="-152" r="12"/><circle cx="230" cy="-176" r="15"/></g>` : ''}
      <rect width="280" height="238" fill="${w.m}"/><rect x="140" width="140" height="238" fill="${w.d}" opacity=".35"/>
      <path d="M-18 4L58 -92H222L298 4z" fill="${rf.m}"/><path d="M140 -92H222L298 4H140z" fill="${rf.d}"/><path d="M-18 0H298V12H-18z" fill="${rf.d}"/>
      ${win(42, 34, 58, 62)}${win(180, 34, 58, 62)}${win(36, 138, 84, 66)}
      <rect x="162" y="120" width="78" height="118" fill="${w.l}"/><rect x="170" y="128" width="62" height="110" fill="${d.m}"/><rect x="201" y="128" width="31" height="110" fill="${d.d}"/><path d="M178 136h46v24h-46z" fill="${g}"/><circle cx="222" cy="188" r="4" fill="#fbdf9a"/><rect x="188" y="196" width="26" height="6" rx="2" fill="#fbdf9a"/>
      <circle cx="252" cy="150" r="13" fill="#fff5e1"/><text x="252" y="156" text-anchor="middle" font-size="16" font-weight="900" fill="#14203a" font-family="Zen Maru Gothic">${p === 'A' ? 1 : 2}</text>
      ${on ? `<path d="M36 204L8 262H148L120 204z" fill="#fbdf9a" opacity=".16"/>` : ''}<rect x="150" y="232" width="170" height="10" fill="#c3b28c"/><rect x="142" y="240" width="186" height="10" fill="#8f8a78"/>${parcels}</g>`;
  }
  // Draws into the stage only, so an open window or a message on top survives. Focus goes back to the button with the same words.
  function swap(...kids) { const f = document.activeElement, t = f && stage.contains(f) ? f.textContent : null; stage.replaceChildren(...kids); if (t) [...stage.querySelectorAll('button')].find(b => b.textContent === t)?.focus({ preventScroll: true }); }
  const outside = () => { if (S.at === 'street') street(); };
  const lost = x => { console.warn(x); say(el, 'That did not save. Keep this page open and try again.'); };
  function street() {
    const hour = hourAt(now(), myZone()), s = sky(hour), bw = el.clientWidth || 1280, bh = el.clientHeight || 640, tall = bw / bh < 1.1;
    const W = tall ? 740 : Math.max(1100, 640 * bw / bh), H = W * bh / bw, x0 = 640 - W / 2, y0 = tall ? 540 - H * .5 : 656 - H;
    const star = s.night ? Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 397) % 1500 - 100}" cy="${(i * 173) % 300 - (tall ? 200 : 0)}" r="${i % 4 ? 1.6 : 2.6}" fill="#fff5e1"/>`).join('') : '';
    const day = hour > 6 && hour < 19, t = day ? (hour - 6) / 13 : ((hour + 5) % 24) / 11, ox = (tall ? 330 : 120) + t * (tall ? 620 : 1040), oy = 220 - Math.sin(t * Math.PI) * 150;
    swap(h('div', { cls: 'street', html: `<svg viewBox="${x0} ${y0} ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-900" y="-1500" width="3200" height="2300" fill="${s.a}"/><path d="M-900 190Q-100 120 500 180T2300 130V900H-900z" fill="${s.b}"/><path d="M-900 300Q100 240 700 290T2300 250V900H-900z" fill="${s.c}"/>${star}<circle cx="${ox}" cy="${oy}" r="38" fill="${s.orb}"/>${day ? '' : `<circle cx="${ox + 15}" cy="${oy - 8}" r="32" fill="${s.a}"/>`}
      <path d="M-900 420Q-200 260 200 380T900 330T2300 400V900H-900z" fill="${s.far}"/><path d="M-900 460Q0 380 500 440T2300 400V900H-900z" fill="${s.mid}"/>
      <g fill="${s.near}"><circle cx="196" cy="390" r="62"/><circle cx="244" cy="432" r="42"/><rect x="190" y="420" width="14" height="90"/><circle cx="1096" cy="376" r="70"/><circle cx="1046" cy="430" r="40"/><rect x="1088" y="420" width="15" height="90"/></g>
      <path d="M-900 500H2300V900H-900z" fill="${s.near}"/>
      <g fill="${s.c}" opacity=".8">${Array.from({ length: 5 }, (_, i) => `<path d="M${617 + i * 11} 500v-40l3.5-5 3.5 5v40z"/>`).join('')}<path d="M612 470h60v5h-60z"/></g>
      ${houseSVG('A', 320)}${houseSVG('B', 690)}
      <rect x="-900" y="512" width="3200" height="22" fill="#b9ac8f"/><rect x="-900" y="534" width="3200" height="900" fill="#14283f"/>
      <g><rect x="${tall ? 300 : 236}" y="356" width="7" height="156" fill="#14203a"/><path d="M${tall ? 286 : 222} 358l5-30h25l5 30z" fill="${s.lamps ? '#fbdf9a' : '#c6e4e8'}"/><path d="M${tall ? 288 : 224} 328h31l-15-12z" fill="#14203a"/></g></svg>` }),
      h('button', { cls: 'btn alt leave-town', onclick: () => ctx.close() }, 'Back to town'), h('div', { cls: 'cards' }, ['A', 'B'].map(p => card(p))));
    el.querySelectorAll('[data-house]').forEach(g => g.addEventListener('click', () => enter(g.dataset.house)));
  }
  function card(p) {
    const box = step(p), mine = p === me, on = isIn(p), n = box.length, z = zone(p), same = clock(now(), z) === clock(now(), myZone());
    return h('section', { cls: 'card' }, h('h2', {}, mine ? 'Your house' : `${names[p]}’s house`),
      h('p', {}, mine ? (n ? (n === 1 ? 'There’s something on your step.' : `There are ${n} things on your step.`) : 'Your light is on.') : (on ? 'The light is on: they’re in.' : 'No light on just now.') + (z && !same ? ` It’s ${clock(now(), z)} there.` : '') + (n ? ` ${n === 1 ? 'Your parcel is' : 'Your parcels are'} still on the step.` : '')),
      h('div', { cls: 'row' }, mine && n ? h('button', { cls: 'btn', onclick: bringIn }, 'Bring it in') : null,
        h('button', { cls: 'btn' + (mine && n ? ' alt' : mine ? '' : ' alt'), onclick: () => enter(p) }, mine ? 'Go in' : 'Visit'),
        mine ? h('button', { cls: 'btn alt', onclick: paint }, 'Paint the front') : h('button', { cls: 'btn', onclick: leave }, 'Leave something')));
  }
  function swatches(cur, pick, ids = Object.keys(COLOURS)) { return h('div', { cls: 'sw' }, ids.map(id => h('button', { type: 'button', cls: id === cur ? 'on' : '', style: `background:linear-gradient(90deg,${COLOURS[id][3]} 50%,${COLOURS[id][1]} 50%)`, 'aria-label': COLOURS[id][0], title: COLOURS[id][0], 'aria-pressed': String(id === cur), onclick: ev => { ev.currentTarget.parentNode.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === ev.currentTarget); b.setAttribute('aria-pressed', String(b === ev.currentTarget)); }); pick(id); } }))); }
  function paint() {
    const put = (k, v) => { store.set(`house:${me}:front`, { ...front(me), [k]: v }); street(); };
    sheet(el, 'paint', [h('h2', {}, 'Paint the front'), ...[['wall', 'Walls'], ['roof', 'Roof'], ['door', 'Front door']].map(([k, n]) => h('div', {}, h('h3', {}, n), swatches(front(me)[k], v => put(k, v))))], null, 'Paint the front');
  }

  // ---------- the doorstep
  function leave() {
    let k = GIFTS.find(g => g !== 'g-note'), c = THINGS[k].col, wrapC = 'red';
    const pic = h('div', { cls: 'chosen' }), cols = h('div'), note = h('textarea', { rows: 4, maxlength: 1500, 'aria-label': 'Note', placeholder: 'A note to go with it' }), go = h('button', { cls: 'btn', onclick: send }, 'Leave it on the step');
    const show = () => { pic.innerHTML = thumb(THINGS[k === 'note' ? 'g-note' : k], c, 150, 104) + `<strong>${esc(k === 'note' ? 'Just a note' : THINGS[k].name)}</strong>`; cols.replaceChildren(swatches(c, v => { c = v; show(); })); cols.hidden = k === 'note'; };
    const list = h('div', { cls: 'grid' }, [...GIFTS.filter(g => g !== 'g-note'), 'note'].map(id => h('button', { type: 'button', cls: 'th' + (id === k ? ' on' : ''), 'aria-label': id === 'note' ? 'Just a note' : THINGS[id].name, title: id === 'note' ? 'Just a note' : THINGS[id].name, html: thumb(THINGS[id === 'note' ? 'g-note' : id], null, 66, 56), onclick: ev => { k = id; c = THINGS[id === 'note' ? 'g-note' : id].col; list.querySelectorAll('.th').forEach(b => b.classList.toggle('on', b === ev.currentTarget)); show(); } })));
    const box = step(other);
    const d = sheet(el, 'leave', [h('h2', {}, `Something for ${names[other]}’s step`), h('div', { cls: 'two' }, h('div', {}, list, h('p', { cls: 'small' }, 'These can’t be found in any cupboard. They only exist if someone gives them to you.')), h('div', {}, pic, cols, note, h('div', { cls: 'row' }, go))),
      box.length ? h('details', {}, h('summary', {}, `Still on the step (${box.length})`), box.map(q => h('div', { cls: 'line' }, h('span', {}, (q.k === 'note' ? 'A note' : THINGS[q.k]?.name || 'A parcel') + ', left ' + dayYear(q.at)), h('button', { cls: 'link', onclick: async ev => { ev.currentTarget.closest('.line').remove(); await store.patch(`house:${other}:step`, v => (v || []).filter(x => x.id !== q.id)); } }, 'Take it back')))) : null], outside, 'Leave something');
    show();
    async function send() {
      const text = note.value.trim(); if (k === 'note' && !text) { note.focus(); return say(el, 'A note needs a word or two first.'); }
      go.disabled = true; const id = uid(now()), g = { id, from: me, k, c, wrap: wrapC = ['red', 'teal', 'mustard', 'plum', 'leaf'][Math.floor(Math.random() * 5)], at: now(), note: text ? fold(id, text) : '' };
      try { await store.patch(`house:${other}:step`, v => [...(v || []).filter(x => x.id !== id), g]); } catch (x) { go.disabled = false; return lost(x); } ctx.event('house.gift', { from: me, to: other }); d.close(); say(el, `Left on the step for ${names[other]} to bring in.`);
    }
  }
  async function bringIn() {
    const g = step(me)[0]; if (!g) return street();
    await store.set(`house:${me}:gift:${g.id}`, { ...g, inAt: now() }); await store.patch(`house:${me}:step`, v => (v || []).filter(x => x.id !== g.id)); await loadGifts(); ctx.event('house.brought', { by: me });
    const w = colour(g.wrap), isNote = g.k === 'note', text = g.note ? unfold(g.id, g.note) : '', t = THINGS[isNote ? 'g-note' : g.k] || THINGS['g-note'];
    const body = h('div', { cls: 'parcel' }, h('div', { html: isNote ? `<svg width="230" height="160" viewBox="0 0 230 160"><rect x="10" y="12" width="210" height="136" fill="#e0cba0"/><path d="M10 12l105 78L220 12z" fill="#f3e3c3"/><circle cx="115" cy="86" r="20" fill="${w.m}"/></svg>` : `<svg width="230" height="190" viewBox="0 0 230 190"><rect x="20" y="52" width="190" height="130" fill="${w.m}"/><rect x="10" y="40" width="210" height="34" fill="${w.l}"/><path d="M100 40h30v142h-30z" fill="#d99a2b"/><path d="M112 40Q52 -8 58 30Q70 44 112 40zM118 40Q178 -8 172 30Q160 44 118 40z" fill="#d99a2b"/></svg>` }), h('p', {}, `From ${names[g.from]}, left ${dayYear(g.at)}.`), h('button', { cls: 'btn', onclick: open }, isNote ? 'Open it' : 'Unwrap it'));
    const d = sheet(el, 'open', body, outside, 'Something from the step'); body.querySelector('.btn').focus();
    function open() {
      body.replaceChildren(h('div', { cls: 'pop', html: isNote ? '' : thumb(t, g.c, 220, 150) }), isNote ? '' : h('h2', {}, t.name), text ? h('blockquote', {}, text) : '', h('p', { cls: 'small' }, `${names[g.from]}, ${dayYear(g.at)}`),
        h('div', { cls: 'row' }, h('button', { cls: 'btn', onclick: async () => { d.close(); await enter(me, 'front'); startArrange(); add(isNote ? 'g-note' : g.k, { g: g.id, c: g.c }); } }, isNote ? 'Pin it up' : 'Put it in the front room'), h('button', { cls: 'btn alt', onclick: () => d.close() }, 'Keep it for later'), step(me).length ? h('button', { cls: 'btn alt', onclick: () => { d.close(); bringIn(); } }, 'Next one') : null));
    }
  }
  async function loadGifts() { gifts = {}; for (const k of await store.keys(`house:${me}:gift:`)) { const v = await store.get(k); if (v) gifts[v.id] = v; } }
  async function loadWon(p) { won = {}; for (const k of await store.keys(`keepsakes:${p}:`)) { const v = await store.get(k); if (v) won[k] = v; } }

  // ---------- a room
  const roomKey = (p, r) => `house:${p}:room:${r}`, getRoom = (p, r) => { const v = store.get(roomKey(p, r)); return v && Array.isArray(v.items) ? JSON.parse(JSON.stringify(v)) : START[r](p); };
  async function enter(p, room = 'front') {
    flush(); S.at = 'room'; S.who = p; S.room = room; S.arrange = false; S.sel = null; S.undo = []; data = getRoom(p, room); await loadWon(p); if (p === me) await loadGifts();
    offRoom && offRoom(); offRoom = store.on(roomKey(p, room), v => { if (p !== me && v) { data = getRoom(p, room); paintRoom(); } }); tell(); drawRoom();
  }
  const where = () => S.at === 'room' ? S.who + S.room : 'street', tell = () => live.send('house:where', where());
  const save = () => { clearTimeout(saveT); saveT = setTimeout(flush, 350); };
  function flush() { if (!saveT) return; clearTimeout(saveT); saveT = 0; if (S.who === me && data) Promise.resolve(store.set(roomKey(me, S.room), data)).catch(lost); }
  const mark = () => { S.undo.push(JSON.stringify(data)); if (S.undo.length > 40) S.undo.shift(); };
  const ordered = () => { const z = i => { const t = thing(i.k); if (!t) return -1e4; if (t.where === 'rug') return -1000 + i.y; if (t.where === 'wall') return -500 + (t.shelf === 'Windows' ? -400 : 0); if (i.sit) { const on = data.items.find(q => q.id === i.sit); if (on) return on.y + .5 + i.y / 1e4; } return i.y + (t.where === 'small' ? .3 : 0); }; return [...data.items].sort((a, b) => z(a) - z(b)); };
  const place = (i, t) => { const turn = i.f ? (t.where === 'wall' && t.shelf !== 'Windows' ? ` rotate(${[0, -4, 4][i.f] || 0} ${t.w / 2} 0)` : ` translate(${t.w} 0) scale(-1 1)`) : ''; return `translate(${i.x - t.w / 2} ${i.y - t.h})${turn}`; };
  function roomSVG() {
    const hour = hourAt(now(), zone(S.who)), s = sky(hour), w = colour(data.wall[1]), f = colour(data.floor[1]), wp = WALLS[data.wall[0]] || WALLS.plain, fl = FLOORS[data.floor[0]] || FLOORS.boards, tm = [hour % 12, (hour % 1) * 60];
    let glow = ''; const body = ordered().map(i => {
      const t = thing(i.k); if (!t) return ''; let g = dress(t.draw(colour(i.c || t.col)), hour, data.view, tm);
      if (i.f && t.where !== 'wall') g = g.replace(/<text x="([\d.]+)"/g, (q, x) => `<text transform="translate(${2 * x} 0) scale(-1 1)" x="${x}"`);
      if (t.light && i.on) { const X = i.x - t.w / 2 + (i.f && t.where !== 'wall' ? t.w - t.light[0] : t.light[0]), Y = i.y - t.h + t.light[1]; glow += [[1.5, .35], [1, .5], [.55, .7]].map(([q, o]) => `<ellipse cx="${X}" cy="${Y}" rx="${t.light[2] * q * 1.25}" ry="${t.light[2] * q}" fill="#000" opacity="${o}"/>`).join(''); }
      return `<g class="thing${i.id === S.sel ? ' sel' : ''}${t.light && !i.on ? ' off' : ''}" data-id="${esc(i.id)}" transform="${place(i, t)}" tabindex="0" role="button" aria-label="${esc(t.name)}"><rect class="hit" x="-6" y="-6" width="${t.w + 12}" height="${t.h + 12}" rx="8"/>${g}</g>`;
    }).join('');
    return `<defs><pattern id="hw" width="${wp[2] || 60}" height="60" patternUnits="userSpaceOnUse">${wp[1](w)}</pattern><pattern id="hf" y="380" width="${fl[2]}" height="${fl[3]}" patternUnits="userSpaceOnUse">${fl[1](f)}</pattern><mask id="hm" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="520"><rect width="1200" height="520" fill="#fff"/>${glow}</mask></defs>
      <rect width="1200" height="520" fill="${w.m}"/><rect width="1200" height="368" fill="url(#hw)" opacity=".55"/><rect y="366" width="1200" height="15" fill="${w.l}"/><rect y="379" width="1200" height="3" fill="${w.d}"/><rect y="381" width="1200" height="139" fill="url(#hf)"/>
      ${body}<rect width="1200" height="520" fill="#0e2140" opacity="${s.dark + .04}" mask="url(#hm)" pointer-events="none"/>`;
  }
  const paintRoom = () => { const q = el.querySelector('.room svg'); if (!q) return; const foc = document.activeElement?.dataset?.id; q.innerHTML = roomSVG(); if (foc) q.querySelector(`[data-id="${CSS.escape(foc)}"]`)?.focus({ preventScroll: true }); };
  const whoHere = () => seen[other] && now() - seen[other].t < 11000 && seen[other].w === where();
  function status() { const n = el.querySelector('.status'); if (n) { const z = zone(S.who); n.textContent = (S.who === me ? '' : z ? `It’s ${clock(now(), z)} here. ` : '') + (whoHere() ? `${names[other]} is in the room too.` : S.who !== me ? 'Look, but leave things where they are.' : ''); } }
  function drawRoom() {
    const mine = S.who === me; swap(h('div', { cls: 'inside' + (S.arrange ? ' arranging' : '') },
      h('header', {}, h('button', { cls: 'btn alt', onclick: toStreet }, 'Back outside'), h('h1', {}, mine ? 'Your house' : `${names[S.who]}’s house`),
        h('nav', { 'aria-label': 'Rooms' }, Object.entries(ROOMS).map(([id, n]) => h('button', { cls: id === S.room ? 'on' : '', 'aria-current': id === S.room ? 'page' : null, onclick: () => enter(S.who, id) }, n))),
        mine ? h('button', { cls: 'btn arr', onclick: () => S.arrange ? endArrange() : startArrange() }, S.arrange ? 'Done' : 'Arrange') : h('button', { cls: 'btn arr', onclick: leave }, 'Leave something')),
      S.arrange ? h('aside', { cls: 'panel' }) : null, h('div', { cls: 'room' }, h('svg', {})), h('div', { cls: 'under' }, h('p', { cls: 'status', role: 'status' }))));
    const box = el.querySelector('.room'); box.innerHTML = `<svg viewBox="0 0 1200 520" role="group" aria-label="${esc(ROOMS[S.room])}"></svg>`; paintRoom(); status(); if (S.arrange) { panel(); tools(); } wire(box.firstChild);
    if (box.scrollWidth > box.clientWidth + 5) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
  }
  function toStreet() { flush(); S.at = 'street'; S.arrange = false; S.sel = null; tell(); street(); }
  const startArrange = () => { S.arrange = true; drawRoom(); }, endArrange = () => { S.arrange = false; S.sel = null; flush(); ctx.event('house.decorated', { by: me }); drawRoom(); };
  const limit = (i, t) => { i.x = Math.round(Math.max(t.w * .25, Math.min(1200 - t.w * .25, i.x))); i.y = Math.round(t.where === 'wall' ? Math.max(t.h * .7, Math.min(t.shelf === 'Windows' ? 352 : 364, i.y)) : t.where === 'small' ? Math.max(t.h, Math.min(514, i.y)) : t.where === 'rug' ? Math.max(394 + t.h * .6, Math.min(518, i.y)) : Math.max(392, Math.min(516, i.y))); };
  function settle(i, t) { // small things stand on whatever is under them, and travel with it
    delete i.sit; if (t.where !== 'small') return; const under = data.items.filter(q => { const u = thing(q.k); return q !== i && u && (u.where === 'floor' || q.k === 'wallshelf') && Math.abs(q.x - i.x) < u.w / 2 && i.y > q.y - u.h - 26 && i.y < q.y - 6; }).sort((a, b) => b.y - a.y)[0];
    if (under) { const u = thing(under.k), top = under.k === 'wallshelf' ? under.y - 18 : under.y - u.h + 3; if (Math.abs(i.y - top) < 28) i.y = Math.round(top); i.sit = under.id; } else if (i.y < 392) i.y = 400;
  }
  function add(k, extra = {}) {
    const t = thing(k); if (!t) return; if (data.items.length >= 90) return say(el, 'The room is full. Put something away first.'); mark(); const n = data.items.length, i = { id: uid(now()), k, x: 600 + (n * 67) % 240 - 120, y: t.where === 'wall' ? 190 + t.h / 2 : t.where === 'rug' ? 505 : t.where === 'small' ? 500 : 452, c: t.col, ...extra }; if (t.light) i.on = true; limit(i, t); settle(i, t); data.items.push(i); S.sel = i.id; changed();
  }
  function changed() { save(); if (!saveT) saveT = 1; paintRoom(); tools(); }
  function wire(svg) {
    let drag = null, tune = null; K.add(() => tune && tune());
    const at = ev => { const m = svg.getScreenCTM(); return [(ev.clientX - m.e) / m.a, (ev.clientY - m.f) / m.d]; };
    svg.addEventListener('pointerdown', ev => { if (!S.arrange) return; const g = ev.target.closest('.thing'); if (!g) { S.sel = null; paintRoom(); tools(); return; } const i = data.items.find(q => q.id === g.dataset.id), [x, y] = at(ev); mark(); drag = { i, t: thing(i.k), dx: i.x - x, dy: i.y - y, moved: false, kids: data.items.filter(q => q.sit === i.id).map(q => [q, q.x - i.x, q.y - i.y]) }; if (S.sel !== i.id) { S.sel = i.id; svg.querySelectorAll('.sel').forEach(n => n.classList.remove('sel')); g.classList.add('sel'); tools(); } svg.setPointerCapture(ev.pointerId); ev.preventDefault(); });
    svg.addEventListener('pointermove', ev => { if (!drag) return; const [x, y] = at(ev), { i, t } = drag; i.x = x + drag.dx; i.y = y + drag.dy; drag.moved = true; limit(i, t); for (const [q, a, b] of [[i, 0, 0], ...drag.kids]) { q.x = i.x + a; q.y = i.y + b; svg.querySelector(`[data-id="${CSS.escape(q.id)}"]`)?.setAttribute('transform', place(q, thing(q.k))); } });
    const end = () => { if (!drag) return; const { i, t, moved } = drag; drag = null; if (!moved) { S.undo.pop(); return; } settle(i, t); changed(); }; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    const press = g => { if (S.arrange) return; const i = data.items.find(q => q.id === g.dataset.id), t = thing(i.k); if (TUNES[i.k]) { tune && tune(); tune = pluck(...TUNES[i.k]); } if (t.light && S.who === me) { i.on = !i.on; saveT = 1; save(); paintRoom(); return; } const gift = i.g && (gifts[i.g] || store.get(`house:${S.who}:gift:${i.g}`)); if (gift || t.won) about(t, i, gift); else say(el, t.name + '.'); };
    svg.addEventListener('click', ev => { const g = ev.target.closest('.thing'); if (g) press(g); });
    svg.addEventListener('keydown', ev => { const g = ev.target.closest('.thing'); if (!g) return; if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (!S.arrange) return press(g); S.sel = g.dataset.id; paintRoom(); tools(); return; } const mv = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[ev.key]; if (!S.arrange || !mv && ev.key !== 'Delete') return; ev.preventDefault(); S.sel = g.dataset.id; if (ev.key === 'Delete') return putAway(); const i = data.items.find(q => q.id === S.sel), t = thing(i.k), ox = i.x, oy = i.y; mark(); i.x += mv[0]; i.y += mv[1]; limit(i, t); data.items.forEach(q => { if (q.sit === i.id) { q.x += i.x - ox; q.y += i.y - oy; } }); delete i.sit; if (t.where === 'small') { const y = i.y; settle(i, t); if (mv[1]) i.y = y; } changed(); });
  }
  function about(t, i, g) { const text = g?.note ? unfold(g.id, g.note) : ''; sheet(el, 'open', h('div', { cls: 'parcel' }, h('div', { html: thumb(t, i.c, 240, 190) }), h('h2', {}, t.name), t.won?.line ? h('p', {}, t.won.line) : '', text ? h('blockquote', {}, text) : '', h('p', { cls: 'small' }, g ? `${names[g.from]}, ${dayYear(g.at)}` : t.won?.at ? dayYear(t.won.at) : '')), null, t.name); }
  const putAway = () => { mark(); data.items = data.items.filter(q => q.id !== S.sel); data.items.forEach(q => { if (q.sit === S.sel) { delete q.sit; q.y = Math.max(q.y, 440); } }); S.sel = null; changed(); };
  function tools() {
    const box = el.querySelector('.under'); if (!box || !S.arrange) return; const i = data.items.find(q => q.id === S.sel), t = i && thing(i.k);
    const undo = h('button', { cls: 'btn alt', disabled: !S.undo.length, onclick: () => { data = JSON.parse(S.undo.pop()); S.sel = null; changed(); panel(); } }, 'Undo');
    if (!t) return box.replaceChildren(h('div', { cls: 'tools' }, h('p', {}, 'Drag anything to move it, or pick something from the cupboard.'), undo));
    box.replaceChildren(h('div', { cls: 'tools' }, h('strong', {}, t.name), h('div', { cls: 'row' },
      h('button', { cls: 'btn alt', onclick: () => { mark(); i.f = t.where === 'wall' && t.shelf !== 'Windows' ? ((i.f || 0) + 1) % 3 : i.f ? 0 : 1; changed(); } }, t.where === 'wall' && t.shelf !== 'Windows' ? 'Tilt' : 'Turn'),
      t.light ? h('button', { cls: 'btn alt', onclick: () => { mark(); i.on = !i.on; changed(); } }, i.on ? 'Light off' : 'Light on') : null,
      t.gift || t.won ? null : h('button', { cls: 'btn alt', onclick: () => { const { id, sit, ...rest } = i; add(i.k, { ...rest, x: i.x + 60 }); } }, 'Another'), h('button', { cls: 'btn alt', onclick: putAway }, 'Put away'), undo), swatches(i.c || t.col, v => { if (i.c === v) return; mark(); i.c = v; save(); paintRoom(); undo.disabled = false; })));
  }
  function panel() {
    const box = el.querySelector('.panel'); if (!box) return; const tab = (id, n) => h('button', { cls: S.tab === id ? 'on' : '', 'aria-pressed': String(S.tab === id), onclick: () => { S.tab = id; panel(); } }, n), body = h('div', { cls: 'body' });
    if (S.tab === 'things') {
      const grid = h('div', { cls: 'grid' }), fill = () => {
        let list; if (S.shelf === 'Given') list = Object.values(gifts).sort((a, b) => b.at - a.at).map(g => [g.k === 'note' ? 'g-note' : g.k, { g: g.id, c: g.c }, g.k === 'note' ? 'A note from ' + names[g.from] : THINGS[g.k]?.name]); else if (S.shelf === 'Won') list = Object.keys(won).map(k => ['won:' + k, {}, keep(won[k]).title]); else list = Object.values(THINGS).filter(t => t.shelf === S.shelf && !t.gift).map(t => [t.id, {}, t.name]);
        grid.replaceChildren(...list.filter(q => thing(q[0])).map(([k, x, n]) => h('button', { type: 'button', cls: 'th', title: n, 'aria-label': 'Add: ' + n, html: thumb(thing(k), x.c, 80, 66), onclick: () => { if (x.g && data.items.some(q => q.g === x.g) || k.startsWith('won:') && data.items.some(q => q.k === k)) return say(el, 'That one is already out in this room.'); add(k, x); } })));
        if (!list.length) grid.replaceChildren(h('p', { cls: 'small' }, S.shelf === 'Given' ? `Nothing yet. Things ${names[other]} leaves on your step end up here.` : 'Nothing yet. Playbills, portraits and trophies from the rest of the town end up here.'));
      };
      body.append(h('select', { 'aria-label': 'Cupboard', onchange: ev => { S.shelf = ev.target.value; fill(); } }, [...SHELVES, 'Given', 'Won'].map(s => h('option', { value: s, selected: s === S.shelf }, s === 'Given' ? `From ${names[other]}` : s === 'Won' ? 'Won and made' : s))), grid); fill();
    } else if (S.tab === 'walls') {
      const choice = (key, all, w) => h('div', { cls: 'grid wide' }, Object.entries(all).map(([id, q]) => h('button', { type: 'button', cls: 'th' + (data[key][0] === id ? ' on' : ''), 'aria-label': q[0], title: q[0], html: `<svg width="80" height="46" aria-hidden="true"><defs><pattern id="t${key + id}" width="${q[2] || 60}" height="${q[3] || 60}" patternUnits="userSpaceOnUse">${q[1](colour(data[key][1]))}</pattern></defs><rect width="80" height="46" fill="${colour(data[key][1]).m}"/><rect width="80" height="46" fill="url(#t${key + id})"/></svg>`, onclick: () => { mark(); data[key][0] = id; changed(); panel(); } })));
      body.append(h('h3', {}, 'Wallpaper'), choice('wall', WALLS), swatches(data.wall[1], v => { mark(); data.wall[1] = v; changed(); panel(); }), h('h3', {}, 'Floor'), choice('floor', FLOORS), swatches(data.floor[1], v => { mark(); data.floor[1] = v; changed(); panel(); }));
    } else body.append(h('p', { cls: 'small' }, 'The light outside follows the real hour where you are.'), h('div', { cls: 'views' }, Object.entries(VIEWS).map(([id, n]) => h('button', { type: 'button', cls: 'th' + (data.view === id ? ' on' : ''), html: `<svg viewBox="0 0 320 200" aria-hidden="true">${view(id, hourAt(now(), myZone()))}</svg><span>${n}</span>`, onclick: () => { mark(); data.view = id; changed(); panel(); } }))));
    const top = box.querySelector('.body')?.scrollTop || 0; box.replaceChildren(h('div', { cls: 'tabs' }, tab('things', 'Things'), tab('walls', 'Walls and floor'), tab('view', 'View')), body); body.scrollTop = top;
  }

  // ---------- keeping up with the other one
  K.add(store.on(`house:${me}:step`, () => S.at === 'street' && !el.querySelector('dialog') && street())); K.add(store.on(`house:${other}:step`, () => S.at === 'street' && !el.querySelector('dialog') && street()));
  K.add(store.on(`house:${other}:front`, () => S.at === 'street' && !el.querySelector('dialog') && street()));
  let wasIn = isIn(other); const look = () => { const q = isIn(other); if (q !== wasIn) { wasIn = q; if (S.at === 'street' && !el.querySelector('dialog')) street(); } status(); };
  K.add(live.onHere(look)); K.add(live.on('house:where', w => { const was = whoHere(); seen[other] = { w, t: now() }; if (was !== whoHere()) status(); })); K.every(4000, () => { tell(); look(); }); tell();
  let minute = clock(now()); K.every(5000, () => { const m = clock(now()); if (m === minute) return; minute = m; if (S.at === 'street') { if (!el.querySelector('dialog')) street(); } else if (!el.querySelector('.room svg')?.matches(':active')) paintRoom(); });
  const size = () => { if (S.at === 'street' && !el.querySelector('dialog')) street(); }; addEventListener('resize', size); K.add(() => removeEventListener('resize', size));
  street();
  return () => { flush(); offRoom && offRoom(); K.stop(); el.remove(); };
} };
