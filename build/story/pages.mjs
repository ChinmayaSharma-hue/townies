// node build/story/pages.mjs            prints 12 front pages from real engine months, including empty and odd towns
// node build/story/pages.mjs check      48 months x several towns: repeats, leftover braces, typed digits, same page twice
import * as E from '../../engine/index.js'; import * as bots from '../../engine/bots.js';
import { frontPage } from '../../web/story/gazette.js';
import * as W from '../../web/story/gazette-words.js'; import * as Sm from '../../web/story/gazette-small.js';
const names = { A: 'Player A', B: 'Player B', town: 'Testing' };
export function run(seed, homes, months, o = {}) {
  const S = E.create(seed, homes ? { households: homes } : {}), a = o.bots && bots.player(o.bots[0], 'A', seed), b = o.bots && bots.player(o.bots[1], 'B', seed), pages = []; let mem;
  for (let i = 0; i < months; i++) {
    const D = { A: a ? a.plan(S) : {}, B: b ? b.plan(S) : {}, council: o.council?.(S, i + 1) || {} }; o.before?.(S, i + 1); E.month(S, D);
    const r = frontPage(S, mem, { names: o.names || names }); mem = r.mem; pages.push(r.page); o.each?.(S, r.page);
  }
  return { S, pages, mem };
}
export function print(p) {
  const L = [`######## ${p.name} | ${p.date} | ${p.weather}`, `## ${p.lead.head}`, ...p.lead.body.map(x => '   ' + x)];
  for (const s of p.stories) L.push(`-- [${s.id}] ${s.head}`, ...s.body.map(x => '   ' + x));
  L.push('brief: ' + p.brief.join(' / ')); for (const l of p.letters) L.push(`letter: ${l.text} -- ${l.from}`); for (const x of p.ads) L.push('ad: ' + x); for (const x of p.small) L.push('small: ' + x);
  L.push('correction: ' + p.correction, 'figures: ' + p.figures.map(f => `${f.label} ${f.value}${f.was ? ` (${f.dir} from ${f.was})` : ''}`).join(', '), ''); return L.join('\n');
}
const at = (r, n) => r.pages[n - 1];
if (process.argv[1].endsWith('pages.mjs')) {
  if (process.argv[2] !== 'check') {
    const st = Object.keys(bots.STYLES), duo = [st[0], st[1]];
    const r1 = run(1, 0, 14, { bots: duo }), r2 = run(5, 0, 6), r3 = run(9, 320, 20, { bots: duo, council: (S, t) => t === 3 ? { tariff: { all: .1 }, laws: [{ kind: 'tax', target: 'treats', amount: .1, months: 12 }], projects: [{ kind: 'library' }], bonds: 30000000 } : {} });
    const r4 = run(4, 12, 3), r5 = run(2, 900, 8, { bots: [st[2], st[3]] });
    const out = [at(r1, 1), at(r1, 2), at(r1, 7), at(r1, 12), at(r2, 3), at(r3, 3), at(r3, 4), at(r3, 17), at(r4, 2), at(r5, 8)];
    out.push(frontPage({}, null).page, frontPage({ t: 5, stats: [{ t: 4 }, { t: 5, hh: 1, pop: 1, came: 0, went: 0, townCash: -500 }], firms: {} }, null).page);
    out.forEach(p => console.log(print(p)));
  } else {
    let bad = 0; const no = (...a) => { bad++; console.log('BAD', ...a); };
    for (const [n, v] of Object.entries({ ...W, ...Sm })) { const t = []; const go = x => typeof x === 'string' ? t.push(x) : x && typeof x === 'object' ? Object.values(x).forEach(go) : 0; go(v); for (const x of t) if (/\d/.test(x.replace(/\{[^}]*\}/g, '')) && !/^(n|k):/.test(x)) no('digit in', n, x); }
    const st = Object.keys(bots.STYLES);
    for (const [seed, homes, b] of [[1, 0, [st[0], st[1]]], [2, 0, null], [3, 320, [st[2], st[3]]], [4, 900, [st[1], st[2]]], [5, 20, null]]) {
      const { pages } = run(seed, homes, 48, { bots: b }), again = run(seed, homes, 48, { bots: b }).pages; if (JSON.stringify(pages) !== JSON.stringify(again)) no('not repeatable', seed);
      const seen = {}, within = []; for (const p of pages) { const all = [p.weather, p.lead.head, ...p.lead.body, ...p.stories.flatMap(s => [s.head, ...s.body]), ...p.letters.map(l => l.text), ...p.ads, ...p.small, p.correction].filter(Boolean); if (new Set(all).size < all.length) within.push(p.t); for (const x of all) { if (/[{}]|undefined|NaN|null|Infinity/.test(x)) no('leak', seed, p.t, x); (seen[x] ||= []).push(p.t); } }
      const rep = Object.entries(seen).filter(([, a]) => a.length > 1).sort((a, b) => b[1].length - a[1].length), total = Object.values(seen).reduce((s, a) => s + a.length, 0), ids = {}; for (const p of pages) for (const s of [p.lead, ...p.stories]) ids[s.id.slice(0, 2) === 'n:' ? 'news' : s.id] = (ids[s.id.slice(0, 2) === 'n:' ? 'news' : s.id] || 0) + 1;
      const near = rep.filter(([, a]) => a.some((t, i) => i && t - a[i - 1] < 12));
      console.log(`seed ${seed} homes ${homes}: ${total} pieces, ${rep.reduce((s, [, a]) => s + a.length - 1, 0)} repeats, ${near.length} within a year; same page twice: ${within.join() || 'never'}; short pages ${pages.filter(p => p.stories.length < 4).length}`);
      console.log('  stories', JSON.stringify(ids)); for (const [x, a] of near.sort((p, q) => q[1].length - p[1].length).slice(0, 12)) console.log('   ', a.join(','), x.slice(0, 110));
    }
    console.log(bad ? bad + ' bad' : 'no broken text');
  }
}
