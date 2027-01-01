// Runs rehearsals away from the page, so typing never stutters. A newer question stops an older one.
import * as E from '/engine/index.js'; import { once } from './rehearse.js';
let town = '', now = 0; const rest = () => new Promise(r => setTimeout(r));
onmessage = async ({ data: m }) => {
  if (m.town) town = m.town; now = m.id; const runs = [];
  try { for (let k = 0; k < m.runs; k++) { runs.push(once(E, town, m.me, JSON.parse(m.plan), k)); if (k % 2) await rest(); if (now !== m.id) return; } postMessage({ id: m.id, runs }); } catch (e) { postMessage({ id: m.id, error: String(e && e.message || e) }); }
};
postMessage({ ready: 1 });
