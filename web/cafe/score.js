// The chalkboard on the wall. Each finished game is counted once, however many times it is reported.
const KEY = 'cafe:score', blank = () => ({ race: { A: 0, B: 0 }, daily: { A: 0, B: 0 }, together: 0, isle: { A: 0, B: 0, CR: 0 }, ids: [] });
export const readScore = ctx => ({ ...blank(), ...(ctx.store.get(KEY) || {}) });
export const onScore = (ctx, f) => ctx.store.on(KEY, f);
export function addScore(ctx, id, kind, who) {
  return ctx.store.patch(KEY, s => { s = { ...blank(), ...(s || {}) }; if (s.ids.includes(id)) return s; s = structuredClone(s); s.ids = [...s.ids, id].slice(-120); if (kind === 'together') s.together++; else s[kind][who] = (s[kind][who] || 0) + 1; return s; });
}
