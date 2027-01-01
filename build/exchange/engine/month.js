// One month, in order. D holds everybody's decisions (see docs/ENGINE.md). Changes S and returns the report.
import * as people from './people.js'; import * as homes from './homes.js'; import * as shop from './shop.js'; import * as firms from './firms.js'; import * as council from './council.js'; import * as bank from './bank.js'; import * as world from './world.js'; import * as trade from './trade.js'; import * as exchange from './exchange.js'; import * as stats from './stats.js';
import { auditMoney } from './money.js'; import { auditFirms, closeBooks } from './books.js';
export const STEPS = [
  ['news', (S, D) => world.news(S)],
  ['enact', (S, D) => council.enact(S, D.council || {})],
  ['prices', (S, D) => trade.prices(S)],
  ['plan', (S, D) => firms.plan(S, D)],
  ['jobs', (S, D) => people.jobs(S, D)],
  ['materials', (S, D) => firms.produce(S)],
  ['payday', (S, D) => people.payday(S)],
  ...[0, 1, 2, 3].flatMap(w => [['shop' + w, (S, D) => shop.week(S, w)], ['trade' + w, (S, D) => exchange.session(S, w, D.orders || [], D)]]),
  ['exports', (S, D) => trade.exports(S)],
  ['rent', (S, D) => homes.month(S)],
  ['bank', (S, D) => bank.month(S)],
  ['council', (S, D) => council.settle(S)],
  ['close', (S, D) => firms.close(S, D)],
  ['holders', (S, D) => exchange.close(S, D)],
  ['live', (S, D) => people.live(S)],
];
export function month(S, D = {}, { check = false, onStep } = {}) {
  S.t++; S.ver++; S.flow = {}; S.world.bop = {}; S.last = {};
  for (const [name, fn] of STEPS) { fn(S, D); if (check) { const e = auditMoney(S) || auditFirms(S); if (e) throw new Error(`month ${S.t}, after ${name}: ${e}`); } onStep?.(name, S); }
  const r = stats.record(S);
  for (const id in S.firms) closeBooks(S, S.firms[id]);
  const e = auditMoney(S) || auditFirms(S); if (e) throw new Error(`month ${S.t}: ${e}`);
  return r;
}
