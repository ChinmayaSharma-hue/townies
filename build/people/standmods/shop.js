// LOCAL STAND-IN: households spend most of what is left after housing, and a little of their savings.
import { pay, bal } from './money.js';
export const init = () => {}; export const week = (S, w) => { for (const h of S.hh) { const k = h.home; const home = h.tenure === 'rent' ? (h.paidHome || 90000) : (h.mort || 0); const c = Math.max(h.people.length * 9000, (h.incAvg - home) * .86 + Math.max(0, bal(S, h.id) - h.incAvg * 3) * .012); pay(S, h.id, 'w:away', c / 4, 'shop:all'); } };
