// STAND-IN for exchange tests only: firms with believable, wobbly profits paid from outside.
import { earn, spend } from './books.js'; import { norm } from './rng.js'; import { bal } from './money.js';
export const init = S => {};
export const plan = S => {
  const g = norm(S, 0, .007, 'sim');
  for (const id in S.firms) { const f = S.firms[id]; if (!f.alive) continue; const m = f.mem.sim ||= { s: Math.max(f.eq, 4000000) * .11 / 12 / .08, a: 0, d: norm(S, .003, .004, 'sim') };
    m.s *= Math.exp(m.d + g + norm(S, 0, .02, 'sim')); m.a = .85 * m.a + norm(S, 0, .009, 'sim'); const sales = m.s * Math.exp(norm(S, 0, .05, 'sim')), cost = sales * (1 - .08 - m.a);
    earn(S, f, 'w:away', sales, 'sales'); spend(S, f, 'w:away', cost, 'cogs'); }
};
export const produce = () => {}; export const close = () => {};
