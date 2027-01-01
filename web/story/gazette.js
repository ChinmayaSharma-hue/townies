// The Gazette: turns a month of the town into a front page. No screen here.
//   const { page, mem } = frontPage(S, oldMem, { names: { A, B, town }, extra })     call once after each month; keep page and mem (plain JSON)
// Same town, month and mem always give the same page. extra = pieces from the story: { slot: 'lead'|'story'|'letter'|'ad'|'small'|'correction', head, text, from }.
import { facts, fill, dice, FMT, THING } from './facts.js';
import { STORIES, NEWS, AFTER } from './gazette-words.js';
import { WEATHER, ADS, LETTERS, SMALL, CORRECTIONS } from './gazette-small.js';
import { CATS, NEIGH } from '../../engine/data.js';
const key = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const safe = (fn, f) => { try { return !!fn(f); } catch { return false; } };
const YEAR = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const FIG = [['Households', 'hh', 'n'], ['Out of work', 'unemployment', 'pct'], ['Average wage', 'wage', '$'], ['Average rent', 'rent', '$'], ['Prices, yearly rate', 'infl', 'pct'], ['Bank rate', 'rate', 'pct2'], ['In the town\'s purse', 'townCash', '$'], ['Mood, of a hundred', 'mood', 'n']];

// Engine sentences that need a little help before they are fit to print.
const tidy = x => x.replace(/^Town hall: (.)(.*)$/, (_, a, b) => a.toUpperCase() + b).replace(/^Work begins: (.*)\.$/, 'Work has begun: $1.').replace(/^1 households arrived/, 'One household arrived').replace(' walked out of an old job over', ' walked out over').replace(/\$\d{4,}/g, m => '$' + m.slice(1).replace(/\B(?=(\d{3})+$)/g, ','));

export function frontPage(S, mem, o = {}) {
  const f = facts(S, o.names), t = f.t, M = { used: { ...(mem?.used || {}) }, ids: { ...(mem?.ids || {}) } }, rnd = dice((S.seed || 0) + ':paper:' + t), extra = slot => (o.extra || []).filter(e => e.slot === slot);
  const fits = a => a.filter(x => safe(x.need, f));
  // Never-used before used, oldest first, otherwise at random. Anything whose facts are missing drops out here. gap = months before a piece may come back.
  const choose = (arr, { get = x => x, w = () => 1, gap = 0, keep = true, facts: g = f } = {}) => {
    const a = []; for (const x of arr) { const raw = get(x), text = fill(raw, g); if (!text) continue; const k = key(String(raw)), since = M.used[k] === undefined ? 1e4 : t - M.used[k]; if (since < gap) continue; a.push({ x, text, k, s: since + rnd() * 3 * w(x) }); }
    a.sort((p, q) => q.s - p.s); if (a[0] && keep) M.used[a[0].k] = t; return a[0];
  };
  // What could be written about, best first: the month's figures, and what the engine reported.
  const now = (S.news || []).filter(n => n && (n.t === t || t === 1 && n.t === 0) && typeof n.text === 'string'), c = [], groups = new Map(), notices = [];
  for (const s of STORIES) if (safe(s.need, f) && t - (M.ids[s.id] ?? -99) >= (s.w >= 5 ? 3 : 5)) c.push({ ...s, w: s.w * (.65 + rnd() * .7) * (M.ids[s.id] === undefined ? 1.25 : 1) });
  now.forEach((n, i) => {
    if (n.kind === 'news') { const b = []; for (const e of n.fx || []) for (const l of AFTER[e.kind + (e.up ? '+' : '-')] || []) b.push({ l, g: { cat: THING[e.cat]?.[0], place: NEIGH[e.town]?.name, months: e.months } }); c.push({ id: 'n:' + n.text, beat: 'news' + i, w: 7 * (.7 + rnd() * .6), must: 1, heads: [n.text], raw: n.body ? [n.body] : [], after: b, lines: [n.text + (n.body ? '. ' + n.body : '.')] }); return; }
    if (['small', 'life', 'move', 'homes'].includes(n.kind)) return;
    const j = NEWS.findIndex(r => r.kind === n.kind && (!r.re || r.re.test(n.text))); if (j < 0) { notices.push(tidy(n.text)); return; }
    const g = groups.get(j) || { lines: [], g: { ...f, score: n.score, firm: n.text.match(NEWS[j].re || /^$/)?.groups?.firm } }; if (!g.lines.includes(tidy(n.text))) g.lines.push(tidy(n.text)); groups.set(j, g);
  });
  for (const [j, g] of groups) {
    const r = NEWS[j], id = 'k:' + j; let heads = r.heads, b = r.b; if (r.every && t - (M.ids[id] ?? -99) < r.every) { notices.push(...g.lines); continue; }
    if (r.kind === 'rate' && f.d_rate) ({ heads, b } = STORIES.find(q => q.id === (f.d_rate > 0 ? 'rateup' : 'ratedown')));
    c.push({ id, beat: r.beat, w: r.w * (.75 + rnd() * .5), must: r.w >= 6, heads, raw: g.lines.slice(0, 4), b, g: g.g, lines: g.lines });
  }
  c.sort((a, b) => (b.must ? 1 : 0) * 20 + b.w - (a.must ? 1 : 0) * 20 - a.w || (a.id < b.id ? -1 : 1));
  const out = [...extra('lead'), ...extra('story')].map(e => ({ id: 'story', beat: 'story', head: e.head, body: [].concat(e.text) })), seen = new Set(), told = new Set();
  // First with fresh headlines only. Then, if the page is thin, anything that fits. News that changes the month is never left out.
  for (const pass of [0, 1]) for (const s of c) {
    if (told.has(s.id) || out.length >= 5 || seen.has(s.beat) || pass && !s.must && out.length >= 3) continue;
    const gap = pass ? 0 : 11, opt = { gap, facts: s.g || f }, h = choose(s.heads, { ...opt, keep: false }); if (!h) continue; const a = s.raw ? null : choose(s.a, { facts: s.g || f }); if (!s.raw && !a) continue;
    M.used[h.k] = t; const body = s.raw ? [...s.raw] : [a.text];
    if (s.after) { const y = s.after.filter(y => fill(y.l, y.g)).map(y => ({ text: fill(y.l, y.g), k: key(y.l), s: (M.used[key(y.l)] === undefined ? 1e4 : t - M.used[key(y.l)]) + rnd() })).sort((p, q) => q.s - p.s)[0]; if (y) { M.used[y.k] = t; body.push(y.text); } }
    else for (let i = 0; i < (out.length ? 1 : 2); i++) { const x = choose(s.b, { gap: 9, facts: s.g || f }); if (x) body.push(x.text); }
    seen.add(s.beat); told.add(s.id); M.ids[s.id] = t; out.push({ id: s.id, beat: s.beat, head: h.text, body });
  }
  for (const s of c) if (s.lines && !told.has(s.id)) notices.push(...s.lines);
  if (!out.length) out.push({ id: 'none', beat: 'quiet', head: 'Nothing happened', body: ['The Gazette went out and looked. It looked again after lunch.'] });
  // The small print: fewer pieces rather than old ones.
  const letters = extra('letter').map(e => ({ from: e.from, text: e.text })), ads = extra('ad').map(e => e.text), small = [...extra('small').map(e => e.text), ...now.filter(n => n.kind === 'small').map(n => n.text)];
  const top = (list, least, most, arr, add, o) => { while (list.length < most) { const l = choose(arr(), { ...o, gap: list.length < least ? 0 : 20 }); if (!l) break; add(l); } }, text = { get: x => x.text, w: x => x.w || 1 };
  top(letters, 1, 2, () => fits(LETTERS).filter(x => !letters.some(y => y.from === x.from)), l => letters.push({ from: l.x.from, text: l.text }), text);
  top(ads, 2, 3, () => fits(ADS).filter(x => !ads.some(y => y.slice(0, 7) === x.text.slice(0, 7))), l => ads.push(l.text), text); top(small, 1, 2, () => fits(SMALL), l => small.push(l.text), text);
  const page = { t, name: f.named ? `The ${f.town.replace(/^the /i, '')} Gazette` : 'The Gazette', date: `${f.month}, year ${YEAR[f.year - 1] || f.year}`, season: f.season, weather: choose(WEATHER.some(x => x.ev && safe(x.need, f)) ? WEATHER.filter(x => x.ev && safe(x.need, f)) : fits(WEATHER), text)?.text || '', lead: out[0], stories: out.slice(1, 5),
    brief: [...notices, ...now.filter(n => ['homes', 'life', 'move'].includes(n.kind)).map(n => tidy(n.text))].filter((x, i, a) => a.indexOf(x) === i).slice(0, 5), letters, ads, small: small.slice(0, 3), correction: extra('correction')[0]?.text || (t % 2 ? null : choose(CORRECTIONS, text)?.text) || null,
    figures: FIG.filter(([, k]) => f[k] !== undefined).map(([label, k, m]) => { const v = FMT[m](f[k]), w = f['was_' + k] === undefined ? v : FMT[m](f['was_' + k]); return { label, value: v, ...(w !== v ? { was: w, dir: f['d_' + k] > 0 ? 'up' : 'down' } : {}) }; }) };
  for (const k in M.used) if (t - M.used[k] > 60) delete M.used[k]; for (const k in M.ids) if (t - M.ids[k] > 24) delete M.ids[k];
  return { page, mem: M };
}
// "Previously in town". pages = saved pages, newest last.
export function recap(S, pages = [], names) { const f = facts(S, names); return [...pages.slice(-3).map(x => `${x.date}. ${x.lead.head}`), fill('{town|up} has {hh|n} households and {townCash|$} in the purse.', f), fill('{leader} is ahead by {leadBy|$}.', f)].filter(Boolean); }
