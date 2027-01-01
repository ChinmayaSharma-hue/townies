// What the town tells you when you tap something, and the search list. Words only; no drawing and no town logic.
const usd = c => '$' + Math.round((c || 0) / 100).toLocaleString('en-US'), num = n => Math.round(n || 0).toLocaleString('en-US'), many = (n, a, b) => num(n) + ' ' + (Math.round(n) === 1 ? a : b || a + 's');
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const PLACE = { council: 'Town hall', floor: 'The exchange', cafe: 'Board games cafe', theatre: 'Theatre', library: 'Library', post: 'Post office', house: 'The two houses', work: 'Work station' };
const CIVIC = { school: 'First school', school2: 'Second school', clinic: 'Clinic', hospital: 'Cottage hospital', university: 'University', theatre: 'Theatre', library: 'Library', market: 'Market hall', park: 'Park', siding: 'Goods siding', bus: 'Bus garage', branch: 'Bank branch', exchange: 'The exchange', street: 'A new street', works: 'Works yard', highstreet: 'High street' };
const householdAt = (S, id) => S.hh.find(h => h.home === id);
export function nameOf(S, b) {
  const f = S.firms[b.own || b.id];
  if (b.own) return `${f.name}, ${S.map.districts.find(x => x.id === b.part)?.name || 'branch'}`;
  if (b.place === 'desk') return f.name;
  if (b.place) return PLACE[b.place];
  if (f) return f.name;
  if (b.project) return (CIVIC[b.project] || 'Something new') + ', being built';
  if (b.kind === 'site') return 'A home being built';
  if (b.kind === 'home') { const h = householdAt(S, b.id); return h ? `The ${h.name} home` : 'An empty home'; }
  if (b.shut) return 'An empty shop';
  if (b.id === 'exchange') return 'The exchange, not open yet';
  return S.map.places?.find(p => p.id === b.id)?.name || CIVIC[b.kind] || 'A green';
}
const mood = m => m >= 78 ? 'Very pleased with the place' : m >= 64 ? 'Content' : m >= 50 ? 'Getting by' : m >= 36 ? 'Grumbling' : 'Thinking of leaving';
const age = a => a < 1 ? 'not yet one' : Math.floor(a);
export const jobOf = (S, p) => p.job === 'town' ? 'works for the town' : p.job === 'bank' ? 'works at the bank' : p.job === 'away' ? 'works out of town' : p.job ? 'works at ' + (S.firms[p.job]?.name || 'a firm') : p.stage === 'student' ? 'studying' : p.age >= 67 ? 'retired' : p.age >= 18 ? 'looking for work' : p.age >= 5 ? 'at school' : 'mostly asleep';
const where = b => b.street ? (b.no ? b.no + ' ' : '') + b.street : '';
// card(S, b, cats) -> { title, sub, lines: [text], people: [text], goods: [[name, price, sold]], act: [[label, buildingId]] }
export function card(S, b, cats) {
  const f = S.firms[b.own || b.id], o = { title: nameOf(S, b), sub: where(b), lines: [], people: [], goods: [], act: [] };
  if (b.kind === 'home') {
    const k = S.homes.find(k => k.id === b.id), h = householdAt(S, b.id); if (!k) return o;
    o.sub = [where(b), many(k.rooms, 'room')].filter(Boolean).join(', ');
    if (!h) { o.lines.push(`To let at ${usd(k.rent)} a month, or ${usd(k.value)} to buy.`); return o; }
    o.title = `The ${h.name} household`; for (const p of h.people) o.people.push(`${p.name}, ${age(p.age)}, ${jobOf(S, p)}`);
    o.lines.push(h.tenure === 'own' ? 'They own it.' : `Rent ${usd(k.rent)} a month.`, mood(h.mood) + '.'); return o;
  }
  if (b.kind === 'site') { const n = Math.round(b.done * 100); o.lines.push(b.project ? `About ${n}% paid for and built.` : `${many(b.roomsLater, 'room')}. About ${n}% done.`); return o; }
  if (b.shut) { o.lines.push('Somebody else could have the shelves.'); return o; }
  if (f) {
    if (b.own) { o.lines.push(`A branch of ${f.name}.`); o.act.push(['Show the main shop', b.own]); } else o.lines.push(b.staff ? many(b.staff, 'person works', 'people work') + ' here.' : 'Nobody on the payroll yet.');
    if (f.kind === 'rail') o.lines.push('A train every five minutes, if you wait.'); if (f.good) o.lines.push(`Sells ${f.good} out of town.`);
    for (const id of f.products) { const p = S.products[id]; if (!p) continue; const c = cats[p.cat]?.name; o.goods.push([!c || p.name === c ? p.name : `${p.name} (${c.toLowerCase()})`, '$' + (p.price / 100).toFixed(2), S.t ? num(p.sold) + ' sold last month' + (f.branches?.length ? ', all shops' : '') : '']); }
    return o;
  }
  if (b.id === 'exchange') o.lines.push('It opens when the town has 300 households.'); return o;
}
export function personCard(S, p) {
  const h = S.hh.find(h => h.id === p.hh), q = h?.people.find(x => x.id === p.id); if (!q) return null;
  return { title: q.name + ' ' + h.name, sub: `${age(q.age)}, ${jobOf(S, q)}`, lines: [mood(h.mood) + '.'], people: [], goods: [], act: [['Show their home', h.home], ...(S.firms[q.job] ? [['Show their work', q.job]] : [])] };
}
// Search list: { text, note, id: a building's id, top: 1 for landmarks }.
export function index(S, M, cats) {
  const out = []; for (const id in M.byId) { const b = M.byId[id]; if (b.place && !b.lesser) out.push({ text: nameOf(S, b), note: b.place === 'desk' ? 'your company' : '', id, top: 1 }); }
  for (const id in S.firms) if (M.byId[id] && !M.byId[id].place) out.push({ text: S.firms[id].name, note: S.firms[id].cats.map(c => cats[c]?.name.toLowerCase()).filter(Boolean).slice(0, 2).join(', ') || where(M.byId[id]), id });
  for (const id in M.byId) { const b = M.byId[id]; if (b.own) out.push({ text: nameOf(S, b), note: 'branch', id }); }
  for (const p of S.map.places || []) if (M.byId[p.id] && !M.byId[p.id].place) out.push({ text: p.name, note: 'built by the council', id: p.id });
  for (const h of S.hh) if (M.byId[h.home]) for (const q of h.people) out.push({ text: q.name + ' ' + h.name, note: where(M.byId[h.home]), id: h.home });
  return out;
}
export function find(list, q) {
  q = q.trim().toLowerCase(); if (!q) return list.filter(x => x.top);
  const score = x => { const t = x.text.toLowerCase(); return t.startsWith(q) ? 0 : t.includes(' ' + q) ? 1 : t.includes(q) ? 2 : x.note.toLowerCase().includes(q) ? 3 : 9; };
  return list.map(x => [score(x), x]).filter(a => a[0] < 9).sort((a, b) => a[0] - b[0] || (b[1].top || 0) - (a[1].top || 0) || (a[1].text < b[1].text ? -1 : 1)).slice(0, 8).map(a => a[1]);
}
