// The town hall: taxes, services, building, bonds, laws and votes.
// Every choice costs somebody something. Taxes take spending power, services take staff from shops, buildings bring debt and upkeep,
// laws need clerks to enforce them. Quality of a service moves slowly, so cuts look free for about half a year and then are not.
import { pay, toBank, lend, bal, debt } from './money.js';
import { earn, spend, profit } from './books.js';
import { hhOf, staffOf, say, clamp } from './state.js';
import { CATS, CK, WAGE, NEIGH, HOURS } from './data.js';
import * as bank from './bank.js'; import * as trade from './trade.js'; import { month as runMonth } from './month.js';

export const K = {
  start: { income: .07, sales: .05, property: .008, profit: .1 },   // opening rates: they just about pay for opening services. Building anything means raising more, or borrowing
  grant: 2600, grantCap: 9,                 // outside grant in cents per head a month; it shrinks once the town is sitting on 9 months of spending
  supplies: .3, clerks: [1.3, 260],         // each dollar of public wages needs 30c of supplies; 1.3 clerks plus one per 260 people
  rise: .09, fall: .055,                    // services improve by 9% of the gap a month and fade by 5.5% (half gone in a year)
  lotFee: 340000, lotFeeMax: 12,            // builders pay the town $3,400 for each new home on its streets
  bondYears: 5, taxMax: { income: .45, sales: .25, property: .04, profit: .5 }, step: { income: .05, sales: .05, property: .006, profit: .1 },   // most a tax may move in a month
  idle: 6,                                  // months of spending the town may sit on. If nobody at the town hall decides anything for a year, half the excess goes back to residents
  projectsAtOnce: 3, laws: 8, lawCost: 45000, reserve: 1.5,
};
// Staff each service needs at level 1. REAL.md rows 35 and 36: a teacher per 15.4 pupils plus about four helpers for every ten teachers; about 2.6
// constables per 1,000. All together about 4% of residents work for the town, as in the US. A village still needs at least somebody.
const pupils = S => { let n = 0; for (const h of S.hh) for (const p of h.people) if (p.age >= 5 && p.age < 18) n++; return n; };
const people = S => { let n = 0; for (const h of S.hh) n += h.people.length; return n; };
export const SERVICES = {
  school: { name: 'School', staff: (n, k) => .2 + k / 10.8, room: (S) => 55 + 190 * has(S, 'school') + 420 * has(S, 'school2'), load: (n, k) => k },
  clinic: { name: 'Clinic', staff: n => .5 + n / 210, room: S => 650 + 1500 * has(S, 'clinic') + 2500 * has(S, 'hospital'), load: n => n },
  safety: { name: 'Constable', staff: n => .5 + n / 380 }, streets: { name: 'Streets and lamps', staff: n => .4 + n / 270 }, parks: { name: 'Parks', staff: n => .2 + n / 700 },
};
export const SK = Object.keys(SERVICES);

// What can be built. at = households needed first. run = upkeep a month, staff = extra town jobs. grant = share of the cost paid from outside.
// fx: numbers other parts of the town read with effect(S, name). Names ending in * multiply; the rest add up.
export const PROJECTS = {
  street: { name: 'A new street', cost: 6800000, months: 2, at: 0, many: 1, lots: 18, run: 15000, text: 'Room for 18 more homes.' },
  works: { name: 'Works yard', cost: 15000000, months: 2, grant: .4, at: 40, many: 24, zone: 'works', run: 40000, fx: { mood: -.5 }, text: 'A level yard by the line, big enough to tempt one new employer. It does not promise one, and the neighbours will hear it.' },
  park: { name: 'A park', cost: 4200000, months: 2, at: 60, many: 4, run: 45000, fx: { mood: 1.5 }, text: 'Somewhere to sit. People near it are happier.' },
  siding: { name: 'Goods siding', cost: 26000000, months: 5, at: 90, run: 90000, grant: .2, fx: { 'freight*': .78 }, text: 'Cheaper to send goods out and bring them in.' },
  school: { name: 'First school', cost: 24000000, months: 5, at: 120, run: 110000, grant: .4, fx: { mood: 1 }, text: 'A proper school. Slow to pay back, and then it never stops.' },
  library: { name: 'Library', cost: 15000000, months: 4, at: 150, run: 70000, staff: 2, fx: { mood: 1, learn: .15 }, text: 'Grown-ups keep learning. So do the children who live there, in effect.' },
  market: { name: 'Market hall', cost: 17000000, months: 4, at: 180, run: 80000, fx: { visitors: .015, 'local*': 1.08 }, text: 'Brings shoppers in and keeps our own at home.' },
  clinic: { name: 'Clinic', cost: 16000000, months: 4, at: 200, run: 90000, grant: .3, fx: { mood: 1, health: .05 }, text: 'Fewer days lost to coughs.' },
  branch: { name: 'Proper bank branch', cost: 6000000, months: 3, at: 200, run: 0, fx: { credit: 1 }, text: 'Slightly cheaper loans for everybody.' },
  theatre: { name: 'Theatre', cost: 30000000, months: 6, at: 250, run: 160000, staff: 3, fx: { mood: 2, visitors: .025 }, text: 'Visitors, tears, and a great deal of supper afterwards.' },
  highstreet: { name: 'High street', cost: 34000000, months: 5, at: 300, run: 140000, fx: { visitors: .02, 'reach*': .88, shops: 12 }, text: 'Room for more shops, close together.' },
  bus: { name: 'Bus line', cost: 20000000, months: 3, at: 450, run: 260000, staff: 4, fx: { 'reach*': .75, 'commute*': 1.35 }, text: 'The far streets stop feeling far. More people can work in other towns.' },
  school2: { name: 'Second school', cost: 52000000, months: 7, at: 450, run: 220000, grant: .4, fx: { mood: 1, learn: .05 }, text: 'Smaller classes, and something for parents to argue about.' },
  hospital: { name: 'Cottage hospital', cost: 120000000, months: 9, at: 600, run: 500000, staff: 16, grant: .55, fx: { mood: 3, health: .08, visitors: .01 }, fees: 4600000, text: 'Serves all four towns. Patients come by train and their towns pay for them.' },
  university: { name: 'University', cost: 190000000, months: 12, at: 750, run: 700000, staff: 22, grant: .55, fx: { mood: 2, learn: .2, 'research*': 1.35, students: 120, visitors: .01 }, fees: 7200000, text: 'Small, and for all four towns. It is known for its cats.' },
};
const has = (S, k) => S.council.built[k] || 0;
// effect(S, 'mood'), effect(S, 'freight*') ... for the other modules. Finished buildings only.
export function effect(S, name) { const mul = name.endsWith('*'); let v = mul ? 1 : 0; for (const k in S.council.built) { const e = PROJECTS[k]?.fx?.[name]; if (e !== undefined) for (let i = S.council.built[k]; i > 0; i--) v = mul ? v * e : v + e; } return v; }
export const freeLots = S => { let n = 0; for (const d of S.map.districts) n += d.lots; return n - S.homes.length; };

// Laws. target = a category, or 'all'. Laws may not name one company: Judge Chappy strikes those out.
export const LAWS = {
  tax: { name: 'Extra tax', min: .01, max: .3, say: (t, v) => `An extra ${Math.round(v * 100)}% tax on ${t}` }, subsidy: { name: 'Help with the price', min: .01, max: .3, say: (t, v) => `The town pays ${Math.round(v * 100)}% towards ${t}` },
  ban: { name: 'Ban', min: 1, max: 1, one: 1, say: t => `No selling of ${t}` }, cap: { name: 'Highest price', min: 100, max: 1e7, cents: 1, one: 1, say: (t, v) => `${t} may cost no more than $${(v / 100).toFixed(2)}` },
  licence: { name: 'Licence', min: 1000, max: 300000, cents: 1, say: (t, v) => `Sellers of ${t} pay $${Math.round(v / 100)} a month` }, hours: { name: 'Shorter opening hours', min: .05, max: .5, say: (t, v) => `Opening hours for ${t} cut by ${Math.round(v * 100)}%` },
  adverts: { name: 'Limits on adverts', min: .1, max: 1, say: (t, v) => v >= 1 ? `No adverts for ${t}` : `${Math.round(v * 100)}% fewer adverts for ${t}` }, quality: { name: 'Lowest quality allowed', min: 2, max: 8, say: (t, v) => `${t} must be at least quality ${Math.round(v)}` },
};
// Strength of a law right now, 0 if there is none. tax, subsidy, licence, hours and adverts add up; cap takes the lowest; quality the highest.
export function lawOn(S, kind, target) { const a = S.council.laws; let v = 0; for (let i = 0; i < a.length; i++) { const l = a[i]; if (l.kind !== kind || l.target !== 'all' && l.target !== target) continue; v = kind === 'cap' ? (v ? Math.min(v, l.amount) : l.amount) : kind === 'quality' || kind === 'ban' ? Math.max(v, l.amount) : v + l.amount; } return kind === 'adverts' ? Math.min(1, v) : kind === 'hours' ? Math.min(.5, v) : kind === 'tax' || kind === 'subsidy' ? Math.min(.4, v) : v; }
const tname = t => t === 'all' ? 'everything' : CATS[t] ? CATS[t].name.toLowerCase() : t;
export const lawText = l => { const s = LAWS[l.kind].say(tname(l.target), l.amount); return s[0].toUpperCase() + s.slice(1); };

export function init(S) {
  const c = S.council; c.tax = { ...c.tax, ...K.start }; c.built = {}; c.quality = { school: .9, clinic: .9, safety: 1, streets: .9, parks: .9 }; c.minWage ??= 120000;
  c.seats = [
    { id: 'plumb', name: 'Hettie Plumb', job: 'builder', line: 'If it is not being built, it is falling down.', owed: 0, mood: 0 },
    { id: 'quill', name: 'Ignatius Quill', job: 'retired auditor', line: 'I have read the whole budget. Twice.', owed: 0, mood: 0 },
    { id: 'osei', name: 'Nurse Osei', job: 'district nurse', line: 'Ask who it lands on.', owed: 0, mood: 0 }];
  c.x = { rev: [], cost: [], revYear: Math.round(S.hh.length * 800000), costMonth: S.hh.length * 60000, year: { in: {}, out: {} }, missed: 0, homes: S.homes.length, short: 0 };
  c.jobs = staffNeed(S).total;
}
// Town jobs wanted at today's service levels.
export function staffNeed(S) {
  const c = S.council, n = people(S), k = pupils(S), by = {}; let t = 0; for (const s of SK) t += by[s] = SERVICES[s].staff(n, k) * clamp(+c.services[s] || 0, 0, 1.5);
  by.clerks = K.clerks[0] + n / K.clerks[1] + c.laws.length * .2; t += by.clerks; by.places = 0; for (const b in c.built) by.places += (PROJECTS[b]?.staff || 0) * c.built[b]; t += by.places; return { by, total: Math.max(1, Math.round(t)) };
}

// ---- proposals --------------------------------------------------------------------------------------------------------
const num = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : d; };
// Turn whatever arrived from a browser into a proposal the town could legally pass. Also lists what was refused, and why.
export function clean(S, d) {
  const c = S.council, o = { no: [] }; if (!d || typeof d !== 'object') return o; const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, arr = v => Array.isArray(v) ? v.slice(0, 12) : [];
  for (const k in K.taxMax) if (obj(d.tax)[k] !== undefined) { const now = c.tax[k], v = num(d.tax[k], 0, K.taxMax[k], now), w = clamp(v, now - K.step[k], now + K.step[k]); if (Math.abs(w - now) > 1e-6) (o.tax ||= {})[k] = +w.toFixed(4); if (Math.abs(w - v) > 1e-6) o.no.push(`The ${k} tax can only move ${+(K.step[k] * 100).toFixed(1)} points a month.`); }
  for (const t of [...Object.keys(NEIGH), 'all']) if (obj(d.tariff)[t] !== undefined) (o.tariff ||= {})[t] = +num(d.tariff[t], 0, 1, c.tariff[t] || 0).toFixed(4);
  for (const s of SK) if (obj(d.services)[s] !== undefined) { const v = +num(d.services[s], 0, 1.5, c.services[s]).toFixed(3); if (v !== c.services[s]) (o.services ||= {})[s] = v; }
  if (d.benefit !== undefined) { const v = +num(d.benefit, 0, .9, c.benefit).toFixed(3); if (v !== c.benefit) o.benefit = v; }
  if (d.minWage !== undefined) { const v = Math.round(num(d.minWage, 0, avgWage(S) * 1.1, c.minWage)); if (v !== c.minWage) o.minWage = v; }
  // While the county's man is here the town may not cut taxes, raise spending, or start anything.
  const held = c.x.county > 0; if (held) { for (const k in o.tax || {}) if (o.tax[k] < c.tax[k]) { delete o.tax[k]; } for (const s in o.services || {}) if (o.services[s] > c.services[s]) delete o.services[s]; if (o.benefit > c.benefit) delete o.benefit; if (d.projects || d.services || d.tax) o.no.push('The county is in charge of the money until the books recover.'); }
  let going = c.projects.length; for (const p of held ? [] : arr(d.projects)) { const q = p && Object.hasOwn(PROJECTS, p.kind) ? PROJECTS[p.kind] : null; if (!q) { o.no.push('Nobody knows how to build that.'); continue; } const n = has(S, p.kind) + c.projects.filter(x => x.kind === p.kind).length;
    if (S.hh.length < q.at) { o.no.push(`${q.name} needs ${q.at} households first.`); continue; } if (q.many !== 1 && n >= (q.many || 1)) { o.no.push(`We already have ${q.name.toLowerCase()}.`); continue; } if (going >= K.projectsAtOnce) { o.no.push('The builders can only manage three things at once.'); continue; }
    going++; (o.projects ||= []).push({ kind: p.kind, x: num(p.x, 2, 98, null), y: num(p.y, 2, 98, null), name: typeof p.name === 'string' ? p.name.slice(0, 40) : null }); }
  for (const id of arr(d.repeal)) if (c.laws.some(l => l.id === id)) (o.repeal ||= []).push(id);
  let laws = c.laws.length - (o.repeal?.length || 0); for (const l of arr(d.laws)) { const q = l && Object.hasOwn(LAWS, l.kind) ? LAWS[l.kind] : null, t = l && (l.target === 'all' || CK.includes(l.target)) ? l.target : null; if (!q || !t) { o.no.push(l && S.firms[l.target] ? 'A law may not name one company. Judge Chappy would strike it out.' : 'That law does not make sense.'); continue; }
    if (q.one && t === 'all') { o.no.push('That has to name one kind of thing.'); continue; } if (l.kind === 'ban' && t === 'food') { o.no.push('People have to eat.'); continue; } if (laws >= K.laws) { o.no.push('Eight laws at a time. Repeal one first.'); continue; }
    laws++; (o.laws ||= []).push({ kind: l.kind, target: t, amount: q.cents ? Math.round(num(l.amount, q.min, q.max, q.min)) : +num(l.amount, q.min, q.max, q.min).toFixed(3), months: Math.round(num(l.months, 1, 48, 12)) }); }
  if (d.bonds !== undefined) { const v = Math.round(num(d.bonds, 0, 1e12, 0)), q = bank.quote(S, 'town', 'bond'); if (v > 0) { o.bonds = Math.min(v, q.max); if (o.bonds < v) o.no.push('Lenders will not go that high.'); if (o.bonds < 100000) delete o.bonds; } }
  if (d.deal && typeof d.deal === 'object') o.deal = d.deal;
  if (d.lobby && typeof d.lobby === 'object') { o.lobby = {}; for (const s of c.seats) o.lobby[s.id] = num(d.lobby[s.id], -1, 1, 0); }
  return o;
}
export function avgWage(S) { let t = 0, n = 0; for (const h of S.hh) for (const p of h.people) if (p.job) { t += p.wage / p.skill; n++; } return n ? t / n : WAGE; }

// Put a passed proposal into effect, and deal with laws that have run out.
export function enact(S, d) {
  const c = S.council, o = clean(S, d); c.refused = o.no; const log = [];
  if (o.tax) { for (const k in o.tax) log.push(`${k} tax ${o.tax[k] > c.tax[k] ? 'up' : 'down'} to ${+(o.tax[k] * 100).toFixed(1)}%`); Object.assign(c.tax, o.tax); }
  if (o.tariff) { for (const t in o.tariff) if ((c.tariff[t] || 0) !== o.tariff[t]) log.push(`tariff on ${NEIGH[t]?.name || 'all three towns'} now ${Math.round(o.tariff[t] * 100)}%`); Object.assign(c.tariff, o.tariff); }
  if (o.services) { Object.assign(c.services, o.services); log.push('service budgets changed'); } if (o.benefit !== undefined) { c.benefit = o.benefit; log.push(`benefit now ${Math.round(o.benefit * 100)}% of old pay`); } if (o.minWage !== undefined) { c.minWage = o.minWage; log.push(`lowest wage now $${Math.round(o.minWage / 100)} a month`); }
  for (const id of o.repeal || []) { const l = c.laws.find(l => l.id === id); log.push(`repealed: ${lawText(l)}`); c.laws = c.laws.filter(l => l.id !== id); }
  for (const l of c.laws) if (l.until <= S.t) say(S, 'law', `A law has run out: ${lawText(l)}.`); c.laws = c.laws.filter(l => l.until > S.t);
  for (const l of o.laws || []) { const x = { id: 'w' + S.n++, kind: l.kind, target: l.target, amount: l.amount, until: S.t + l.months, t: S.t }; c.laws.push(x); log.push(`new law: ${lawText(x)}`); }
  for (const p of o.projects || []) { const q = PROJECTS[p.kind], n = S.map.districts.length, a = n * 2.4, r = 20 + n * 2.2, infl = S.world.level || 1; c.projects.push({ id: 'j' + S.n++, kind: p.kind, name: p.name || (p.kind === 'street' ? STREETS[(n - 1) % STREETS.length] : q.name), cost: Math.round(q.cost * infl), left: Math.round(q.cost * infl), months: q.months, x: +(p.x ?? clamp(50 + Math.cos(a) * r, 4, 96)).toFixed(1), y: +(p.y ?? clamp(50 + Math.sin(a) * r * .8, 4, 96)).toFixed(1), started: S.t, slow: 0 }); log.push(`work begins: ${q.name.toLowerCase()}`); }
  if (o.bonds) { const got = sellBonds(S, o.bonds); if (got) log.push(`town bonds sold: $${Math.round(got / 100).toLocaleString('en-US')}`); }
  if (o.deal) { c.deal = o.deal; trade.deal?.(S, o.deal); }
  if (log.length) { c.hist.push({ t: S.t, what: log }); if (c.hist.length > 60) c.hist.shift(); for (const l of log) say(S, 'council', 'Town hall: ' + l + '.'); }
  c.jobs = staffNeed(S).total;
}
const STREETS = ['Lantern Row', 'Kettle Lane', 'Signal Street', 'Marigold Terrace', 'Long Acre Road', 'Umbrella Yard', 'Clockmaker Street', 'Heron Walk', 'Button Street', 'Plum Hill', 'Night Mail Road', 'Saffron Street', 'Pickle Lane', 'Semaphore Way', 'Harbour View (no view)', 'Thimble Court', 'Lamplighter Road', 'Tamarind Street', 'Whistle Lane', 'Far End'];

// ---- borrowing --------------------------------------------------------------------------------------------------------
export const townDebt = S => { let t = debt(S, 'town'); for (const b of S.council.bonds) t += b.bal; return t; };
// Residents with plenty of savings buy first, then the bank if it has capital to spare, then investors far away. Fixed rate, repaid monthly.
function sellBonds(S, cents) {
  const q = bank.quote(S, 'town', 'bond'), c = S.council, rate = q.rate, put = (id, n) => { n = pay(S, id, 'town', n, 'bond:sold'); if (n > 0) c.bonds.push({ id: 'b' + S.n++, holder: id, bal: n, was: n, rate, left: K.bondYears * 12, t: S.t }); return n; }; let left = cents, home = Math.round(cents * .3);
  for (const h of S.hh) { if (home < 50000) break; const spare = bal(S, h.id) - 8 * (h.incAvg || 300000); if (spare > 300000) { const n = put(h.id, Math.min(home, Math.floor(spare * .25 / 10000) * 10000)); home -= n; left -= n; } }
  const own = Math.min(Math.round(cents * .4), Math.round(bank.openness(S) * Math.max(0, S.bank.equity) * 1.2)); if (own > 50000 && left > own) { lend(S, 'town', own, { kind: 'bond', spread: Math.max(.002, rate - S.bank.rate), months: K.bondYears * 12 }); left -= own; }
  if (left > 0) put('w:funds', left); return cents;
}
// The town can't make payroll: the bank covers it at a price, within reason. Called by people.payday.
export function cover(S, cents) { const q = bank.quote(S, 'town', 'bond'), n = Math.ceil(Math.min(cents, q.max)); S.council.x.short++; if (!(n > 0)) return 0; lend(S, 'town', n, { kind: 'bond', spread: q.spread + .025, months: 24 }); return n; }
// A leaver keeps their bonds and is paid by post; an heir inherits them.
export function handover(S, id, heir) { for (const b of S.council.bonds) if (b.holder === id) b.holder = heir || 'w:funds'; }

// What households spent this month, by category and bill. Counted here, before anybody moves away, for the statistics.
export const tally = S => { const t = {}; for (const h of S.hh) for (const k in h.spent) t[k] = (t[k] || 0) + h.spent[k]; return t; };

// ---- the month's bills ------------------------------------------------------------------------------------------------
export function settle(S) {
  const c = S.council, x = c.x, n = people(S), k = pupils(S), build = S.firms.build, power = S.firms.power; let inn = 0, outc = 0; const got = (w, v) => { inn += v; x.year.in[w] = (x.year.in[w] || 0) + v; return v; }, cost = (w, v) => { outc += v; x.year.out[w] = (x.year.out[w] || 0) + v; return v; };
  S.last.spent = tally(S); const F = S.flow; got('income tax', F['tax:income'] || 0); got('sales tax', F['tax:sales'] || 0); got('tariffs', F['tax:tariff'] || 0); got('tax on shares', (F['tax:shares'] || 0) + (F['tax:dividend'] || 0)); got('profit tax', F['tax:profit'] || 0);
  cost('wages', F['wage:public'] || 0); cost('benefits', F.benefit || 0); cost('subsidies', F.subsidy || 0); cost('interest', F['interest:bond'] || 0);      // the last is on bonds the bank holds, paid a moment ago
  // Property tax: a twelfth of the yearly rate on every home, paid by its owner, and half the rate on workshops and machines.
  const pr = c.tax.property / 12, own = {}; for (const h of S.homes) own[h.owner] = (own[h.owner] || 0) + h.value; let pt = 0, ft = 0; for (const o in own) { const v = own[o] * pr, q = S.firms[o] ? spend(S, S.firms[o], 'town', v, 'tax', 'tax:property') : 0; ft += q; pt += S.firms[o] ? q : S.acc[o] !== undefined || o.startsWith('w:') ? pay(S, o, 'town', v, 'tax:property') : 0; }
  for (const id in S.firms) { const f = S.firms[id]; if (!f.alive) continue; if (id !== 'land') { const q = spend(S, f, 'town', f.plant * pr * .5, 'tax', 'tax:property'); pt += q; ft += q; }
    // Profit tax on this month's profit, after using up earlier losses. Gains and losses on shares are left out, in both directions.
    const p = profit(f) - (f.m.other || 0), m = (f.mem.tax ||= { loss: 0 }); if (p <= 0) m.loss = Math.min(1e12, m.loss - p); else { const use = Math.min(m.loss, p); m.loss -= use; if (p > use) ft += got('profit tax', spend(S, f, 'town', (p - use) * c.tax.profit, 'tax', 'tax:profit')); }
    for (const l of c.laws) if (l.kind === 'licence' && f.products.some(q => l.target === 'all' || S.products[q].cat === l.target)) got('licences', spend(S, f, 'town', l.amount, 'fees', 'licence')); }
  got('property tax', pt); x.firmTax = ft;
  // Builders pay for the street each new home stands on.
  const nw = Math.max(0, S.homes.length - x.homes); x.homes = S.homes.length; if (nw && S.firms.land) got('building fees', spend(S, S.firms.land, 'town', Math.min(nw, 200) * K.lotFee, 'fees', 'lot-fee'));
  // Outside grant per head, smaller when the town is already well off.
  const cushion = bal(S, 'town') / Math.max(1, x.costMonth); got('grant', pay(S, 'w:county', 'town', n * K.grant * (S.world.level || 1) * clamp(1.15 - cushion / K.grantCap, .25, 1.15), 'grant'));
  for (const b in c.built) if (PROJECTS[b]?.fees) got('fees from other towns', pay(S, 'w:county', 'town', PROJECTS[b].fees * (S.world.level || 1) * (.55 + .45 * clamp((c.jobs ? staffOf(S, 'town').length / c.jobs : 1), 0, 1)), 'fees'));
  // Supplies: part from here (the boiler, the builders), the rest from away.
  const bill = (S.flow['wage:public'] || 0) * K.supplies, buy = (f, v) => f && f.alive ? earn(S, f, 'town', v, 'sales', 'supplies') : pay(S, 'town', 'w:away', v, 'supplies');
  cost('supplies', buy(build, bill * .2) + buy(power, bill * .15) + pay(S, 'town', 'w:away', bill * .65, 'supplies')); let up = c.laws.length * K.lawCost; for (const b in c.built) up += (PROJECTS[b]?.run || 0) * c.built[b]; up *= S.world.level || 1; cost('upkeep', buy(build, up * .4) + buy(power, up * .2) + pay(S, 'town', 'w:away', up * .4, 'upkeep'));
  // Bonds: level repayment plus fixed interest. If the town can't pay in full, everybody gets the same share and lenders remember.
  let due = 0; for (const b of c.bonds) due += b.bal * b.rate / 12 + b.bal / b.left; const share = due > 0 ? Math.min(1, bal(S, 'town') / due) : 1;
  for (const b of c.bonds) { const i = b.bal * b.rate / 12 * share, p = Math.min(b.bal, Math.ceil(b.bal / b.left * share)), to = b.holder.startsWith('w:') || S.acc[b.holder] !== undefined ? b.holder : 'w:funds'; cost('interest', pay(S, 'town', to, i, 'interest:bond')); const q = pay(S, 'town', to, p, 'bond:repaid'); b.bal -= q; if (share >= 1 || b.left > 12) b.left = Math.max(1, b.left - 1); } c.bonds = c.bonds.filter(b => b.bal > 0); if (share < .98) { x.missed++; if (x.missed % 3 === 1) say(S, 'council', 'The town missed a payment on its bonds. Ignatius Quill has gone very quiet.'); } else x.missed = Math.max(0, x.missed - .25);
  works(S, cost);
  // Running totals: what a normal month costs, and a year of income.
  x.rev.push(Math.round(inn)); x.cost.push(Math.round(outc)); if (x.rev.length > 12) { x.rev.shift(); x.cost.shift(); } const sum = a => a.reduce((p, q) => p + q, 0); x.revYear = Math.round(sum(x.rev) / x.rev.length * 12); x.costMonth = Math.max(100000, Math.round((S.flow['wage:public'] || 0) * (1 + K.supplies) + (S.flow.benefit || 0) + up)); x.now = { in: Math.round(inn), out: Math.round(outc) };
  // Broke for months: the county steps in and trims every service until the books recover.
  if (bal(S, 'town') < x.costMonth * .15 && bank.quote(S, 'town', 'bond').max < x.costMonth) { for (const s of SK) c.services[s] = +Math.max(.35, c.services[s] - .05).toFixed(3); c.benefit = Math.max(Math.min(.3, c.benefit), c.benefit - .03); if (c.tax.income < .12) c.tax.income = +Math.min(.12, c.tax.income + .01).toFixed(4); if (!x.county) say(S, 'council', 'The county has sent a man with a briefcase. He will be trimming services and raising taxes until the books recover.'); x.county = (x.county || 0) + 1; } else if (x.county && bal(S, 'town') > x.costMonth * 2) { x.county = 0; say(S, 'council', 'The man from the county has gone home. He left the briefcase, which was empty.'); }
  // Service quality drifts towards what is being paid for, allowing for empty posts and crowded rooms.
  const need = staffNeed(S), fill = need.total ? clamp(staffOf(S, 'town').length / need.total, 0, 1) : 1; for (const s of SK) { const v = SERVICES[s], room = v.room ? clamp(v.room(S) / Math.max(1, v.load(n, k)), .4, 1) : 1, want = clamp(c.services[s] * fill * room, 0, 1.4), q = c.quality[s]; c.quality[s] = +(q + (want - q) * (want > q ? K.rise : K.fall)).toFixed(4); }
  c.fill = +fill.toFixed(3);
  // Public pay follows local pay, slowly, and never falls.
  c.wage = Math.round(Math.max(c.wage, c.wage + .08 * (avgWage(S) * .99 - c.wage)));
  // Approval: how people feel, how services are, whether there is work, and what they are taxed.
  let md = 0, idle = 0, work = 0; for (const h of S.hh) { md += h.mood; for (const p of h.people) if (p.job) work++; else if (p.stage === 'adult') idle++; } md /= S.hh.length || 1; const qs = SK.reduce((a, s) => a + c.quality[s], 0) / SK.length, t = md * .62 + qs * 26 - Math.max(0, idle / Math.max(1, idle + work) - .05) * 120 - (c.tax.income - K.start.income) * 90 - (c.tax.sales - K.start.sales) * 110 - (c.tax.property - K.start.property) * 600 - x.missed * 3; c.approval = +clamp(c.approval + .15 * (t - c.approval), 0, 100).toFixed(2);
  for (const s of c.seats) { s.owed = +(s.owed * .9).toFixed(3); }
  if (S.t % 12 === 0 && !c.projects.length && !(c.hist.length && S.t - c.hist[c.hist.length - 1].t < 12)) { const each = Math.floor((bal(S, 'town') - K.idle * x.costMonth) * .5 / Math.max(1, S.hh.length)); if (each > 2000) { for (const h of S.hh) cost('refunds', pay(S, 'town', h.id, each, 'refund')); say(S, 'council', `With nothing planned for the money, the town hall gave $${Math.round(each / 100)} back to every household.`); } }
  if (S.t % 12 === 0) { const r = o => Object.fromEntries(Object.entries(o).map(([a, b]) => [a, Math.round(b)])); c.budget = { year: S.t / 12, in: r(x.year.in), out: r(x.year.out), cash: bal(S, 'town'), debt: townDebt(S) }; x.year = { in: {}, out: {} }; }
  c.jobs = staffNeed(S).total;
}
// Building work. 55% of each month's money is local work by the builders, as far as they have hours; the rest is materials and crews from away.
function works(S, cost) {
  const c = S.council, b = S.firms.build; for (const p of c.projects) {
    const q = PROJECTS[p.kind], step = Math.min(p.left, Math.ceil(p.cost / p.months)), help = step * (q.grant || 0), keep = c.x.costMonth * .5; if (bal(S, 'town') - keep < step - help && bal(S, 'town') < (step - help) * 1.02) { p.slow++; if (p.slow === 1) say(S, 'council', `Work on ${q.name.toLowerCase()} has stopped. There is no money for it this month.`); continue; }
    if (help) pay(S, 'w:county', 'town', help, 'grant:building'); const rate = WAGE / HOURS * 1.7 * (S.world.level || 1), hrs = b && b.alive ? Math.max(0, +b.mem.out || 0) : 0, mine = Math.min(step * .55, hrs * rate); let paid = 0;
    if (mine > 0) { paid += earn(S, b, 'town', mine, 'sales', 'works'); b.mem.out = Math.max(0, hrs - mine / rate); } paid += pay(S, 'town', 'w:away', step - paid, 'works:away'); cost('building', paid - help); p.left -= paid;
    if (p.left <= 0) finish(S, p); }
  c.projects = c.projects.filter(p => p.left > 0);
}
function finish(S, p) { const q = PROJECTS[p.kind]; S.council.built[p.kind] = has(S, p.kind) + 1; if (q.lots) S.map.districts.push({ id: S.map.districts.length, name: p.name, x: p.x, y: p.y, zone: 'homes', lots: q.lots }); else if (q.zone) S.map.districts.push({ id: S.map.districts.length, name: p.name, x: p.x, y: p.y, zone: q.zone, lots: 0 }); else (S.map.places ||= []).push({ id: p.id, kind: p.kind, name: p.name, x: p.x, y: p.y, t: S.t }); say(S, 'built', q.lots ? `${p.name} is open. It has lamps, kerbs and no houses yet.` : `${q.name} is finished. There was a ribbon, and then there was cake.`, { place: p.kind }); }

// ---- the vote ---------------------------------------------------------------------------------------------------------
// Each councillor adds up what they like and dislike. Over zero is a yes, and the biggest single thing is the reason they give.
// Lobbying can move somebody who is undecided, never somebody who is sure, and works less well each time you ask.
export function vote(S, d) {
  const c = S.council, o = clean(S, d), st = S.stats[S.stats.length - 1] || {}, u = st.unemployment ?? .05, load = townDebt(S) / Math.max(1, c.x.revYear), cash = bal(S, 'town') / Math.max(1, c.x.costMonth), rent = st.rentShare ?? .28, full = clamp(1 - freeLots(S) / Math.max(20, S.homes.length * .12), 0, 1);
  const seats = { plumb: [], quill: [], osei: [] }, add = (w, v, why) => { if (v) seats[w].push([v, why]); };
  for (const k in o.tax || {}) { const dx = (o.tax[k] - c.tax[k]) / K.step[k]; add('plumb', -dx * (k === 'profit' || k === 'property' ? 1.3 : .7), dx > 0 ? `a higher ${k} tax is a brick out of every wall` : `a lower ${k} tax leaves people money to build with`); add('quill', dx * (cash < 3 || load > 1 ? 1.2 : -.35), dx > 0 ? (cash < 3 || load > 1 ? 'the town needs the money and everybody here knows it' : 'the town has enough and should stop asking') : (cash < 3 || load > 1 ? 'we cannot afford to be generous' : 'we can afford it')); add('osei', dx * (k === 'sales' ? -1.3 : k === 'profit' || k === 'property' ? .7 : -.2), k === 'sales' ? (dx > 0 ? 'a sales tax lands hardest on the people with least' : 'cheaper shopping helps the people with least') : dx > 0 ? 'it asks those who have more' : 'it helps those who already have more'); }
  for (const t in o.tariff || {}) { const dx = (o.tariff[t] - (c.tariff[t] || 0)) * 5; add('plumb', dx * .5, dx > 0 ? 'it gives our own makers a chance' : 'it lets cheap goods walk in'); add('quill', -dx * .9, dx > 0 ? 'they will answer, and we sell more than people think' : 'trade pays its way'); add('osei', -dx * .6, dx > 0 ? 'shoppers pay a tariff, whatever the sign says' : 'prices will come down'); }
  for (const s in o.services || {}) { const dx = (o.services[s] - c.services[s]) * 4; add('osei', dx * (c.quality[s] < .85 ? 1.5 : .8), dx > 0 ? `the ${SERVICES[s].name.toLowerCase()} is stretched thin` : `you would be cutting the ${SERVICES[s].name.toLowerCase()}`); add('quill', -dx * (cash < 3 ? 1.1 : .35), dx > 0 ? 'wages like that come back every month for ever' : 'it is a saving, and I have been waiting for one'); add('plumb', dx * (s === 'streets' ? .8 : .1), dx > 0 ? 'somebody has to mend the road' : 'the roads are bad enough'); }
  if (o.benefit !== undefined) { const dx = (o.benefit - c.benefit) * 6; add('osei', dx * 1.1, dx > 0 ? 'nobody should lose their home over a bad month' : 'people out of work did not choose it'); add('quill', -dx * (u > .08 ? 1 : .6), dx > 0 ? 'we have costed this and I did not enjoy it' : 'it brings the bill down'); add('plumb', -dx * .5, dx > 0 ? 'I already struggle to hire' : 'I have work going, if people want it'); }
  if (o.minWage !== undefined) { const r = o.minWage / avgWage(S), dx = (o.minWage - c.minWage) / 20000; add('osei', dx * (r > .75 ? .3 : .9), dx > 0 ? 'a full week should pay the rent' : 'wages are low enough'); add('plumb', -dx * (r > .6 ? 1.1 : .5), dx > 0 ? 'small firms will stop hiring' : 'it makes it easier to take somebody on'); add('quill', -dx * (r > .65 ? .7 : .1), dx > 0 ? 'it is close to what ordinary jobs pay, and that costs jobs' : 'fair enough'); }
  let spendy = 0; for (const p of o.projects || []) { const q = PROJECTS[p.kind], net = q.cost * (1 - (q.grant || 0)), heavy = net / Math.max(1, c.x.revYear); spendy += net; add('plumb', 1.6, 'it means work, and a thing you can point at'); add('quill', .9 - heavy * 2.2 - Math.max(0, load - .8) * 1.2 + (q.grant ? .5 : 0) + (p.kind === 'street' ? full * 1.5 : 0), p.kind === 'street' && full > .6 ? 'we are out of room, and empty plots pay us back' : heavy > .35 ? 'it costs more than a third of a year of income' : q.grant ? 'somebody else is paying for a good part of it' : load > 1 ? 'we already owe a year of income' : 'the numbers stand up'); add('osei', p.kind === 'street' ? (rent > .3 ? 1.3 : .2) : p.kind === 'works' ? (u > .06 ? 1.4 : -.2) : /school|clinic|hospital/.test(p.kind) ? 1.8 : /park|library|theatre|bus/.test(p.kind) ? .9 : -.3, p.kind === 'street' ? (rent > .3 ? 'rents will only come down if there are more homes' : 'somebody will need a home there sooner or later') : p.kind === 'works' ? (u > .06 ? 'people here need the work' : 'nobody is short of work, and somebody has to live beside it') : /school|clinic|hospital/.test(p.kind) ? 'I have been asking for this for years' : /park|library|theatre|bus/.test(p.kind) ? 'it is for everybody' : 'there are people who need the money more'); }
  if (o.bonds) { const after = (townDebt(S) + o.bonds) / Math.max(1, c.x.revYear); add('quill', after > 1.2 ? -2 : after > .7 ? -.7 : spendy ? .2 : -.8, after > 1.2 ? 'that is more than a year of income, borrowed' : spendy ? 'borrowing to build something is at least honest' : 'borrowing for nothing in particular is how towns end'); add('plumb', .6, 'you cannot build with an empty purse'); add('osei', after > 1.2 ? -.6 : .1, after > 1.2 ? 'I know what gets cut when the interest is due' : 'if it goes where it is needed'); }
  for (const l of o.laws || []) { const t = tname(l.target), s = l.kind; add('plumb', { tax: -.9, subsidy: .5, ban: -1.4, cap: -1.1, licence: -.8, hours: -1, adverts: -.3, quality: .1 }[s], s === 'subsidy' ? 'it puts money through the tills' : s === 'quality' ? 'I do not mind things being made properly' : 'people trying to run a business have enough forms'); add('quill', { tax: .5, subsidy: -1.2, ban: -.6, cap: -.9, licence: .6, hours: -.2, adverts: -.1, quality: -.2 }[s], s === 'subsidy' ? `we would be buying people their ${t}` : s === 'cap' ? 'hold a price down and the shelf goes empty' : s === 'tax' || s === 'licence' ? 'it pays for itself' : 'somebody has to be paid to check'); add('osei', { tax: l.target === 'treats' ? .8 : l.target === 'food' ? -1.8 : -.1, subsidy: l.target === 'food' || l.target === 'care' ? 1.3 : -.2, ban: -.3, cap: l.target === 'food' || l.target === 'care' ? 1.1 : .1, licence: -.1, hours: .7, adverts: .7, quality: .6 }[s], s === 'hours' ? 'shop workers have families' : s === 'adverts' ? 'I would like one day without being shouted at by a poster' : s === 'quality' ? 'people should get what they pay for' : l.target === 'food' ? (s === 'tax' ? 'nobody should be taxed for eating' : 'it keeps food within reach') : `it is only ${t}`); }
  if (o.repeal) for (const w in seats) add(w, w === 'plumb' ? .8 : .2, 'one law fewer to remember');
  if (o.deal) { add('quill', .8, 'an agreement in writing is worth having'); add('plumb', .3, 'more orders'); add('osei', .2, 'neighbours should talk'); }
  return c.seats.map(s => { const a = seats[s.id], ask = (o.lobby?.[s.id] || 0) * .8 * (1 - clamp(s.owed, 0, 1) * .7); let v = ask + (c.approval - 50) * .006; for (const [x] of a) v += x; const yes = v > 0, main = a.filter(([x]) => yes ? x > 0 : x < 0).sort((p, q) => Math.abs(q[0]) - Math.abs(p[0]))[0]; return { seat: s.id, name: s.name, yes, sure: +Math.min(1, Math.abs(v) / 2).toFixed(2), why: main ? main[1] : yes ? (ask > 0 ? 'you asked nicely' : 'nobody has given me a reason not to') : 'I am not convinced' }; });
}
// Remember who was asked for a favour. Call once when a vote is really held.
export function lobbied(S, d) { const o = clean(S, d); for (const s of S.council.seats) if (o.lobby?.[s.id] > 0) s.owed = +clamp(s.owed + .5 * o.lobby[s.id], 0, 1).toFixed(3); }

// ---- the forecast -----------------------------------------------------------------------------------------------------
// Runs two copies of the town for a few months, one with the proposal and one without, a few times with different luck, and gives the range
// of differences. Honest about being rough: fewer runs when the town is large.
export function forecast(S, d, { months, tries } = {}) {
  if (S.sim) return null; const big = S.hh.length; months ||= big > 600 ? 4 : 6; tries ||= big > 600 ? 1 : big > 250 ? 2 : 3; const src = JSON.stringify(S), keys = { hh: 'hh', unemployment: 'unemployment', mood: 'mood', townCash: 'townCash', townDebt: 'townDebt', cpi: 'cpi', gdp: 'gdp', wage: 'wage', rent: 'rent' }, lo = {}, hi = {};
  for (let i = 0; i < tries; i++) { const run = dec => { const Z = JSON.parse(src); Z.sim = 1; Z.seed = (Z.seed + 7919 * (i + 1)) | 0; Z.rs = {}; for (let m = 0; m < months; m++) runMonth(Z, m ? {} : { council: dec }); return Z.stats[Z.stats.length - 1]; }, a = run({}), b = run(d); for (const k in keys) { const v = b[k] - a[k]; if (!Number.isFinite(v)) continue; lo[k] = Math.min(lo[k] ?? v, v); hi[k] = Math.max(hi[k] ?? v, v); } }
  const out = { months, tries }; for (const k in lo) out[k] = [lo[k], hi[k]]; return out;
}
