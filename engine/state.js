// Makers and lookups. Use these to add anything to the town, so every record has every field.
import { open, pay, bal } from './money.js';
import { rnd, range, int, pick, norm, chance, weighted } from './rng.js';
import { CATS, CK, SURNAMES, NAMES, WAGE } from './data.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x; export { clamp };
const cache = new WeakMap();           // lookups by id, rebuilt when a list changes length or month; never saved
function look(S) { let c = cache.get(S); if (!c || c.t !== S.t || c.h !== S.hh.length || c.k !== S.homes.length || c.v !== S.ver) { c = { t: S.t, h: S.hh.length, k: S.homes.length, v: S.ver, hh: {}, home: {}, staff: null }; for (const h of S.hh) c.hh[h.id] = h; for (const k of S.homes) c.home[k.id] = k; cache.set(S, c); } return c; }
export const hhOf = (S, id) => look(S).hh[id];
export const homeOf = (S, id) => look(S).home[id];
// Call after hiring, firing or moving anybody, so staffOf is fresh.
export const touch = S => { S.ver++; };
// Everyone who works for an employer: [{p: person, h: household}]. Employers: a firm id, 'town', 'bank' or 'away' (a job outside town).
export function staffOf(S, id) { const c = look(S); if (!c.staff) { c.staff = {}; for (const h of S.hh) for (const p of h.people) if (p.job) (c.staff[p.job] ||= []).push({ p, h }); } return c.staff[id] || []; }
export const inWork = p => !!p.job;
export const canWork = p => p.age >= 18 && p.age < 67 && p.stage === 'adult';   // stage: 'child' | 'student' | 'adult' | 'retired'

export function newPerson(S, o = {}) {
  const age = o.age ?? range(S, 20, 60, 'people'); const edu = o.edu ?? (age < 18 ? 0 : weighted(S, [0, 1, 2, 3], e => [.1, .45, .27, .18][e], 'people'));
  return { id: 'r' + S.n++, name: o.name || pick(S, NAMES, 'people'), age, edu, skill: o.skill ?? +clamp(norm(S, [.78, .95, 1.15, 1.4][edu], .16, 'people') + clamp(age - 30, -10, 15) * .008, .5, 2.2).toFixed(3), stage: age < 18 ? 'child' : age >= 67 ? 'retired' : 'adult', job: null, wage: 0, since: S.t, idle: 0, trait: o.trait || null };
}
// Makes a household with money from outside (they bring their savings). Does not house them: set home yourself.
export function newHousehold(S, o = {}) {
  const id = 'h' + S.n++; open(S, id); const two = o.two ?? chance(S, .58, 'people'), old = o.old ?? chance(S, .14, 'people');
  const a = old ? range(S, 67, 82, 'people') : clamp(norm(S, 37, 11, 'people'), 19, 65), people = o.people || [newPerson(S, { age: a })];
  if (!o.people) { if (two) people.push(newPerson(S, { age: clamp(a + norm(S, 0, 3, 'people'), 19, 84) })); const kids = old ? 0 : a < 50 ? weighted(S, [0, 1, 2, 3], k => (two ? [.34, .27, .29, .1] : [.7, .18, .1, .02])[k], 'people') : chance(S, .3, 'people') ? 1 : 0; for (let i = 0; i < kids; i++) people.push(newPerson(S, { age: clamp(range(S, 0, Math.min(17.9, a - 19), 'people'), 0, 17.9) })); }
  const h = { id, name: o.name || pick(S, SURNAMES, 'people'), people, home: null, tenure: 'rent', taste: [0, 1, 2].map(() => +clamp(norm(S, 0, .45, 'people'), -1, 1).toFixed(3)), thrift: +rnd(S, 'people').toFixed(3), fuss: +rnd(S, 'people').toFixed(3), local: +rnd(S, 'people').toFixed(3), habit: {}, want: {}, mood: 62, inc: 0, incAvg: 0, spent: {}, invest: o.invest || weighted(S, ['none', 'value', 'income', 'trend', 'gossip', 'panic'], k => ({ none: .62, value: .09, income: .09, trend: .08, gossip: .06, panic: .06 })[k], 'people'), came: S.t, star: o.star || null, low: 0 };
  const cash = o.cash ?? Math.round(Math.exp(norm(S, 13.1, .9, 'people')) + (old ? 1500000 : 0)); if (cash) pay(S, 'w:away', id, cash, 'moved-in:savings');
  S.hh.push(h); touch(S); return h;
}
export function newHome(S, o = {}) { const k = { id: 'k' + S.n++, d: o.d ?? 0, x: o.x ?? +range(S, 20, 80, 'map').toFixed(1), y: o.y ?? +range(S, 20, 80, 'map').toFixed(1), rooms: o.rooms ?? int(S, 1, 4, 'map'), q: o.q ?? +range(S, .35, .8, 'map').toFixed(2), built: S.t, owner: o.owner || 'land', rent: o.rent ?? 0, value: o.value ?? 0, hh: null }; if (!k.value) k.value = Math.round((3400000 + 2300000 * k.rooms) * (.6 + .8 * k.q)); if (!k.rent) k.rent = Math.round(k.value * .0095 / 100) * 100; S.homes.push(k); return k; }
export const settle = (S, h, k) => { if (h.home) { const o = homeOf(S, h.home); if (o) o.hh = null; } h.home = k.id; k.hh = h.id; touch(S); };
// kind: 'player' | 'rival' (CR) | 'shop' | 'anchor' (sells a bulk good outside) | 'rail' | 'power' | 'build' | 'land'
export function newFirm(S, o) { open(S, o.id ||= 'f' + S.n++); const f = { id: o.id, name: o.name, kind: o.kind, cats: (o.cats || []).slice(), x: o.x ?? +range(S, 35, 65, 'map').toFixed(1), y: o.y ?? +range(S, 35, 65, 'map').toFixed(1), products: [], wage: o.wage ?? WAGE, jobs: o.jobs ?? 0, plant: 0, inv: 0, eq: 0, cap: 0, m: {}, hist: [], brand: o.brand ?? .3, ads: 0, bold: +rnd(S, 'firms').toFixed(3), listed: false, shares: o.shares ?? 0, good: o.good || null, alive: true, born: S.t, mem: {} }; S.firms[f.id] = f; return f; }
export function newProduct(S, f, o) { const c = CATS[o.cat]; const p = { id: 'p' + S.n++, firm: f.id, cat: o.cat, kind: o.kind || pick(S, c.kinds, 'firms'), name: o.name || o.kind || c.name, q: clamp(o.q ?? 5, 1, 10), style: (o.style || [0, 0, 0]).map(v => clamp(v, -1, 1)), local: clamp(o.local ?? .2, 0, 1), price: Math.max(1, Math.round(o.price ?? c.base)), stock: 0, val: 0, make: o.make ?? 0, export: o.export || {}, ads: o.ads || 0, known: o.known ?? .05, rep: .5, buzz: o.buzz || 0, born: S.t, sold: 0, lost: 0, sent: {}, hist: [] }; S.products[p.id] = p; f.products.push(p.id); return p; }
export const say = (S, kind, text, data) => { S.news.push({ t: S.t, kind, text, ...(data || {}) }); if (S.news.length > 400) S.news.splice(0, S.news.length - 400); };
