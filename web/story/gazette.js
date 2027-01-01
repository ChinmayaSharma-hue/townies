// The Gazette: turns a month of the town into a front page. No screen here.
//   const { page, mem } = frontPage(S, oldMem, { names: { A, B, town }, extra })     call once after each month; keep page and mem (plain JSON)
// Same town, month and mem always give the same page. extra = pieces from the story: { slot: 'lead'|'story'|'letter'|'ad'|'small'|'correction', head, text, from }.
import { facts, fill, dice, FMT } from './facts.js';
import { STORIES, NEWS, AFTER } from './gazette-words.js';
import { WEATHER, ADS, LETTERS, SMALL, CORRECTIONS } from './gazette-small.js';
import { CATS, NEIGH } from '../../engine/data.js';
const key = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const safe = (fn, f) => { try { return !!fn(f); } catch { return false; } };
const YEAR = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const FIG = [['Households', 'hh', 'n'], ['Out of work', 'unemployment', 'pct'], ['Average wage', 'wage', '$'], ['Average rent', 'rent', '$'], ['Prices, over a year', 'infl', 'pct'], ['Bank rate', 'rate', 'pct2'], ['In the town\'s purse', 'townCash', '$'], ['Mood', 'mood', 'n']];

export function frontPage(S, mem, o = {}) {
  const f = facts(S, o.names), t = f.t, M = { used: { ...(mem?.used || {}) }, ids: { ...(mem?.ids || {}) } }, rnd = dice((S.seed || 0) + ':paper:' + t), extra = slot => (o.extra || []).filter(e => e.slot === slot);
  // Never-used before used, oldest first, otherwise at random. Anything whose facts are missing drops out here.
  const choose = (arr, get = x => x, w = () => 1) => { const a = []; for (const x of arr) { const raw = get(x), text = fill(raw, f); if (text === null) continue; const k = key(String(raw)); a.push({ x, text, k, s: (M.used[k] === undefined ? 1e4 : t - M.used[k]) + rnd() * 3 * w(x) }); } a.sort((p, q) => q.s - p.s); if (a[0]) M.used[a[0].k] = t; return a[0]; };
  const fits = a => a.filter(x => safe(x.need, f)), now = (S.news || []).filter(n => n && n.t === t && typeof n.text === 'string'), c = [];
  for (const s of STORIES) if (safe(s.need, f) && t - (M.ids[s.id] ?? -99) >= (s.w >= 5 ? 2 : 4)) c.push({ ...s, w: s.w * (.65 + rnd() * .7) });
  for (const n of now) {
    if (n.kind === 'news') { const b = []; for (const e of n.fx || []) for (const l of AFTER[e.kind + (e.up ? '+' : '-')] || []) { const s = fill(l, { cat: CATS[e.cat]?.name.toLowerCase(), place: NEIGH[e.town]?.name, months: e.months }); if (s) b.push(s); } c.push({ id: 'n:' + n.text, beat: 'news', w: 5 * (.7 + rnd() * .6), heads: [n.text], raw: n.body ? [n.body] : [], b }); continue; }
    const N = NEWS[n.kind]; if (!N || ['life', 'move', 'homes'].includes(n.kind)) continue; const x = { firm: (n.text.match(/^(.+?) has closed/) || [])[1], score: n.score }, sub = a => a.map(l => fill(l, x)).filter(Boolean); let heads = sub(N.heads), b = sub(N.b);
    if (n.kind === 'rate' && f.d_rate) { const s = STORIES.find(q => q.id === (f.d_rate > 0 ? 'rateup' : 'ratedown')); heads = s.heads; b = s.b; }
    c.push({ id: 'k:' + n.kind, beat: n.kind, w: N.w * (.75 + rnd() * .5), heads, raw: [n.text], b });
  }
  c.sort((a, b) => b.w - a.w); const out = [...extra('lead'), ...extra('story')].map(e => ({ id: 'story', beat: 'story', head: e.head, body: [].concat(e.text) })), seen = new Set(), heard = new Set();
  for (const s of c) { if (out.length >= 5) break; if (seen.has(s.beat)) continue; const h = choose(s.heads), a = s.raw ? null : choose(s.a); if (!h || !s.raw && !a) continue; const body = [...(s.raw || [a.text]), choose(s.b)?.text, !out.length && s.b.length > 2 ? choose(s.b)?.text : null].filter(l => l && !heard.has(l)); body.forEach(l => heard.add(l)); seen.add(s.beat); M.ids[s.id] = t; out.push({ id: s.id, beat: s.beat, head: h.text, body }); }
  if (!out.length) out.push({ id: 'none', beat: 'quiet', head: 'Nothing happened', body: ['The Gazette went out and looked. It looked again after lunch.'] });
  const letters = extra('letter').map(e => ({ from: e.from, text: e.text })), ads = extra('ad').map(e => e.text), small = [...extra('small').map(e => e.text), ...now.filter(n => n.kind === 'small').map(n => n.text)];
  while (letters.length < 3) { const l = choose(fits(LETTERS).filter(x => !letters.some(y => y.from === x.from)), x => x.text, x => x.w); if (!l) break; letters.push({ from: l.x.from, text: l.text }); }
  while (ads.length < 4) { const l = choose(fits(ADS).filter(x => !ads.some(y => y.slice(0, 9) === x.text.slice(0, 9))), x => x.text, x => x.w); if (!l) break; ads.push(l.text); }
  while (small.length < 2) { const l = choose(fits(SMALL), x => x.text); if (!l) break; small.push(l.text); }
  const page = { t, name: f.named ? `The ${f.town} Gazette` : 'The Gazette', date: `${f.month}, year ${YEAR[f.year - 1] || f.year}`, season: f.season, weather: choose(fits(WEATHER), x => x.text)?.text || '', lead: out[0], stories: out.slice(1, 5), brief: now.filter(n => ['life', 'move', 'homes'].includes(n.kind)).slice(0, 4).map(n => n.text), letters, ads, small: small.slice(0, 3), correction: extra('correction')[0]?.text || choose(fits(CORRECTIONS), x => x.text)?.text || null,
    figures: FIG.filter(([, k]) => f[k] !== undefined).map(([label, k, m]) => { const v = FMT[m](f[k]), w = f['was_' + k] === undefined ? v : FMT[m](f['was_' + k]); return { label, value: v, ...(w !== v ? { was: w, dir: f['d_' + k] > 0 ? 'up' : 'down' } : {}) }; }) };
  for (const k in M.used) if (t - M.used[k] > 60) delete M.used[k]; for (const k in M.ids) if (t - M.ids[k] > 24) delete M.ids[k];
  return { page, mem: M };
}
// "Previously in town". pages = saved pages, newest last.
export function recap(S, pages = [], names) { const f = facts(S, names); return [...pages.slice(-3).map(x => `${x.date}. ${x.lead.head}`), fill('{town|up} has {hh|n} households and {townCash|$} in the purse.', f), fill('{leader} is ahead by {leadBy|$}.', f)].filter(Boolean); }
