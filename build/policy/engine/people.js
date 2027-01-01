// People: jobs, pay, skills, school, family life, mood, moving in and moving out.
// Jobs follow a search-and-matching model (Mortensen-Pissarides in spirit): vacancies and seekers meet imperfectly, people already in
// work keep half an eye out, and the lowest pay someone accepts falls the longer they are out of work. Pay rises easily and is rarely cut.
// Moving follows Harris-Todaro: people come for the chance of a job and what is left after rent, if there is an empty home to live in.
import { pay, bal, fromBank, repay, writeOff, clearLoans } from './money.js';
import { spend } from './books.js';
import { rnd, norm, chance, pick, shuffle, gumbel, round } from './rng.js';
import { touch, staffOf, canWork, newHousehold, newPerson, say, clamp } from './state.js';
import { WAGE } from './data.js';
import * as bank from './bank.js'; import * as council from './council.js'; import * as exchange from './exchange.js'; import * as world from './world.js'; import * as homes from './homes.js'; import { homeOf, settle } from './homes.js';

export const K = {
  quit: .008, misfit: .003, // a month: leaves for reasons of their own; let go because it did not work out. With moves and cuts about 2 to 4.5% of jobs end (docs/REAL.md row 13).
  look: .035,            // chance somebody in work looks around this month
  apply: .82,            // chance a person out of work applies in a round of hiring
  rounds: 3, review: 12, rise: .62, // rounds of hiring a month; months between pay reviews; chance a review ends in a rise (a third or so get nothing in a year)
  resDrop: .035, resFloor: .62,  // the lowest acceptable pay falls 3.5% a month out of work, down to 62% of the last job
  awayShare: .06, awayMin: 3, awayPay: .95, awayMore: 14, awayMost: 1.8,   // jobs out of town: share of workers; how far people widen the search when work is short here (each point of unemployment over 5.5% adds 14%)
  soft: .9, softMost: .1,   // the wage curve: each point of unemployment over 5.5% takes .9% off what computer-run employers end up paying new people, at most 10%
  severance: .5,         // months of pay when let go
  pension: 142000, fee: 45000, board: 62000,   // cents a month: state pension from outside; what a family sends a student elsewhere; what a lodging student pays
  benefitMonths: 9, benefitLate: .55,
  birth: .0085, moveOut: .036, pairUp: .012,
  inBase: .0042, inJob: .8, inMax: .13, outBase: .0022, outIdle: .012, youth: .15,   // extra leaving when someone is out of work; young people with no job going elsewhere, a month
  moodSpeed: .16,
};
const r2 = c => Math.round(c / 100) * 100, d4 = x => Math.round(x * 1e4) / 1e4;
const H = (id, k = 0) => { let x = (+id.slice(1) | 0) + k * 7919; x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return ((x ^ x >>> 15) >>> 0) / 4294967296; };   // a fixed number 0..1 for each person
const num = (x, a, b) => typeof x === 'number' && Number.isFinite(x) ? clamp(x, a, b) : null;
export const loyalty = p => .3 + .7 * H(p.id, 1);
const shock = (S, k) => { const x = world.shock ? world.shock(S, k, {}) : 1; return Number.isFinite(x) ? x : 1; };
export const nameOf = (S, id) => id === 'town' ? 'the town hall' : id === 'bank' ? 'the bank' : id === 'away' ? 'a job out of town' : S.firms[id]?.name || 'an old job';
const brandOf = (S, id) => id === 'town' ? .55 : id === 'bank' ? .5 : id === 'away' ? .35 : S.firms[id]?.brand ?? .3;
export const adultsOf = h => h.people.filter(canWork);
const fx = (S, k) => { const x = council.effect ? council.effect(S, k) : NaN; return Number.isFinite(x) ? x : k.endsWith('*') ? 1 : 0; };     // what the town has built
const minPay = S => Math.max(0, S.council.minWage || 0);
export const payFor = (S, offer, p) => r2(Math.max(minPay(S), offer * p.skill));
// What an employer really ends up paying: the players pay what they offer, the others haggle when there are plenty of people to choose from.
const deal = (S, e, p) => { const f = e.firm, w = payFor(S, e.offer, p); return f && f.kind === 'player' ? w : Math.max(r2(minPay(S)), r2(w * (1 - clamp((S.people.uAvg - .055) * K.soft, -.03, K.softMost)))); };
export const reserve = (S, p) => { const last = p.last || WAGE * .8 * p.skill; return Math.max(minPay(S) * .9, last * Math.max(K.resFloor, .98 - K.resDrop * p.idle)); };

export function init(S) {
  S.people = { market: WAGE, vac: 0, hires: 0, quits: 0, laid: 0, moves: 0, came: 0, went: 0, turned: 0, born: 0, died: 0, talk: [], labour: 0, work: 0, u: .05, uAvg: .05, unfilled: 0, want: {} };
  for (const h of S.hh) for (const p of h.people) { p.last = p.wage || 0; if (p.age >= 5) p.learn = .8; }
  count(S);
}
// Head counts other modules and the screen can read: S.people.{labour, work, u, vac}
function count(S) { let l = 0, w = 0; for (const h of S.hh) for (const p of h.people) if (canWork(p)) { l++; if (p.job) w++; } const P = S.people; P.labour = l; P.work = w; P.u = l ? (l - w) / l : 0; P.uAvg = P.uAvg * .8 + P.u * .2; }

// Would this person take this job at this pay? Explained in one sentence, so the screen can show it. Everything is in "points";
// ten points is about 10% of pay.
export function weigh(S, p, h, to, wage, luck = 0) {
  const n = p.name, here = nameOf(S, to), pc = x => Math.round(Math.abs(x) * 100) + '%';
  if (!p.job) { const r = reserve(S, p) * (to === 'away' ? 1.06 : 1), yes = wage >= r; return { yes, score: (wage / r - 1) * 100, why: !yes ? `${n} is holding out for about $${(Math.ceil(r / 10000) * 100).toLocaleString('en-US')} a month.` : p.idle > 3 ? `${n} has been looking for ${p.idle} months and said yes straight away.` : `${n} was free, and the pay is fair.` }; }
  const gain = wage / Math.max(1, p.wage) - 1, years = Math.max(0, S.t - p.since) / 12, f = S.firms[to];
  const parts = {
    pay: 100 * Math.log(Math.max(.2, wage / Math.max(1, p.wage))),
    loyal: -Math.min(16, 4.5 * Math.sqrt(years) * loyalty(p)) - 4,
    brand: (brandOf(S, to) - brandOf(S, p.job)) * 18,
    mood: h.mood < 45 ? (45 - h.mood) * .35 : h.mood > 72 ? -(h.mood - 72) * .25 : 0,
    risk: f && (f.kind === 'player' || f.kind === 'rival') ? -Math.max(0, 6 - f.hist.length * .5) - f.hist.slice(-3).filter(m => m.profit < 0).length * 1.2 : 0,
    travel: (p.job === 'away' ? 7 : 0) - (to === 'away' ? 7 : 0),
    unpaid: p.unpaid ? 30 : 0,
  };
  let score = luck; for (const k in parts) score += parts[k]; const yes = score > 0;
  const best = Object.keys(parts).sort((a, b) => yes ? parts[b] - parts[a] : parts[a] - parts[b])[0];
  const yr = years < 1 ? 'less than a year' : years < 2 ? 'a year' : Math.floor(years) + ' years', was = nameOf(S, p.job);
  const why = yes ? { pay: `${pc(gain)} more pay was worth leaving ${was} for.`, brand: `${n} would rather work at ${here} than at ${was}.`, mood: `${n} has been unhappy and wanted a change.`, travel: `${n} is tired of working out of town.`, unpaid: `${was} had stopped paying ${n}.` }[best] || `${n} fancied a change.`
    : gain <= 0 ? `${n} already earns as much at ${was}.` : { loyal: `${yr} at ${was} counts for more than ${pc(gain)} extra pay.`, brand: `${n} thinks ${was} has the better name.`, mood: `${n} is happy where things are.`, risk: `${n} worries ${here} is too new to rely on.`, travel: `${n} does not want to travel for work.` }[best] || `${n} would rather stay at ${was}.`;
  return { yes, score, why: why[0].toUpperCase() + why.slice(1), parts };
}
export const findPerson = (S, id) => { for (const h of S.hh) for (const p of h.people) if (p.id === id) return { p, h }; return null; };

const drop = (S, p, kind) => { p.last = p.wage || p.last; p.job = null; p.wage = 0; p.idle = 0; p.unpaid = 0; p.since = S.t; if (kind) S.people[kind]++; };
const take = (S, p, id, wage) => { p.job = id; p.wage = wage; p.last = wage; p.idle = 0; p.unpaid = 0; p.since = S.t; };
const cheer = (h, x) => { h.mood = clamp(h.mood + x, 0, 100); };

export function jobs(S, D = {}) {
  const P = S.people; P.hires = P.quits = P.laid = P.moves = 0; P.talk = []; P.want = {};
  // Who employs how many, at what offer
  const E = {}, add = (id, want, offer, firm) => { E[id] = { id, want: clamp(Math.floor(want) || 0, 0, 5000), offer: clamp(offer || WAGE, 1000, WAGE * 6), staff: [], firm }; };
  for (const id in S.firms) { const f = S.firms[id]; if (f.alive) add(id, f.jobs, f.wage, f); }
  add('town', S.council.jobs, S.council.wage); add('bank', S.bank.jobs, S.bank.wage);
  let labour = 0; const idle = [], wageNow = P.market || WAGE;
  for (const h of S.hh) for (const p of h.people) { if (p.job && (p.job !== 'away' && !E[p.job] || !canWork(p))) drop(S, p, 'laid'); if (canWork(p)) labour++; }
  add('away', K.awayMin + labour * K.awayShare * (1 + .5 * (S.world.cycle || 0)) * fx(S, 'commute*') * (1 + clamp((P.uAvg - .055) * K.awayMore, -.3, K.awayMost)), wageNow * .5 + WAGE * K.awayPay * .5);
  for (const h of S.hh) for (const p of h.people) if (p.job) E[p.job].staff.push({ p, h });

  // The players' personnel decisions come first
  for (const k of ['A', 'B']) {
    const d = D[k], f = S.firms[k]; if (!d || typeof d !== 'object' || !f?.alive) continue; const me = E[k];
    if (d.raise && typeof d.raise === 'object') for (const s of me.staff) { const w = num(d.raise[s.p.id], s.p.wage, WAGE * 6); if (w > s.p.wage) { const up = w / s.p.wage - 1; s.p.wage = s.p.last = r2(w); cheer(s.h, Math.min(8, up * 40)); } }
    if (Array.isArray(d.fire)) for (const id of d.fire.slice(0, 200)) { const i = me.staff.findIndex(s => s.p.id === id); if (i < 0) continue; const [s] = me.staff.splice(i, 1); spend(S, f, s.h.id, s.p.wage * K.severance, 'wages', 'wage:severance'); cheer(s.h, -9); drop(S, s.p, 'laid'); s.p.firedBy = k; P.talk.push({ firm: k, person: s.p.id, name: s.p.name + ' ' + s.h.name, kind: 'fired', yes: false, why: `${s.p.name} was let go.` }); }
    for (const o of (Array.isArray(d.poach) ? d.poach : d.poach ? [d.poach] : []).slice(0, 5)) {
      const w = num(o?.wage, minPay(S), WAGE * 6), who = w && typeof o.person === 'string' && findPerson(S, o.person); if (!who || who.p.job === k || !canWork(who.p)) continue;
      const { p, h } = who, a = p.firedBy === k ? { yes: false, why: `${p.name} has not forgotten being let go.` } : weigh(S, p, h, k, r2(w)); P.talk.push({ firm: k, person: p.id, name: p.name + ' ' + h.name, kind: 'offer', wage: r2(w), from: p.job, yes: a.yes, why: a.why });
      if (!a.yes) continue; const old = p.job && E[p.job]; if (old) { old.staff = old.staff.filter(s => s.p !== p); P.moves++; } else P.hires++;
      take(S, p, k, r2(w)); me.staff.push({ p, h }); me.want = Math.max(me.want, me.staff.length); f.jobs = Math.max(f.jobs, me.staff.length);
    }
  }
  const order = Object.values(E);
  // Letting people go: newest first, then least skilled. Firms pay half a month's wages.
  for (const e of order) { const n = e.staff.length - e.want; if (n > 0) { e.staff.sort((a, b) => b.p.since - a.p.since || a.p.skill - b.p.skill || (a.p.id < b.p.id ? -1 : 1)); for (const s of e.staff.splice(0, n)) { if (e.firm) spend(S, e.firm, s.h.id, s.p.wage * K.severance, 'wages', 'wage:severance'); cheer(s.h, -5); drop(S, s.p, 'laid'); } } }
  // Leaving, and yearly pay reviews. Anyone paid well below what new people are offered catches up at once. Cuts are rare and resented.
  for (const e of order) {
    const low = e.offer / wageNow; e.staff = e.staff.filter(s => { if (chance(S, K.quit * (low < .85 ? 2 : 1) * (s.h.mood < 35 ? 1.6 : 1), 'people')) { drop(S, s.p, 'quits'); return false; } if (!s.h.star && chance(S, K.misfit, 'people')) { drop(S, s.p, 'laid'); return false; } return true; });
    const bad = e.firm && e.firm.hist.length > 2 && e.firm.hist.slice(-3).every(m => m.profit < 0);
    for (const { p, h } of e.staff) {
      const fair = deal(S, e, p), turn = (Math.floor(H(p.id, 2) * K.review) + S.t) % K.review === 0;
      if (fair > p.wage * 1.07 || p.wage < minPay(S)) { p.wage = Math.max(r2(fair * .98), r2(minPay(S))); cheer(h, 1.5); }
      else if (turn && fair > p.wage && chance(S, K.rise, 'people')) { p.wage = fair; cheer(h, 1); }
      else if (turn && bad && fair < p.wage * .92 && chance(S, .3, 'people')) { p.wage = r2(Math.max(minPay(S), p.wage * .95)); cheer(h, -6); }
    }
  }
  for (const h of S.hh) for (const p of h.people) if (canWork(p) && !p.job) idle.push({ p, h });
  const opened = {}; let vac = 0; for (const e of order) { const v = Math.max(0, e.want - e.staff.length); opened[e.id] = v; if (e.id !== 'away') vac += v; }
  P.vac = vac;
  // Hiring. In each round a seeker looks at a few openings, applies to the best, and each employer takes the strongest applicants.
  const hunters = []; for (const e of order) for (const s of e.staff) { const low = clamp(1 - s.p.wage / Math.max(1, wageNow * s.p.skill), 0, .5); if (chance(S, K.look * (1 + 5 * low) * (s.h.mood < 40 ? 1.8 : 1) + (s.p.unpaid ? .6 : 0) + (e.id === 'away' ? .06 : 0), 'people')) hunters.push(s); }
  let took = 0, paid = 0;
  for (let go = 0; go < K.rounds; go++) {
    const openings = order.filter(e => e.want > e.staff.length); if (!openings.length) break;
    const upTo = []; let all = 0; for (const e of openings) upTo.push(all += Math.sqrt(e.want - e.staff.length) * (e.id === 'away' ? .6 : 1));     // bigger openings are seen by more people
    const spot = () => { const x = rnd(S, 'people') * all; let a = 0, b = upTo.length - 1; while (a < b) { const m = a + b >> 1; if (x < upTo[m]) b = m; else a = m + 1; } return openings[a]; };
    const seekers = shuffle(S, go ? idle.filter(s => !s.p.job) : idle.concat(hunters), 'people'), apps = {};
    for (const s of seekers) {
      if (!s.p.job && !chance(S, K.apply, 'people')) continue;
      let best = null, bu = -1e9;
      for (let i = 0; i < 3; i++) { const e = spot(); if (e.id === s.p.job || e.id === s.p.firedBy) continue; const u = Math.log(deal(S, e, s.p)) * 10 + brandOf(S, e.id) * 1.6 - (e.id === 'away' ? .8 : 0) + gumbel(S, 'people') * .35; if (u > bu) { bu = u; best = e; } }
      if (!best) continue; const w = deal(S, best, s.p), a = weigh(S, s.p, s.h, best.id, w, s.p.job ? norm(S, 0, 4, 'people') : 0); if (!a.yes) continue;
      (apps[best.id] ||= []).push({ s, w, r: s.p.skill + norm(S, 0, .25, 'people') });
    }
    for (const e of openings) {
      const list = apps[e.id]; if (!list) continue; list.sort((a, b) => b.r - a.r);
      for (const { s, w } of list) {
        if (e.staff.length >= e.want) break; const was = s.p.job; if (was) { const o = E[was]; o.staff = o.staff.filter(x => x.p !== s.p); P.moves++; } else P.hires++;
        take(S, s.p, e.id, w); e.staff.push({ p: s.p, h: s.h }); took++; paid += w / s.p.skill;
      }
    }
  }
  // What employers and the newspaper want to know: openings at the start of the month, and how many nobody took.
  let un = 0; for (const e of order) { const left = Math.max(0, e.want - e.staff.length); P.want[e.id] = { open: opened[e.id], unfilled: left }; if (e.id !== 'away') un += left; if (e.firm) e.firm.mem.unfilled = left; }
  P.unfilled = un; if (took) { const a = Math.min(.4, took * .03); P.market = Math.round(P.market * (1 - a) + paid / took * a); }
  for (const s of idle) if (!s.p.job) s.p.idle++;
  touch(S); count(S);
}

// Wages, benefits and pensions. Income tax is taken before the money reaches the household.
export function payday(S) {
  const c = S.council, rate = clamp(+c.tax.income || 0, 0, .9), free = Math.max(0, c.tax.free || 0), got = {};
  const give = (h, net) => { got[h.id] = (got[h.id] || 0) + net; };
  const one = ({ p, h }, paid, due) => { if (paid > 0) give(h, paid - pay(S, h.id, 'town', Math.max(0, paid - free) * rate, 'tax:income') - pay(S, h.id, 'w:away', Math.max(0, paid - free) * (S.council.national ?? 0), 'national-tax')); if (paid < due * .98) { p.unpaid = (p.unpaid || 0) + 1; cheer(h, -8); } else if (p.unpaid) p.unpaid = 0; };
  const bill = st => { let d = 0; for (const s of st) d += s.p.wage; return d; }, part = (have, due) => due > have ? Math.max(0, have) / due : 1;
  for (const id in S.firms) { const f = S.firms[id]; if (!f.alive) continue; const st = staffOf(S, id), due = bill(st); f.mem.paybill = due; if (!due) continue; if (due > bal(S, id)) bank.overdraft?.(S, f, due - bal(S, id));
    const k = part(bal(S, id), due); for (const s of st) one(s, spend(S, f, s.h.id, k < 1 ? Math.floor(s.p.wage * k) : s.p.wage, 'wages', 'wage'), s.p.wage); }
  { const st = staffOf(S, 'town'), due = bill(st); if (due > bal(S, 'town')) council.cover?.(S, due - bal(S, 'town')); const k = part(bal(S, 'town'), due); for (const s of st) one(s, pay(S, 'town', s.h.id, k < 1 ? Math.floor(s.p.wage * k) : s.p.wage, 'wage:public'), s.p.wage); }
  for (const s of staffOf(S, 'bank')) one(s, fromBank(S, s.h.id, s.p.wage, 'wage:bank'), s.p.wage);
  for (const s of staffOf(S, 'away')) one(s, pay(S, 'w:away', s.h.id, s.p.wage, 'wage:away'), s.p.wage);
  // Students from the other towns lodge with families who have a spare room, and pay for bed and board.
  let beds = fx(S, 'students'); if (beds > 0) for (const h of S.hh) { const k = h.home && homeOf(S, h.home); if (!k || k.rooms * 2 - h.people.length < 2) continue; give(h, pay(S, 'w:away', h.id, K.board, 'lodger')); if (--beds <= 0) break; }
  let quit = false;
  for (const h of S.hh) {
    for (const p of h.people) {
      if (p.unpaid > 1 || p.unpaid && p.job !== 'town' && chance(S, .5, 'people')) { say(S, 'jobs', `${p.name} ${h.name} walked out of ${nameOf(S, p.job)} over unpaid wages.`, { firm: p.job, hh: h.id }); drop(S, p, 'quits'); quit = true; }
      if (p.stage === 'retired') give(h, pay(S, 'w:away', h.id, K.pension, 'pension'));
      else if (canWork(p) && !p.job && (p.last || p.idle)) give(h, pay(S, 'town', h.id, clamp(+c.benefit || 0, 0, 2) * Math.min(p.last || WAGE * .5, WAGE * 1.1) * (p.idle <= K.benefitMonths ? 1 : K.benefitLate), 'benefit'));
      else if (p.stage === 'student' && p.at === 'away') pay(S, h.id, 'w:away', K.fee * .5 + Math.min(K.fee * 1.5, bal(S, h.id) * .01), 'study');
    }
    h.inc = got[h.id] || 0; h.incAvg = h.incAvg ? Math.round(h.incAvg * .86 + h.inc * .14) : h.inc;
  }
  if (quit) touch(S);
}

// Anybody leaving for good: shares, home and loans are settled first, and what is left goes with them (or to family in town).
export function depart(S, h, why, heir = null) {
  exchange.handover?.(S, h.id, heir?.id); council.handover?.(S, h.id, heir?.id); homes.vacate(S, h);
  for (const L of S.bank.loans) if (L.who === h.id && L.bal > 0) { repay(S, L, L.bal); if (L.bal > 0) writeOff(S, L, L.bal); }
  clearLoans(S);
  const left = bal(S, h.id); if (left) pay(S, h.id, heir ? heir.id : 'w:away', left, heir ? 'inherit' : 'moved-out:savings');
  if (S.acc[h.id]) throw new Error('left money behind: ' + h.id); delete S.acc[h.id]; if (S.ex?.hold?.[h.id]) delete S.ex.hold[h.id];
  S.hh.splice(S.hh.indexOf(h), 1); S.people.went++; (S.people.why ||= {})[why] = (S.people.why[why] || 0) + 1; touch(S);
}

// How good the town looks from outside, each part about -1 to 1. Drives arrivals, and worth showing on screen.
export function pull(S) {
  const P = S.people, sv = S.council.services, serv = ((+sv.school || 0) + (+sv.clinic || 0) + (+sv.safety || 0) + (+sv.streets || 0) * .5 + (+sv.parks || 0) * .5) / 4;
  let m = 0; for (const h of S.hh) m += h.mood; m /= S.hh.length || 1; const left = (P.market * 1.3 * (1 - (S.council.tax.income || 0)) - homes.marketRent(S)) / (WAGE * 1.3 * .86 - 64000);
  return { jobs: clamp((.05 - P.uAvg) * (P.uAvg < .05 ? 18 : 12), -1.3, .8), pay: clamp((left - 1) * 1.6, -.7, .8), mood: clamp((m - 66) / 40, -.7, .5), services: clamp((serv - 1) * .6, -.5, .3) };
}
const TOP = [1.05, 1.25, 1.5, 1.85];     // how good people get at their work in the end, by schooling
const LIKES = { jobs: 'the chance of a job', pay: 'the pay', mood: 'the friendly faces', services: 'the school and the clinic' };

export function live(S) {
  const P = S.people, sv = S.council.services, lodgers = fx(S, 'students'), uni = lodgers > 0, moodShock = (shock(S, 'mood') - 1) * 40 + fx(S, 'mood'), health = Math.min(1.4, (+sv.clinic || 0) + fx(S, 'health') * 3), teach = clamp((+sv.school || 0) + fx(S, 'learn'), 0, 1.5); P.came = P.went = P.born = P.died = P.turned = 0; P.why = {};
  const gone = [], out = [], serv = .35 * (+sv.clinic || 0) + .25 * (+sv.safety || 0) + .2 * (+sv.streets || 0) + .2 * (+sv.parks || 0), small = S.hh.length < 250;
  for (const h of S.hh.slice()) {
    let kids = 0, work = 0, idle = 0, longIdle = 0;
    for (let i = h.people.length - 1; i >= 0; i--) {
      const p = h.people[i]; p.age = d4(p.age + 1 / 12);
      if (p.stage === 'child') {
        if (p.age >= 5) p.learn = d4((p.learn ?? teach) * .985 + teach * .015);
        if (p.age >= 18) leaver(S, h, p, uni, small); else kids++;
      } else if (p.stage === 'student') { if (S.t >= p.until && !graduate(S, h, p, small)) { h.people.splice(i, 1); continue; } }
      else if (p.stage === 'adult' && p.age >= 67) { if (p.job) drop(S, p); p.stage = 'retired'; cheer(h, 3); }
      if (p.stage === 'adult') {        // learning by doing, slower the more you know; rust when out of work
        if (p.job) { p.skill = Math.round(Math.min(2.2, p.skill + .0016 * Math.max(0, TOP[p.edu] - p.skill)) * 1e5) / 1e5; work++; } else { if (p.idle > 2) p.skill = Math.round(Math.max(.5, p.skill * .997) * 1e5) / 1e5; idle++; if (p.idle > 4) longIdle++;
          if (p.age < 29 && p.idle > 3 && !h.star && h.people.length > 1 && h.people.some(x => x !== p && (x.stage === 'adult' || x.stage === 'retired')) && chance(S, K.youth, 'people')) { h.people.splice(i, 1); idle--; P.youthLeft = (P.youthLeft || 0) + 1; if (small) say(S, 'move', `${p.name} ${h.name} took the train out to look for work elsewhere.`, { hh: h.id, why: 'work' }); continue; } }
      }
      // Old age: a Gompertz curve, a little kinder with a good clinic. About 2% a year at 67, 7% at 80, 19% at 90.
      if (p.age > 55 && chance(S, .00042 * Math.exp(.0935 * (p.age - 50)) * (1.25 - .25 * health), 'people')) { h.people.splice(i, 1); P.died++; cheer(h, -14); if (p.stage === 'adult') { if (p.job) work--; else idle--; } say(S, 'life', `${p.name} ${h.name} has died, aged ${Math.floor(p.age)}. The town turned out to say goodbye.`, { hh: h.id }); }
    }
    if (!h.people.some(p => p.stage !== 'child')) { gone.push(h); continue; }
    // Births: two adults, the younger between 20 and 43, fewer when there are already children or the mood is low.
    const pa = h.people.filter(p => p.stage === 'adult'); if (pa.length >= 2 && Math.min(pa[0].age, pa[1].age) < 43 && Math.abs(pa[0].age - pa[1].age) < 14 && chance(S, K.birth * [1.15, 1.25, .45, .15][Math.min(3, kids)] * (h.mood > 45 ? 1 : .5), 'people')) { const c = newPerson(S, { age: 0 }); c.skill = .8; h.people.push(c); P.born++; cheer(h, 6); if (small || h.star) say(S, 'life', `${c.name} ${h.name} was born.`, { hh: h.id }); }
    // Mood: what a household would settle at, and it drifts there. h.why keeps the reasons, biggest first.
    const k = h.home && homeOf(S, h.home), cost = h.tenure === 'rent' && k ? k.rent : 0, inc = Math.max(1, h.incAvg), heads = .6 + .4 * h.people.length;
    const w = { money: clamp(28 * Math.log(Math.max(.15, (inc - cost) / (heads * 115000))), -26, 14), savings: clamp((bal(S, h.id) / inc - 1) * 3, -7, 6), work: idle > 0 ? -7 * idle - 4 * longIdle : work ? 3 : 0, home: k ? clamp((k.q - .5) * 12, -5, 6) - Math.max(0, h.people.length - k.rooms * 2) * 3 + (h.tenure === 'own' ? 4 : 0) : -25, rent: cost > inc * .36 ? -Math.min(10, (cost / inc - .36) * 50) : 0, services: clamp((serv - 1) * 16, -12, 6), school: kids ? clamp(((+sv.school || 0) - 1) * 14, -10, 5) : 0, news: moodShock };
    let t = 53 + (H(h.id, 3) - .5) * 12; for (const q in w) t += w[q]; h.mood = Math.round(clamp(h.mood + (clamp(t, 2, 98) - h.mood) * K.moodSpeed, 0, 100) * 100) / 100;
    h.why = Object.keys(w).filter(q => Math.abs(w[q]) >= 2).sort((a, b) => Math.abs(w[b]) - Math.abs(w[a])).slice(0, 3).map(q => [q, Math.round(w[q])]);
    // Should we stay? Mostly yes. Long spells without work, misery and not making ends meet push people out.
    if (!h.star && chance(S, K.outBase + (work || !pa.length ? idle > 0 ? K.outIdle * (1 + longIdle) : 0 : longIdle ? .11 : .012) + (h.mood < 32 ? .035 : 0) + (h.low > 2 ? .05 : 0) + (!h.home ? .6 : 0) - (h.tenure === 'own' ? .001 : 0), 'people')) { out.push([h, !h.home ? 'home' : !work && pa.length ? 'work' : h.low > 2 ? 'cost' : h.mood < 32 ? 'unhappy' : 'other']); continue; }
    grow(S, h, pa);
  }
  touch(S);
  for (const h of gone) lastOne(S, h);
  for (const [h, why] of out) { if (S.hh.length <= 12) break; if (small) say(S, 'move', `The ${h.name} household left town${{ home: ', with nowhere to live', work: ' to look for work', cost: '. It had become too dear', unhappy: ', fed up', other: '' }[why]}.`, { why }); depart(S, h, why); }
  arrive(S); pairs(S); touch(S); count(S);
}

// At 18: work, a trade (one year) or university (three). Better schooling and family savings both raise the odds of studying on.
function leaver(S, h, p, uni, small) {
  const learn = p.learn ?? .8; p.skill = +clamp(.62 + .24 * learn + norm(S, 0, .09, 'people'), .5, 1.3).toFixed(3); p.edu = learn > .45 ? 1 : 0; p.last = 0; p.idle = 0;
  const go = clamp(.12 + .3 * (learn - .6) + clamp(Math.log((h.incAvg + 1) / 300000) * .12, -.1, .15) + (uni ? .1 : 0), .02, .6), x = rnd(S, 'people');
  if (x < go) { p.stage = 'student'; p.until = S.t + 36; p.for = 3; p.at = uni ? 'here' : 'away'; if (!uni && small) say(S, 'life', `${p.name} ${h.name} left for university on the evening train.`, { hh: h.id }); }
  else if (x < go + .28) { p.stage = 'student'; p.until = S.t + 12; p.for = 2; p.at = 'here'; } else p.stage = 'adult';
}
// Returns false if the graduate settles elsewhere. Those who studied away come home if there is work and the town is a good place to be.
function graduate(S, h, p, small) {
  p.edu = Math.max(p.edu, p.for || 2); p.skill = +clamp([0, 0, 1.0, 1.18][p.edu] + .16 * ((p.learn ?? .8) - .8) + norm(S, 0, .12, 'people'), .7, 1.9).toFixed(3); p.stage = 'adult'; p.idle = 0; p.last = 0;
  const was = p.at, back = clamp((was === 'away' ? .38 : p.edu === 3 ? .78 : .95) + (.06 - S.people.uAvg) * 3 + (h.mood - 64) / 200, .08, .98); delete p.at; delete p.until; delete p.for;
  if (h.people.length === 1 || chance(S, back, 'people')) { if (was === 'away' && small) say(S, 'life', `${p.name} ${h.name} came home with a degree.`, { hh: h.id }); return true; }
  S.people.lostGrads = (S.people.lostGrads || 0) + 1; return false;
}
// Grown children with a job find a place of their own, taking a little of the family's savings. kin links the two households.
function grow(S, h, pa) {
  if (pa.length < 2) return; const old = Math.max(...h.people.map(p => p.age)), kid = pa.find(p => p.age >= 20 && p.age < old - 17 && p.job); if (!kid || h.people.filter(p => p !== kid && p.stage !== 'child').length < 1 || !chance(S, K.moveOut, 'people') || homes.vacant(S).length < 2) return;
  const n = newHousehold(S, { people: [kid], cash: 0, name: h.name }); const k = homes.findHome(S, n, Math.round(kid.wage * .86)); if (!k) { S.hh.splice(S.hh.indexOf(n), 1); delete S.acc[n.id]; touch(S); return; }
  h.people.splice(h.people.indexOf(kid), 1); n.kin = h.id; n.inc = n.incAvg = Math.round(kid.wage * .86); n.mood = h.mood; h.incAvg = Math.max(0, h.incAvg - n.incAvg); settle(S, n, k); pay(S, h.id, n.id, Math.min(bal(S, h.id) * .2, 600000), 'gift:start');
}
// Single people sometimes move in together, which frees a home.
function pairs(S) {
  const ok = h => !h.star && h.people.length === 1 && h.people[0].stage === 'adult' && h.people[0].age < 58 && h.home, one = S.hh.filter(ok), n = round(S, one.length * K.pairUp / 2, 'people'), used = new Set();
  for (let i = 0; i < n && one.length > 1; i++) { const a = pick(S, one, 'people'); if (used.has(a)) continue; const b = one.find(x => x !== a && !used.has(x) && x.kin !== a.id && a.kin !== x.id && Math.abs(x.people[0].age - a.people[0].age) < 9); if (!b) continue; used.add(a).add(b);
    const [s, g] = a.tenure === 'own' || b.tenure !== 'own' ? [a, b] : [b, a]; s.people.push(g.people.pop()); s.inc += g.inc; s.incAvg += g.incAvg; s.mood = Math.min(100, Math.max(s.mood, g.mood) + 5); depart(S, g, 'paired', s); S.people.went--; }
}
// Nobody grown-up is left. Children go to family; the home is sold and the savings pass to kin in town, or leave.
function lastOne(S, h) { const kin = S.hh.find(x => x !== h && x.people.some(p => p.stage !== 'child') && (x.kin === h.id || h.kin === x.id)) || (h.people.length ? S.hh.find(x => x !== h && x.name === h.name && x.people.some(p => p.stage !== 'child')) : null); if (kin) kin.people.push(...h.people.splice(0)); depart(S, h, 'died', kin || null); S.people.went--; }

// Two kinds of arrival: a trickle who like the look of the place, and people drawn by jobs nobody here has taken. Homes are the limit.
function arrive(S) {
  const P = S.people, a = pull(S), n = S.hh.length, speed = S.speed || 1; let tot = 0; for (const k in a) tot += a[k];
  const jobsOpen = P.unfilled + .3 * Math.max(0, P.vac - P.unfilled - (P.labour - P.work)), base = n * K.inBase * Math.exp(1.6 * tot), forJobs = jobsOpen * K.inJob * clamp(.75 + tot * .5, .15, 1.3), want = speed * (base + forJobs);
  const come = round(S, Math.min(want, Math.max(2, n * K.inMax * speed)), 'people'), room = Math.max(0, homes.vacant(S).length - Math.floor(S.homes.length * .015)); P.turned = Math.max(0, come - room); P.wanted = +want.toFixed(2); P.pull = a;
  const top = Object.keys(LIKES).sort((x, y) => a[y] - a[x])[0];
  for (let i = 0; i < Math.min(come, room); i++) {
    const job = rnd(S, 'people') * (base + forJobs) < forJobs, h = newHousehold(S, job ? { old: false } : {}); for (const p of h.people) { p.last = 0; if (p.age >= 5) p.learn = .8; }
    h.incAvg = Math.round(h.people.filter(canWork).length * WAGE * .7 + h.people.filter(p => p.stage === 'retired').length * K.pension); h.mood = 66; const k = homes.findHome(S, h); if (!k) { depart(S, h, 'home'); P.went--; break; }
    settle(S, h, k); P.came++; if (n < 250) say(S, 'move', `The ${h.name} household arrived on the night train for ${job ? 'a job' : LIKES[top]}.`, { hh: h.id });
  }
  if (n >= 250 && P.came) say(S, 'move', `${P.came} households arrived on the night train.`, { n: P.came });
}
