// Shared by the lab's scripts.
export const runMonth = (E, S, D, check = false) => E.month(S, D, { check });
export const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
export const qu = (a, q) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
export const corr = (a, b) => { const x = mean(a), y = mean(b); let n = 0, p = 0, q = 0; a.forEach((v, i) => { n += (v - x) * (b[i] - y); p += (v - x) ** 2; q += (b[i] - y) ** 2; }); return p && q ? n / Math.sqrt(p * q) : 0; };
export const gini = a => { const s = a.slice().sort((x, y) => x - y); let t = 0, c = 0; s.forEach((v, i) => { t += v; c += (i + 1) * v; }); return t > 0 ? (2 * c) / (s.length * t) - (s.length + 1) / s.length : 0; };
// What an owner has made: company book value plus everything taken out or held by the player.
// What a player has: wallet plus their part of each company at the worth the game's own scoring uses (books, not the share price, which an owner can push about).
export const wealth = (E, S, k) => { let w = E.money.bal(S, 'p' + k); const h = S.ex?.hold?.['p' + k] || {}; for (const id in h) { const g = S.firms[id]; if (g && h[id]) w += h[id] * Math.max(0, E.stats?.companyValue ? E.stats.companyValue(S, g) : E.books.worth(S, g)) / Math.max(1, g.shares || 1); } return w; };
export const score = (E, S, k) => { const r = S.stats[S.stats.length - 1]; return r?.score && Number.isFinite(r.score[k]) ? r.score[k] : wealth(E, S, k); };
export const jobless = S => { let u = 0, n = 0; for (const h of S.hh) for (const p of h.people) if (p.stage === 'adult' && p.age >= 18 && p.age < 67) { n++; if (!p.job) u++; } return n ? u / n : 0; };
