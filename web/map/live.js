// Everything that moves: sky, people, the train, smoke. Worked out from the shared clock, never from frames, so both browsers show the same thing.
import { ROWS, RAIL, W, MID, rowY, railY, horizon, hash } from './geo.js';
import { streetRow } from './scene.js';
const ribbon = (g, w, f, h) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 24; x += 24) g.lineTo(x, f(x)); g.lineTo(w + 24, h); g.closePath(); g.fill(); };
// sky(g, P, view size, screen y of the horizon, view centre x, seconds). Painted in screen units.
export function sky(g, P, w, hor, vx, t) {
  const k = Math.max(90, Math.min(300, hor)), cuts = [1, .62, .32, .13]; g.fillStyle = P.sky[0]; g.fillRect(0, 0, w, hor + 60); for (let i = 1; i < 4; i++) { const y = hor - k * cuts[i]; g.fillStyle = P.sky[i]; ribbon(g, w, x => y + 5 * Math.sin((x + i * 170) / 210), hor + 60); }
  if (P.n > .55) { g.fillStyle = '#fff5e1'; g.globalAlpha = (P.n - .55) * 1.7; for (let i = 0; i < 60; i++) { const s = hash(i, 3) < .2 ? 2 : 1.2; g.fillRect(hash(i, 1) * w, hash(i, 2) * (hor - k * .25), s, s); } g.globalAlpha = 1; }
  const day = P.sun > 5.9 && P.sun < 18.7, f = day ? (P.sun - 6) / 12.4 : ((P.sun + 24 - 18.6) % 24) / 11.6, x = w * (.1 + .8 * f), y = hor + 10 - Math.sin(Math.PI * Math.min(1, Math.max(0, f))) * Math.min(hor * .8, 170), R = day ? 20 : 15;
  g.fillStyle = day ? (P.sun < 7.5 || P.sun > 17 ? '#f08c5a' : '#fbdf9a') : '#fff5e1'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); if (!day) { g.fillStyle = P.sky[y < hor - k * .62 ? 0 : y < hor - k * .32 ? 1 : 2]; g.beginPath(); g.arc(x + 6, y - 4, R * .84, 0, 7); g.fill(); }
  g.fillStyle = P.c('#fff5e1'); g.globalAlpha = .55; for (let i = 0; i < 5; i++) { const cw = 70 + hash(i, 8) * 90, cx = ((hash(i, 7) * (w + 400) + t * (1.2 + hash(i, 9)) - vx * .05) % (w + 400) + w + 400) % (w + 400) - 200, cy = hor - k * (.3 + hash(i, 6) * .6); g.beginPath(); g.roundRect(cx, cy, cw, 7, 4); g.roundRect(cx + cw * .2, cy - 6, cw * .5, 7, 4); g.fill(); } g.globalAlpha = 1;
  const hill = (par, a, b, up) => q => hor - up - a * Math.sin((q + vx * par) / 190) - b * Math.sin((q + vx * par) / 71 + 1); g.fillStyle = P.c(P.land.hill2); ribbon(g, w, hill(.06, 15, 5, 30), hor + 60); g.fillStyle = P.c(P.land.hill); ribbon(g, w, hill(.12, 9, 4, 12), hor + 60);
}

// The Night Line. One train every five minutes: in from the west, half a minute at the platform, away east.
const EVERY = 300, IN = 16, STAY = 32, OUT = 18, FAR = 2500, CARS = 5;
export function trainAt(t) { const u = ((t % EVERY) + EVERY) % EVERY, stop = MID + 128; if (u < IN) return stop - FAR * (1 - u / IN) ** 2; if (u < IN + STAY) return stop; if (u < IN + STAY + OUT) return stop + FAR * ((u - IN - STAY) / OUT) ** 2; return null; }
export const trainStands = t => { const u = ((t % EVERY) + EVERY) % EVERY; return u >= IN && u < IN + STAY; };
export function train(q, t, head) {
  const { g, P } = q, on = P.n > .25;
  for (let i = CARS; i >= 0; i--) { const x = head - 24 - i * 52 + (i ? 4 : 0), a = Math.atan2(railY(x + 20) - railY(x - 20), 40); g.save(); g.translate(x, railY(x) + 1); g.rotate(a);
    if (i) { const c = i === 3 ? '#5d3059' : '#1d4a78'; q.r(c, -24, -17, 48, 14); q.r('#fbdf9a', -24, -6.2, 48, 1.2); q.r('#14203a', -25, -19, 50, 2.6); for (let k = 0; k < 5; k++) q.win(-20.5 + k * 8.6, -14.4, 6, 5.6, on ? 1 : 0, 0); q.r('#14203a', 24, -6, 4, 1.6); }
    else { q.r('#1f6572', -22, -19, 15, 16); q.r('#14203a', -24, -21, 19, 2.6); q.win(-18, -16.4, 7, 6, on ? 1 : 0, 0); q.r('#1f6572', -8, -13.4, 27, 10.4); q.r('#c93a2a', 19, -12.6, 3, 9); q.r('#14203a', 9, -20, 4.4, 7); q.r('#fbdf9a', 8, -21, 6.4, 1.8); q.r('#c93a2a', -22, -4.6, 44, 1.6); q.R(on ? P.lit : P.c('#fff5e1'), 21, -10.4, 2.4, 3); }
    for (const w of i ? [-16, -10, 10, 16] : [-15, -4, 5, 14]) q.o('#14203a', w, -1.6, i ? 2.2 : 3); g.restore(); }
  for (let j = 0; j < 6; j++) { const f = (t / 3 + j / 6) % 1, mv = trainStands(t) ? 0 : 34; puff(q, head - 13 - f * mv, railY(head) - 21 - f * 22, 2 + f * 5, 1 - f); }
}
const puff = (q, x, y, r, a) => { q.g.globalAlpha = .6 * a; q.o('#fff5e1', x, y, r); q.g.globalAlpha = 1; };
export function smoke(q, M, t, box, z) {
  const { P } = q, cold = P.snow ? .75 : P.season === 'summer' ? .12 : .4, busy = P.hour > 16.5 || P.hour < 9 ? cold : cold * .45; let n = 0;
  for (const c of M.chim) { if (c.x < box[0] || c.x > box[2] || c.y < box[1] - 10 || c.y > box[3] + 50 || (c.home && (z < .75 || hash(c.seed, 61) > busy))) continue; if (++n > 90) break; const big = c.home ? 1 : 1.9; for (let j = 0; j < 4; j++) { const f = (t / (c.home ? 7 : 9) + j / 4 + hash(c.seed, 62)) % 1; puff(q, c.x + f * f * 14 * big, c.y - f * 21 * big, (1.3 + f * 2.8) * big, 1 - f); } }
}

// People. Each of a fixed number of walkers takes one trip per slot; who, where from and where to come from the slot's number.
const SLOT = 110, CLOTH = ['#c93a2a', '#2b7d8c', '#5d3059', '#fbdf9a', '#1d4a78', '#3c7a5a', '#f2aaa2', '#fff5e1', '#b5562f'], SKIN = ['#6b4232', '#8a5a40', '#b07c58', '#d9a67e', '#efc9a4'], HAIR = ['#14203a', '#3a2a26', '#5b3a26', '#8a8f94'];
export const bustle = h => h < 5 ? .03 : h < 7 ? .25 : h < 9.5 ? 1 : h < 16 ? .7 : h < 19 ? 1 : h < 21.5 ? .6 : h < 23.5 ? .25 : .08;
export function walkers(S, M, way) {
  const folk = []; for (const h of S.hh) { const home = h.home && M.byId[h.home]; if (!home) continue; for (const p of h.people) if (p.age >= 5) folk.push({ id: p.id, hh: h.id, name: p.name + ' ' + h.name, age: p.age, job: p.job, home: h.home }); }
  const shops = Object.values(M.byId).filter(b => (b.kind === 'shop' && !b.shut) || ['p:cafe', 'p:post', 'p:library', 'market', 'park', 'A', 'B'].includes(b.kind === 'player' ? b.id : b.kind)), full = Math.min(150, Math.round(16 + folk.length * .13)), trips = new Map(), spot = b => ({ r: streetRow(b), x: b.x });
  function trip(i, n, hour) { const key = i + ':' + n; if (trips.has(key)) return trips.get(key); let out = null; const a = hash(i, n, 71), p = folk[hash(i, n, 72) * folk.length | 0];
    if (p && hash(i, 5, 73) < bustle(hour)) { const home = M.byId[p.home], work = p.job === 'town' ? M.byId.hall : p.job === 'away' ? M.byId.rail : M.byId[p.job], pupil = p.age < 18 && Object.values(M.byId).find(b => b.kind === 'school'), rush = (hour > 6 && hour < 9.5) || (hour > 16 && hour < 19), best = shops.slice().sort((u, v) => Math.abs(u.x - home.x) + Math.abs(u.y - home.y) - Math.abs(v.x - home.x) - Math.abs(v.y - home.y)).slice(0, 7);
      const goal = (pupil && hour > 7 && hour < 16 ? pupil : rush && p.age >= 18 ? work : null) || best[a * best.length | 0]; if (goal) { const back = hour > 15.5 ? a * 97 % 1 < .75 : hour < 9.5 ? false : a * 97 % 1 < .5, w = back ? way(spot(goal), spot(home)) : way(spot(home), spot(goal)); if (w && w.len > 20) out = { p, w, v: 8.5 + hash(i, n, 74) * 4, side: hash(i, n, 75) < .5 ? -2.6 : 3, seed: i * 131 + n, wait: hash(i, n, 76) * 25 }; } }
    if (trips.size > 900) trips.clear(); trips.set(key, out); return out; }
  return { folk, list(t, hour) { const out = []; for (let i = 0; i < full; i++) { const sh = t + hash(i, 1, 77) * SLOT, n = Math.floor(sh / SLOT), u = sh - n * SLOT, tr = trip(i, n, hour); if (!tr) continue; const skip = Math.max(0, tr.w.len - (SLOT - tr.wait) * tr.v), s = skip + (u - tr.wait) * tr.v; if (u < tr.wait || s >= tr.w.len) continue;
      const { at, pts } = tr.w; let k = 1; while (k < at.length - 1 && at[k] < s) k++; const f = (s - at[k - 1]) / Math.max(1, at[k] - at[k - 1]), [r0, x0] = pts[k - 1], [r1, x1] = pts[k], lane = r0 !== r1, x = lane ? x0 + tr.side : x0 + (x1 - x0) * f, y = lane ? rowY(r0, x0) + (rowY(r1, x1) - rowY(r0, x0)) * f : rowY(r0, x) + tr.side; if (!lane) { const hid = M.tall[r0 + 1]?.find(b => Math.abs(b.x - x) < b.w / 2 && b.y - b.h < y); if (hid) continue; }
      out.push({ p: tr.p, x, y, dir: lane ? 0 : Math.sign(x1 - x0), s, seed: tr.seed, a: Math.min(1, u - tr.wait, (tr.w.len - s) / 8) }); } return out.sort((a, b) => a.y - b.y); } };
}
export function person(q, o, z) {
  const { g } = q, s = o.seed, k = o.p.age < 12 ? .66 : o.p.age < 17 ? .88 : 1, x = o.x, y = o.y; g.globalAlpha = Math.max(0, o.a); const top = CLOTH[hash(s, 1) * 9 | 0], skin = SKIN[hash(s, 2) * 5 | 0], hair = o.p.age > 62 ? HAIR[3] : HAIR[hash(s, 3) * 3 | 0], sw = z > 1.3 ? Math.sin(o.s * 1.1) * 1.1 : 0;
  q.r('#14203a', x - 1.3 * k + sw, y - 3 * k, 1.1 * k, 3 * k); q.r('#14203a', x + .2 * k - sw, y - 3 * k, 1.1 * k, 3 * k); q.p(top, x - 1.3 * k, y - 7.2 * k, x + 1.3 * k, y - 7.2 * k, x + 2 * k, y - 2.6 * k, x - 2 * k, y - 2.6 * k); q.o(skin, x + o.dir * .3, y - 8.7 * k, 1.5 * k); if (z > 1) { g.fillStyle = q.P.c(hair); g.beginPath(); g.arc(x + o.dir * .1, y - 9 * k, 1.6 * k, Math.PI, 0); g.fill(); } g.globalAlpha = 1;
}
