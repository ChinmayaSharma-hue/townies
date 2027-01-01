// The ground the town stands on. Nothing here ever changes once a town is saved: a building is stored as (row, lot, width in lots),
// so changing these numbers would move every building in every saved town.
// View: front-on. Every street is a gently curving row, houses stand on its far side and face us, rows stack up the slope.
export const W = 3000, ROWS = 18, PITCH = 62, LOT = 32, RAIL = 9, GAPR = 92, Y0 = 96, MID = 1500, H = Y0 + ROWS * PITCH + GAPR + 20;
export const RB = ROWS;                                   // an extra row: the strip beside the railway (station, tea rooms, goods shed)
export const hash = (a, b = 0, c = 0) => { let x = Math.imul((a | 0) + 0x9e37, 0x2c1b3c6d) ^ Math.imul((b | 0) + 0x79b9, 0x297a2d39) ^ Math.imul((c | 0) + 0x1f35, 0x165667b1); x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return ((x ^ x >>> 15) >>> 0) / 4294967296; };
export const hashS = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };
const warp = (x, v) => 20 * Math.sin(x / 560 + v * .07 + .6) + 9 * Math.sin(x / 230 - v * .13);
export const rowY = (r, x) => Y0 + r * PITCH + (r >= RAIL ? GAPR : 0) + warp(x, r);          // middle of the street
export const railY = x => Y0 + (RAIL - 1) * PITCH + GAPR - 18 + warp(x, RAIL - .5);
export const baseY = (r, x) => r === RB ? railY(x) - 13 : rowY(r, x) - 9;                     // where a building in this row stands
export const horizon = x => 14 + warp(x, -1) * .6;
// Lanes between rows run through fixed gaps in the houses. GAPS[r] are the gaps among the buildings of row r, joining street r-1 to street r.
export const GAPS = [], LOTS = [];
for (let r = 0; r < ROWS; r++) { GAPS[r] = []; for (let c = 0; c < 10; c++) { let x = 150 + c * 300 + (hash(r, c, 5) - .5) * 130; if (r === RAIL && c === 4) x = 1310; if (r === RAIL && c === 5) x = 1708; GAPS[r].push(Math.round(x)); } }
GAPS[RB] = GAPS[RAIL];
for (let r = 0; r <= ROWS; r++) { LOTS[r] = []; for (let x = 40; x + LOT <= W - 30;) { const g = GAPS[r].find(g => Math.abs(g - (x + LOT / 2)) < LOT / 2 + 12); if (g) { x = g + 12; continue; } LOTS[r].push(x + LOT / 2); x += LOT; } }
export const chunkOf = (r, x) => { let c = 0; for (const g of GAPS[r]) if (x > g) c++; return c; };
// Some ground stays green until somebody really wants it: ponds, copses, a common.
export const common = (r, x) => hash(r, chunkOf(r, x), 9) < .075 && (Math.abs(x - MID) > 420 || Math.abs(r - 8) > 3);
// Engine points run 0 to 100.
export const toX = x => x / 100 * W;
export const toRow = y => y / 100 * ROWS - .5;
export const toY = y => { const v = toRow(y); return Y0 + v * PITCH + GAPR * Math.min(1, Math.max(0, v - RAIL + 1)); };
export const engineX = x => +Math.min(98, Math.max(2, x / W * 100)).toFixed(1);
export const engineY = r => +Math.min(98, Math.max(2, (r + .5) / ROWS * 100)).toFixed(1);
export const nearLot = (r, x) => { const a = LOTS[r]; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo && x - a[lo - 1] < a[lo] - x ? lo - 1 : lo; };
