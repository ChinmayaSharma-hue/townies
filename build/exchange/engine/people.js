// STAND-IN for exchange tests only.
import { pay, bal } from './money.js'; import { norm } from './rng.js';
export const init = () => {}; export const jobs = () => {}; export const live = () => {};
export const payday = S => { for (const h of S.hh) { const inc = h.people.reduce((a, p) => a + (p.wage || (p.age > 66 ? 130000 : p.age > 18 ? 110000 : 0)), 0) * .86 || 120000; h.inc = pay(S, 'w:away', h.id, inc, 'wage'); h.incAvg = Math.round(.85 * (h.incAvg || inc) + .15 * inc); pay(S, h.id, 'w:away', Math.max(0, inc * .94 + .02 * (bal(S, h.id) - 5 * inc)) * Math.exp(norm(S, 0, .1, 'sim')), 'living'); } };
