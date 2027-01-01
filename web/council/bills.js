// Putting something to the vote, shared by the town hall and the 3D town. See build/council/HANDOFF.md.
export const KEY = t => 'council:bills:' + t;
const ayes = b => b.seats.filter(s => s.yes).length + ['A', 'B'].filter(p => b.votes[p] === true).length, noes = b => b.seats.filter(s => !s.yes).length + ['A', 'B'].filter(p => b.votes[p] === false).length;
// Adds one passed proposal to what has already passed this month.
export function merge(c, d) { const o = { ...c }; for (const k of ['tax', 'tariff', 'services']) if (d[k]) o[k] = { ...(c[k] || {}), ...d[k] }; for (const k of ['projects', 'laws', 'repeal']) if (d[k]) o[k] = [...(c[k] || []), ...d[k]]; for (const k of ['benefit', 'minWage', 'deal']) if (d[k] !== undefined) o[k] = d[k]; if (d.bonds) o.bonds = (c.bonds || 0) + d.bonds; return o; }
// Safe if both pages do it at once: a bill is carried only by the page that changes it from open to passed.
export async function count(ctx, id, what) { const { store, town } = ctx; let won = null; await store.patch(KEY(town.month), a => (won = null, a || []).map(b => { if (b.id !== id || b.done) return b; if (ayes(b) >= 3) { won = b.d; return { ...b, done: 'passed' }; } return noes(b) >= 3 ? { ...b, done: 'failed' } : b; })); if (won) { await town.setCouncil(c => merge(c, won)); ctx.event('council.passed', { what: what?.(won) }); } return (store.get(KEY(town.month)) || []).find(b => b.id === id); }
// -> { bill, refused: [reasons] }. bill is null if nothing legal was left to vote on. The one who proposes votes yes.
export async function propose(ctx, d, what) { const { town, store, me } = ctx, S = town.S, C = town.E.council, { no: refused, ...bill } = C.clean(S, d); if (!Object.keys(bill).length) return { bill: null, refused };
  const b = { id: me + ctx.now().toString(36), by: me, d: bill, seats: C.vote(S, bill).map(({ seat, name, yes, why }) => ({ seat, name, yes, why })), votes: { [me]: true } };
  await store.patch(KEY(S.t), a => [...(a || []).filter(x => x.id !== b.id), b].slice(0, 12)); return { bill: await count(ctx, b.id, what), refused }; }
export async function cast(ctx, id, v, what) { await ctx.store.patch(KEY(ctx.town.month), a => (a || []).map(b => b.id === id && !b.done ? { ...b, votes: { ...b.votes, [ctx.me]: v } } : b)); return count(ctx, id, what); }
