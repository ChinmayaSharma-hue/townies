// Low Water on the cafe table: the menu, the board, offers, secret plans and the lesson. All rules are in isle.js; the computer is isle-bot.js.
// Saved: 'cafe:isle:game' (the game both share, two screens or one), mine 'cafe:isle:solo' (against the computer), mine 'cafe:isle:plans' ({ gameId: { A: {dealt, keep}, B } }).
import { GOODS, K, COST, PLANS, geo, newGame, act, dealPlans, planPoints, built, score, crScore, swapCost, hutCost, hutSpots, riseSpots, has, lastRound } from './isle.js';
import { move, answer } from './isle-bot.js';
import { addScore } from './score.js';

const GAME = 'cafe:isle:game', SOLO = 'cafe:isle:solo', SECRET = 'cafe:isle:plans', OPP = 'cafe:isle:against';
const AGAINST = { soft: ['The ferryman', 'Agrees to most things.'], even: ['Judge Chappy', 'Fair, and expects the same.'], hard: ['The harbour master', 'Gives nothing away.'] };
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'), sum = a => a.reduce((x, y) => x + y, 0), other = p => p === 'A' ? 'B' : 'A';
const TIDE = ['Low tide', 'Middling tide', 'High tide'], FIELD = ['#3c7a5a', '#70879a', '#dcae4c', '#e2d8c6', '#c9724e'], EDGE = ['#2c5d44', '#54687a', '#b58a34', '#bbae96', '#9c5234'];
const some = (n, g) => `${n} ${GOODS[g]}`, listGoods = a => { const r = a.map((n, g) => n ? some(n, g) : '').filter(Boolean); return r.length < 2 ? r.join('') : r.slice(0, -1).join(', ') + ' and ' + r.at(-1); };

const MARK = [ // one small drawing for each good, 24 by 24, centred
  '<path d="M-10 3L6 -7l4 5L-6 8Z" fill="#8a5534"/><path d="M6 -7l4 5" stroke="#f0cf9c" stroke-width="3"/><path d="M-3 0l-2 -6" stroke="#8a5534" stroke-width="3"/>',
  '<path d="M-10 6L-5 -7H9L5 6Z" fill="#33485c"/><path d="M-7 2H6M-5 -3H8" stroke="#9fb4c4" stroke-width="1.6"/>',
  '<path d="M0 10V-4" stroke="#7a5a1c" stroke-width="2.4"/><path d="M0 -10q5 4 0 8q-5 -4 0 -8M0 -2q7 -1 7 -7q-7 1 -7 7q-7 -1 -7 -7q7 1 7 7M0 5q7 -1 7 -7q-7 1 -7 7q-7 -1 -7 -7q7 1 7 7" fill="#fbdf9a" stroke="#7a5a1c" stroke-width="1"/>',
  '<path d="M-10 7Q-4 -8 0 -8T10 7Z" fill="#fffaf0" stroke="#7f8b95" stroke-width="1.6"/><path d="M-3 1h2M2 -3h2M3 3h2" stroke="#7f8b95" stroke-width="2"/>',
  '<path d="M0 -10L8.6 -5V5L0 10L-8.6 5V-5Z" fill="#f0a93a" stroke="#7c3b16" stroke-width="1.8"/><path d="M0 -4L3.5 -2V2L0 4L-3.5 2V-2Z" fill="#7c3b16"/>'];
const icon = g => `<svg class="good" viewBox="-12 -12 24 24" aria-hidden="true">${MARK[g]}</svg>`;
const chips = (a, hand) => a.map((n, g) => n ? `<span class="chip${hand && hand[g] < n ? ' short' : ''}" aria-label="${some(n, g)}">${n}${icon(g)}</span>` : '').join('');
const COL = { A: ['#c93a2a', '#8f2418'], B: ['#2b93a6', '#1a5f6d'] };
const house = (x, y, p, hall) => hall ? `<path d="M${x - 21} ${y + 15}V${y - 5}L${x - 7} ${y - 18}L${x + 7} ${y - 5}H${x + 21}V${y + 15}Z" fill="${COL[p][0]}" stroke="#fff5e1" stroke-width="2.5" stroke-linejoin="round"/><path d="M${x + 7} ${y - 5}H${x + 21}V${y + 15}H${x + 7}Z" fill="${COL[p][1]}"/><path d="M${x - 11} ${y + 15}v-10h8v10Z" fill="#fbdf9a"/><path d="M${x + 11} ${y + 1}h6v6h-6Z" fill="#fbdf9a"/>`
  : `<path d="M${x - 12} ${y + 12}V${y - 3}L${x} ${y - 14}L${x + 12} ${y - 3}V${y + 12}Z" fill="${COL[p][0]}" stroke="#fff5e1" stroke-width="2.5" stroke-linejoin="round"/><path d="M${x - 3} ${y + 12}v-8h7v8Z" fill="#fbdf9a"/>`;

function board(S, o) { // o: { glow: fields to point at, sel, name }
  const g = geo(S.seed), pts = (c, k, dy = 0) => c.poly.map(([x, y]) => `${(c.x + (x - c.x) * k).toFixed(1)},${(c.y + (y - c.y) * k + dy).toFixed(1)}`).join(' ');
  let back = '', front = '';
  g.cells.forEach((c, i) => { const f = S.cells[i], lit = o.glow.has(i), you = f.b; const wet = f.h === 1 && S.tide === 2 && !f.wall;
    const label = `${!f.h ? 'Open water' : (f.h === 2 ? 'High' : f.sand ? 'Sandbank, low' : 'Low') + ' ground, ' + GOODS[f.g]}${you ? `, ${o.name(you)}'s ${f.hall ? 'hall' : 'hut'}` : ''}${f.wall ? ', walled' : ''}${S.doomed === i && f.h ? ', the sea takes it at dusk' : ''}${lit ? ', you can choose this' : ''}`;
    const tab = f.h || lit ? `tabindex="0" role="button" data-cell="${i}" data-f="c${i}" aria-label="${esc(label)}"` : '';
    if (!f.h) { front += lit ? `<g class="cell lit" ${tab}><polygon points="${pts(c, .8)}" fill="#2f8fa0" stroke="#fbdf9a" stroke-width="4" stroke-dasharray="9 7"/><path d="M${c.x - 16} ${c.y}h32M${c.x} ${c.y - 16}v32" stroke="#fbdf9a" stroke-width="5"/></g>` : ''; return; }
    back += `<polygon points="${pts(c, S.tide === 0 && f.h === 1 ? 1.06 : 1.0)}" fill="${S.tide === 0 && f.h === 1 ? '#ecd9a8' : '#2f8896'}" stroke="${S.tide === 0 && f.h === 1 ? '#ecd9a8' : '#2f8896'}" stroke-width="8" stroke-linejoin="round"/>`;
    const up = f.h === 2 ? -9 : 0, x = c.x, y = c.y + up;
    front += `<g class="cell${lit ? ' lit' : ''}${o.sel === i ? ' sel' : ''}" ${tab}>${f.h === 2 ? `<polygon points="${pts(c, .88, 7)}" fill="${EDGE[f.g]}" stroke="${EDGE[f.g]}" stroke-width="6" stroke-linejoin="round"/>` : ''}
      <polygon class="top" points="${pts(c, .88, up)}" fill="${FIELD[f.g]}" stroke="${f.h === 2 ? FIELD[f.g] : '#ecd9a8'}" stroke-width="${f.h === 2 ? 6 : 7}" stroke-linejoin="round"/>${wet ? `<polygon points="${pts(c, .88, up)}" fill="#1f6572" opacity=".45"/><path d="M${x - 26} ${y + 24}q7 -6 13 0t13 0t13 0t13 0" fill="none" stroke="#bfe0e2" stroke-width="3"/>` : ''}
      ${f.wall ? `<polygon points="${pts(c, .8, up)}" fill="none" stroke="#33485c" stroke-width="7" stroke-dasharray="15 3"/>` : ''}${S.doomed === i ? `<polygon points="${pts(c, .95, up)}" fill="none" stroke="#14203a" stroke-width="5" stroke-dasharray="4 7"/><path d="M${x - 24} ${y - 25}q6 -7 12 0t12 0t12 0t12 0" fill="none" stroke="#14203a" stroke-width="4"/>` : ''}
      ${lit || o.sel === i ? `<polygon points="${pts(c, .93, up)}" fill="none" stroke="${o.sel === i ? '#fff5e1' : '#fbdf9a'}" stroke-width="${o.sel === i ? 6 : 4}" stroke-dasharray="${o.sel === i ? '' : '9 7'}"/>` : ''}
      ${you ? house(x - 8, y, you, f.hall) + `<g transform="translate(${x + 25} ${y + 14})">${MARK[f.g]}</g>` : `<g transform="translate(${x} ${y}) scale(1.35)">${MARK[f.g]}</g>`}</g>`; });
  const waves = [[60, 60], [660, 40], [700, 500], [40, 510], [380, 22], [360, 545]].map(([x, y]) => `<path d="M${x - 22} ${y}q6 -7 11 0t11 0t11 0t11 0" fill="none" stroke="#4fa3ae" stroke-width="3"/>`).join('');
  return `<svg class="map" viewBox="-14 -14 788 588" role="group" aria-label="The island">${waves}${back}${front}</svg>`;
}

export function island(root, ctx, back) {
  const { store, live, me } = ctx, mineKeep = () => store.mine.get(SECRET) || {}; let stop = () => {}, dead = false;
  const newId = () => 'lw' + ctx.now().toString(36) + Math.random().toString(36).slice(2, 6), fresh = mode => ({ ...newGame({ seed: 1 + Math.random() * 1e6 | 0, mode, first: Math.random() < .5 ? 'A' : 'B', id: newId() }), host: me });
  // Keep only the plans of games still on a table.
  const saveSecret = (id, p, v) => { const all = mineKeep(), ids = [id, store.get(GAME)?.id, store.mine.get(SOLO)?.id], n = {}; for (const k of ids) if (all[k]) n[k] = all[k]; n[id] = { ...(n[id] || {}), [p]: v }; return store.mine.set(SECRET, n); };

  function menu() {
    stop(); let against = store.mine.get(OPP) || 'even', sure = false;
    const draw = () => {
      const g = store.get(GAME), on = g && !g.over, s = store.mine.get(SOLO), alone = s && !s.over, N = p => esc(ctx.names[p]);
      const where = on ? `${g.phase === 'setup' ? 'Just set out' : `Round ${g.round}`}. ${g.mode === 'one' ? `It is played on ${g.host === me ? 'your' : N(g.host) + "'s"} screen.` : g.turn === me ? 'It is your turn.' : `It is ${N(g.turn)}'s turn.`}` : '';
      root.innerHTML = `<div class="sud-menu isle-menu"><header><button class="link" data-do="back">Back to the room</button><h2>Low Water</h2></header>
        <p class="lead">Two rivals on one small island, with the sea taking a field most evenings. CR Holdings sits in as the third. If he finishes ahead of both of you, he wins.</p><div class="sud-cards">
        <section><h3>The two of you</h3><p>${on ? where : 'Ten rounds at most. It can be left on the table and played a turn at a time.'}</p><div class="row">${on ? `<button class="btn" data-do="on">Carry on</button><button class="btn alt" data-do="away">${sure ? 'Yes, put it away' : 'Put this game away'}</button>` : '<button class="btn" data-do="two">Two screens</button><button class="btn alt" data-do="one">One shared screen</button>'}</div></section>
        <section><h3>On your own</h3><div class="levels" role="radiogroup" aria-label="Who to play">${Object.entries(AGAINST).map(([k, [n]]) => `<button role="radio" aria-checked="${k === against}" data-against="${k}">${n}</button>`).join('')}</div><p class="quiet">${AGAINST[against][1]} These games stay off the chalkboard.</p>
          <div class="row">${alone ? `<button class="btn" data-do="solo-on">Carry on with ${AGAINST[s.against][0]}</button>` : ''}<button class="btn ${alone ? 'alt' : ''}" data-do="solo">${alone ? 'Start again' : 'Play'}</button></div></section>
        <section class="wide"><h3>New here?</h3><p>Two minutes, with a real turn to try.</p><div class="row"><button class="btn alt" data-do="lesson">Show me how</button></div></section></div></div>`;
      root.querySelectorAll('[data-against]').forEach(b => b.onclick = () => { against = b.dataset.against; store.mine.set(OPP, against); draw(); root.querySelector(`[data-against="${against}"]`).focus(); });
      root.querySelectorAll('[data-do]').forEach(b => b.onclick = () => go[b.dataset.do]());
    };
    const start = async mode => { const g = fresh(mode); await store.patch(GAME, x => x && !x.over ? x : g); table('shared'); };
    const go = { back, two: () => start('two'), one: () => start('one'), on: () => table('shared'), away: async () => { if (!sure) { sure = true; draw(); root.querySelector('[data-do=away]').focus(); return; } const id = store.get(GAME)?.id; sure = false; await store.patch(GAME, x => x?.id === id ? null : x); draw(); },
      solo: async () => { await store.mine.set(SOLO, { ...fresh('solo'), against }); table('solo'); }, 'solo-on': () => table('solo'), lesson: () => table('lesson') };
    const off = store.on(GAME, draw); stop = off; draw(); root.querySelector('.btn').focus({ preventScroll: true });
  }

  const soloOn = () => { const s = store.mine.get(SOLO); return !!s && !s.over; };
  function lessonGame() { // a real game, moved on to a good moment for teaching
    let S = { ...newGame({ seed: 12, mode: 'lesson', first: me, id: 'lesson' }), against: 'soft' };
    for (let k = 0; k < 90 && !(S.round === 2 && S.turn === me && S.phase === 'play'); k++) S = act(S, S.turn, move(S, S.turn, 'even', [], ['', '']));
    S.hands[me] = [3, 1, 3, 1, 0]; S.hands[other(me)] = [1, 1, 1, 2, 2]; S.ship = [0, 0, 0, 1, 2]; S.log = []; return S;
  }
  const LESSON = [
    { t: 'This is the island. Fields with a cliff are high ground. Fields with a sandy edge are low. Each field makes one good, and a building on it brings that good in every morning.' },
    { t: 'The tide changes each round, and you are always told the next one. At low tide low ground gives one extra. At high tide it gives nothing. High ground is steady.' },
    { t: 'One low field on the shore is marked with a dotted line. The sea takes it at dusk unless it has a wall. In return a new sandbank rises, and whoever is behind decides where.' },
    { t: 'Your turn. Choose a field with a dashed yellow edge and build a hut. A hut is a point, and a hall on top of it makes three.', until: e => ['hut', 'boat'].includes(e.what), point: 'hut' },
    { t: 'CR keeps the stall. He will swap anything for anything, for a price, and every swap is a point for him. Open the stall and swap for some honey.', until: e => e.what === 'swap' && e.h === 4, open: 'swap' },
    { t: 'Your neighbour is cheaper, and once a round whoever gives more goods takes a point. Offer two of something for one honey.', until: e => e.what === 'deal', open: 'deal' },
    { t: `A ship waits at the quay every round. Fill it for ${K.ship} points. Leave it empty and CR takes ${K.crShip}.`, until: e => e.what === 'ship', skip: S => !has(S.hands[me], S.ship || [9]) },
    { t: `You also keep two secret plans, worth ${K.planPts} points each if they hold at the end. Ten rounds, or one more round after somebody reaches ${K.target}. Most points wins. If that is CR, neither of you does.`, last: true }];

  function table(kind) {
    stop(); const shared = kind === 'shared', solo = kind === 'solo', lesson = kind === 'lesson'; let S = shared ? store.get(GAME) : solo ? store.mine.get(SOLO) : lessonGame(); if (!S) return menu();
    const id = S.id, one = S.mode === 'one', bot = solo || lesson ? other(me) : null, style = S.against; let sel = null, panel = null, sel2 = { g: null, h: null }, deal = [0, 0, 0, 0, 0], note = '', tried = [], triedAt = '', timer = 0, step = 0, peek = null, showPlans = null, gone = false;
    const name = p => p === bot ? AGAINST[style][0] : esc(ctx.names[p]), You = p => !one && p === me ? 'You' : name(p), watching = one && S.host !== me;
    const seat = () => one ? S.turn : me, mineNow = () => !S.over && !watching && S.turn === seat();
    const secrets = p => mineKeep()[id]?.[p], plansOf = p => secrets(p)?.keep || [];
    if (bot && solo && !secrets(bot)) { const d = dealPlans(Math.random); saveSecret(id, bot, { dealt: d, keep: d.slice(0, 2) }); }
    const needPlans = () => lesson || S.over || watching ? null : (one ? [S.first, other(S.first)] : [me]).find(p => !secrets(p)?.keep) || null;

    async function play(p, a) {
      const before = S.n, lastLog = S.log.at(-1); if (['end', 'swap', 'accept', 'refuse'].includes(a.do)) a = { ...a, n: S.n };
      if (shared) { let ok = false; await store.patch(GAME, s => { if (!s || s.id !== id) return s; const t = act(s, p, a); ok = t !== s; return t; }); const now = store.get(GAME); if (now?.id === id) S = now; if (!ok) note = 'The table changed just as you did that. Have another look.'; else note = ''; }
      else { S = act(S, p, a); if (solo) store.mine.set(SOLO, S); note = ''; }
      if (S.n !== before && lesson) { const e = S.log.at(-1); if (e && e !== lastLog && LESSON[step].until?.(e)) { next(); return; } }
      after(); draw(); return S.n !== before;
    }
    const next = () => { step = Math.min(LESSON.length - 1, step + 1); const L = LESSON[step]; if (L.skip?.(S)) S.hands[me] = S.hands[me].map((n, g) => Math.max(n, (S.ship || [])[g] || 0)); panel = L.open || null; sel = null; draw(); };
    async function after() { // someone has won: the first browser to claim it tells the town, and the chalkboard counts each game once
      if (S.over && !S.told && !lesson) { const claim = s => s && s.id === id && s.over && !s.told ? { ...s, told: me } : s; if (shared) { await store.patch(GAME, claim); S = store.get(GAME)?.id === id ? store.get(GAME) : S; if (S.told !== me) return; } else { S = claim(S); store.mine.set(SOLO, S); }
        const o = S.over; if (shared) addScore(ctx, id, 'isle', o.win); ctx.event('island.finished', { id, mode: S.mode, who: solo ? [me] : ['A', 'B'], winner: solo && o.win === bot ? 'table' : o.win, points: { A: o.A, B: o.B, CR: o.CR }, rounds: S.round, deals: S.deals, ...(solo ? { against: style } : {}) }); }
      think();
    }
    function think() { // the computer's side of the table, one thing at a time so it can be followed
      clearTimeout(timer); if (!bot || S.over || gone || needPlans()) return; const key = S.round + S.turn; if (key !== triedAt) { triedAt = key; tried = []; }
      const pace = matchMedia('(prefers-reduced-motion:reduce)').matches ? 350 : 750;
      if (S.offers[me] && S.phase !== 'setup') { timer = setTimeout(() => { const a = lesson ? { do: has(S.hands[bot], S.offers[me].want) && sum(S.offers[me].give) >= sum(S.offers[me].want) ? 'accept' : 'refuse' } : answer(S, bot, style, plansOf(bot)); if (a) play(bot, a).then(() => { if (a.do === 'refuse') { note = `${name(bot)} would rather not.`; draw(); } }); }, pace); return; }
      if (lesson || S.turn !== bot || S.offers[bot]) return; timer = setTimeout(() => play(bot, move(S, bot, style, plansOf(bot), tried)), pace);
    }

    const tell = e => { const w = e.who && e.who !== 'CR' ? You(e.who) : '', you = w === 'You', f = e.i !== undefined && S.cells[e.i]?.h ? `on the ${GOODS[S.cells[e.i].g]}` : '';
      switch (e.what) { case 'place': return `${w} settled ${f}.`; case 'rise': return `${w} put the new sandbank in place.`; case 'hut': return `${w} built a hut ${f}.`; case 'boat': return `${w} rowed over and built a hut ${f}.`; case 'hall': return `${w} raised a hall ${f}.`; case 'wall': return `${w} walled the field ${f}.`.replace('the field on ', '');
        case 'swap': return `${w} swapped ${some(e.k, e.g)} for 1 ${GOODS[e.h]} at CR's stall.`; case 'ship': return e.who === 'CR' ? `Nobody filled the ship. CR did, for ${K.crShip}.` : `${w} filled the ship.`; case 'spoil': return `${w} had too much to carry. CR took ${e.k}.`; case 'lost': return e.who ? `The sea took ${you ? 'your' : w + "'s"} ${e.hall ? 'hall' : 'hut'}.` : 'The sea took an empty field.'; case 'held': return 'The wall held.'; case 'refuse': return `${w} said no to the deal.`;
        case 'deal': return `${w} gave ${listGoods(e.give)} for ${listGoods(e.want)}.${e.took ? ` ${You(e.took)} took the point.` : ''}`; case 'dawn': return `Round ${e.r}. ${TIDE[e.tide]}.${e.r === S.round && S.got && !watching ? ['A', 'B'].filter(p => one || p === me).map(p => ` ${You(p)} took in ${listGoods(S.got[p]) || 'nothing'}.`).join('') : ''}`; } return ''; };
    const costLine = (c, h) => `<span class="cost">${chips(c, h)}</span>`, button = (act, label, more = '') => `<button class="btn ${more.includes('main') ? '' : 'alt'}" data-a="${act}" data-f="${act}" ${more.replace('main', '')}>${label}</button>`;

    function planChooser(p) {
      const s = secrets(p); if (one && showPlans !== p) return `<h3>${name(p)}'s secret plans</h3><p>${name(other(p))}, look away for a moment.</p><div class="row">${button('plans-show', 'Nobody is looking', 'main')}</div>`;
      const dealt = s?.dealt || dealPlans(Math.random); if (!s) saveSecret(id, p, { dealt }); const picked = peek || (peek = []);
      return `<h3>Keep two secret plans</h3><p>Each is worth ${K.planPts} points if it holds when the game ends.</p><div class="plans">${dealt.map(k => `<button data-a="pick" data-k="${k}" data-f="pick${k}" aria-pressed="${picked.includes(k)}"><b>${PLANS[k].name}</b><span>${PLANS[k].text}</span></button>`).join('')}</div><div class="row">${button('keep', 'Keep these two', 'main' + (picked.length === 2 ? '' : ' disabled'))}</div>`;
    }
    const planList = p => plansOf(p).map(k => { const f = PLANS[k].f(S, p); return `<div class="plan"><b>${PLANS[k].name}</b><span>${PLANS[k].text} ${f >= 1 ? 'It holds now.' : `About ${Math.round(f * 100)}% there.`}</span></div>`; }).join('');
    function cellPanel(i) {
      const c = S.cells[i], p = seat(), H = S.hands[p], my = mineNow() && S.phase === 'play'; if (!c.h) return ''; const spot = hutSpots(S, p)[i], r = [`<h3>${c.h === 2 ? 'High ground' : c.sand ? 'Sandbank' : 'Low ground'}, ${GOODS[c.g]}</h3>`];
      r.push(`<p>${c.b ? `${You(c.b) === 'You' ? 'Your' : name(c.b) + "'s"} ${c.hall ? 'hall, 3 points' : 'hut, 1 point'}${c.wall ? ', walled' : ''}. ` : ''}${S.doomed === i ? c.wall ? 'The sea will try it at dusk, and the wall will hold. ' : 'The sea takes this at dusk. ' : ''}${c.h === 2 ? 'The same every round.' : c.wall ? 'One extra at low tide, and the wall keeps the rest.' : 'One extra at low tide, nothing at high.'}</p>`);
      const offer = (a, label, cost, why) => r.push(`<div class="buy">${button(a, label, 'main' + (my && has(H, cost) ? '' : ' disabled'))}${costLine(cost, H)}${why ? `<span class="quiet">${why}</span>` : ''}</div>`);
      if (!c.b && i === S.doomed) r.push('<p class="quiet">Nobody will build on it now.</p>'); else if (spot && !my) r.push(''); else if (spot) offer('hut', 'Build a hut', hutCost(S, p, spot === 'boat'), spot === 'boat' ? 'By boat, so it costs a salt.' : ''); else if (!c.b) r.push('<p class="quiet">Too far inland. Build beside your own, or on a shore.</p>');
      if (c.b === p && my) { if (!c.hall) offer('hall', 'Raise a hall', COST.hall); if (!c.wall && c.h === 1) offer('wall', 'Build a wall', COST.wall); } return r.join('');
    }
    function swapPanel() {
      const p = seat(), H = S.hands[p], { g, h } = sel2, k = g !== null && h !== null && g !== h ? swapCost(S, g, h) : 0, pick = (side, v) => GOODS.map((n, i) => `<button data-a="sw-${side}" data-k="${i}" data-f="sw${side}${i}" aria-pressed="${v === i}" aria-label="${n}" ${side === 'g' && !H[i] ? 'disabled' : ''}>${icon(i)}<i>${side === 'g' ? H[i] : g !== null && g !== i ? 'costs ' + swapCost(S, g, i) : ''}</i></button>`).join('');
      return `<h3>CR's stall</h3><p>You give</p><div class="pickers">${pick('g', g)}</div><p>You want one</p><div class="pickers">${pick('h', h)}</div><div class="buy">${button('swap', k ? `Give ${some(k, g)}` : 'Swap', 'main' + (k && H[g] >= k && mineNow() && S.phase === 'play' ? '' : ' disabled'))}<span class="quiet">Every swap is a point for CR.</span></div>`;
    }
    const dealFrom = () => one && S.offers ? dealer : seat(); let dealer = S.turn;
    function dealPanel() {
      const p = dealFrom(), H = S.hands[p], Y = S.hands[other(p)], give = deal.map(n => Math.max(0, n)), want = deal.map(n => Math.max(0, -n)), d = sum(give) - sum(want), ready = sum(give) && sum(want);
      return `<h3>Offer ${name(other(p))} a deal</h3><div class="dealer">${GOODS.map((n, g) => `<div><button data-a="more" data-k="${g}" data-f="more${g}" aria-label="Ask for ${n}" ${-deal[g] >= Y[g] ? 'disabled' : ''}>get</button><span class="what ${deal[g] > 0 ? 'giving' : deal[g] < 0 ? 'getting' : ''}">${icon(g)}<b>${deal[g] ? Math.abs(deal[g]) : ''}</b></span><button data-a="less" data-k="${g}" data-f="less${g}" aria-label="Give ${n}" ${deal[g] >= H[g] ? 'disabled' : ''}>give</button></div>`).join('')}</div>
        <p>${ready ? `${one ? name(p) + ' gives' : 'You give'} ${listGoods(give)} for ${listGoods(want)}. ${S.credited ? "This round's point has gone." : d === 0 ? 'Even, so nobody takes the point.' : `${d > 0 ? You(p) : name(other(p))} ${d > 0 && You(p) === 'You' ? 'take' : 'takes'} the point.`}` : 'Choose what to get and what to give.'}</p><div class="row">${button('offer', `Put it to ${name(other(p))}`, 'main' + (ready && S.phase !== 'setup' ? '' : ' disabled'))}</div>`;
    }
    function offerCard(from) { const o = S.offers[from], to = other(from), d = sum(o.give) - sum(o.want), mayAnswer = one ? !watching : to === me, ok = has(S.hands[to], o.want) && has(S.hands[from], o.give), point = S.credited || !d ? '' : ` ${d > 0 ? You(from) : You(to)} would take the point.`;
      return mayAnswer ? `<div class="offer"><p><b>${name(from)} offers ${listGoods(o.give)}</b> for ${listGoods(o.want)}.${point}</p><div class="row">${button('accept-' + from, one ? `${name(to)} accepts` : 'Accept', 'main' + (ok ? '' : ' disabled'))}${button('refuse-' + from, 'No thanks')}${ok ? '' : '<span class="quiet">The goods are no longer there.</span>'}</div></div>` : `<div class="offer"><p>Your offer is with ${name(to)}: ${listGoods(o.give)} for ${listGoods(o.want)}.</p><div class="row">${button('withdraw', 'Take it back')}</div></div>`; }
    function overPanel() {
      const o = S.over, w = o.win, line = w === 'CR' ? 'CR Holdings wins. He will mention it.' : w === 'both' ? 'Level. The island is shared.' : `${You(w) === 'You' ? 'You win' : name(w) + ' wins'} by ${Math.abs(o.A - o.B)}.`, row = (t, a, b) => `<tr><th scope="row">${t}</th><td>${a}</td><td>${b}</td></tr>`, P = p => planPoints(S, p, S.shown[p]);
      return `<h3>${line}</h3><table class="sumup"><thead><tr><th></th><th scope="col">${name('A')}</th><th scope="col">${name('B')}</th></tr></thead><tbody>${row('Buildings', built(S, 'A'), built(S, 'B'))}${row('Ships', S.ships.A * K.ship, S.ships.B * K.ship)}${row('Deals', S.credit.A * K.credit, S.credit.B * K.credit)}${row('Secret plans', P('A'), P('B'))}${row('Total', o.A, o.B)}</tbody></table>
        <p>CR has ${o.CR}: ${S.cr.ships ? `${S.cr.ships * K.crShip} for ${S.cr.ships} ship${S.cr.ships > 1 ? 's' : ''}` : 'no ships'}, and ${S.cr.coins} from the stall.</p><p class="quiet">${['A', 'B'].map(p => `${name(p)} had ${(S.shown[p] || []).map(k => PLANS[k].name + (PLANS[k].f(S, p) >= 1 ? '' : ' (missed)')).join(' and ') || 'no plans'}.`).join(' ')}</p><div class="row">${button('menu', 'Done', 'main')}</div>`;
    }
    function status() { const p = seat(), hand = S.hands[p]; if (watching) return `This game is on ${name(S.host)}'s screen. You can follow it here.`; const w = one ? name(p) : 'You';
      if (!mineNow()) return bot && S.offers[bot] ? `${name(bot)} is waiting for your answer.` : S.offers[me] && bot ? `${name(bot)} is thinking about your offer.` : `${name(S.turn)}'s turn.${bot || one ? '' : live.here().includes(S.turn) ? '' : ' Not here just now. The game will keep.'}`;
      if (S.phase === 'setup') return `${one ? name(p) + ', choose' : 'Choose'} a field for ${S.cells.some(c => c.b === p) ? 'a second hut' : 'a first hut'}.`; if (S.phase === 'rise') return `${one ? name(p) + ', a' : 'A'} sandbank of ${GOODS[S.newGood]} is rising. Choose where.`;
      const over = sum(hand) - K.hold; return `${one ? name(p) + "'s" : 'Your'} turn.${over > 0 ? ` ${w} can keep ${K.hold} goods overnight, so ${over} would go to CR.` : ''}${lastRound(S) ? ' This is the last round.' : ''}`; }

    function draw() {
      if (gone) return; const p = seat(), need = needPlans(), my = mineNow() && !need, glow = new Set(); if (my && S.phase === 'setup') S.cells.forEach((c, i) => c.h && !c.b && glow.add(i)); else if (my && S.phase === 'rise') riseSpots(S).forEach(i => glow.add(i)); else if (my) { const sp = hutSpots(S, p); for (const i in sp) if (has(S.hands[p], hutCost(S, p, sp[i] === 'boat'))) glow.add(+i); }
      const focus = root.contains(document.activeElement) ? document.activeElement.dataset.f : null, playing = my && S.phase === 'play', L = lesson && LESSON[step], incoming = ['A', 'B'].filter(q => S.offers[q] && S.phase !== 'setup' && !S.over);
      const who = ['A', 'B'].map(q => `<div class="seat${S.turn === q && !S.over ? ' on' : ''}"><span class="dot dot${q}"></span><b class="nm">${You(q)}</b><span class="hand">${S.hands[q].map((n, g) => `<span class="${n ? '' : 'none'}" aria-label="${some(n, g)}">${icon(g)}${n}</span>`).join('')}</span><b class="pts" aria-label="${score(S, q)} points">${S.over ? S.over[q] : score(S, q)}</b></div>`).join('');
      const inside = S.over ? overPanel() : need ? planChooser(need) : `${incoming.map(offerCard).join('')}${L ? `<div class="teach"><p>${L.t}</p>${L.until ? '' : button('next', L.last ? soloOn() ? 'Done' : 'Play the ferryman' : 'Next', 'main')}</div>` : `<p class="now">${note ? `${note} ` : ''}${status()}</p>`}${panel === 'swap' ? swapPanel() : panel === 'deal' ? dealPanel() : panel === 'plans' ? one ? `<h3>${name(p)}'s plans</h3><p>${name(other(p))}, look away.</p><button class="btn" data-hold data-f="hold">Press and hold to look</button><div class="held" hidden>${planList(p)}</div>` : `<h3>Your plans</h3>${planList(p)}` : sel !== null && S.phase === 'play' ? cellPanel(sel) : L ? '' : `<ol class="log">${S.log.slice(-5).reverse().map(e => `<li>${tell(e)}</li>`).join('')}</ol>`}`;
      const scroll = root.querySelector('.isle-in')?.scrollTop || 0;
      root.innerHTML = `<div class="isle${panel ? ' busy' : ''}"><div class="isle-map">${board(S, { glow, sel, name })}</div><div class="isle-side"><header><button class="link" data-a="menu" data-f="menu">Back</button><h2>Low Water</h2><span class="tag">${S.round ? `Round ${S.round} of ${K.rounds}` : 'Settling'}</span></header>
        <p class="tides">${S.round ? `<b>${TIDE[S.tide]}</b>${S.nextTide !== null && !lastRound(S) ? `, then ${TIDE[S.nextTide].toLowerCase()}` : ''}` : 'Two huts each, then the first tide.'}</p>
        <div class="seats">${who}<div class="seat cr"><span class="dot"></span><b class="nm">CR</b><span class="hand">${S.ship && !S.over ? `<span class="ship">Ship wants ${chips(S.ship, my ? S.hands[p] : null)}</span>` : S.round && !S.over ? 'The ship is filled.' : ''}</span><b class="pts">${crScore(S)}</b></div></div>
        <div class="isle-in" aria-live="polite">${inside}</div>
        ${S.over || need || watching ? '' : `<div class="isle-do"><button data-a="open-swap" data-f="open-swap" aria-pressed="${panel === 'swap'}" ${playing ? '' : 'disabled'}>Stall</button><button data-a="open-deal" data-f="open-deal" aria-pressed="${panel === 'deal'}" ${S.phase === 'setup' ? 'disabled' : ''}>Deal</button><button data-a="ship" data-f="ship" ${playing && S.ship && has(S.hands[p], S.ship) ? '' : 'disabled'}>Fill ship</button>${lesson ? '' : `<button data-a="open-plans" data-f="open-plans" aria-pressed="${panel === 'plans'}">Plans</button>`}<button class="end" data-a="end" data-f="end" ${playing && !lesson ? '' : 'disabled'}>End turn</button></div>`}</div></div>`;
      const box = root.querySelector('.isle-in'); box.scrollTop = scroll; if (focus) root.querySelector(`[data-f="${focus}"]`)?.focus({ preventScroll: true });
      const hold = root.querySelector('[data-hold]'); if (hold) { const see = on => { root.querySelector('.held').hidden = !on; }; hold.onpointerdown = () => see(true); hold.onpointerup = hold.onpointerleave = hold.onblur = () => see(false); hold.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); see(true); } }; hold.onkeyup = () => see(false); }
    }

    const does = { menu: () => menu(), next: () => LESSON[step].last ? soloOn() ? menu() : store.mine.set(SOLO, { ...fresh('solo'), against: 'soft' }).then(() => table('solo')) : next(), 'plans-show': () => { showPlans = needPlans(); peek = null; }, pick: k => { peek = peek.includes(k) ? peek.filter(x => x !== k) : [...peek, k].slice(-2); }, keep: () => { const p = needPlans(); saveSecret(id, p, { ...secrets(p), keep: peek }); peek = null; showPlans = null; think(); },
      'open-swap': () => { panel = panel === 'swap' ? null : 'swap'; sel2 = { g: null, h: null }; }, 'open-deal': () => { panel = panel === 'deal' ? null : 'deal'; deal = [0, 0, 0, 0, 0]; dealer = seat(); }, 'open-plans': () => { panel = panel === 'plans' ? null : 'plans'; },
      'sw-g': k => { sel2.g = +k; if (sel2.h === +k) sel2.h = null; }, 'sw-h': k => { sel2.h = +k; if (sel2.g === +k) sel2.g = null; }, swap: () => play(seat(), { do: 'swap', g: sel2.g, h: sel2.h }).then(() => { if (!lesson && S.hands[seat()][sel2.g] < 1) { sel2.g = null; draw(); } }),
      more: k => { deal[k]--; }, less: k => { deal[k]++; }, offer: () => { const p = dealFrom(), give = deal.map(n => Math.max(0, n)), want = deal.map(n => Math.max(0, -n)); panel = null; deal = [0, 0, 0, 0, 0]; play(p, { do: 'offer', give, want }); },
      withdraw: () => play(me, { do: 'offer', give: null }), ship: () => play(seat(), { do: 'ship' }), hut: () => { const i = sel; sel = null; play(seat(), { do: 'hut', i }); }, hall: () => play(seat(), { do: 'hall', i: sel }), wall: () => play(seat(), { do: 'wall', i: sel }),
      end: () => { const p = seat(); panel = null; sel = null; play(p, { do: 'end', plans: lastRound(S) ? plansOf(p) : undefined }); } };
    for (const q of ['A', 'B']) { does['accept-' + q] = () => play(other(q), { do: 'accept' }); does['refuse-' + q] = () => { if (q === bot) tried.push(S.offers[q].give.join('') + S.offers[q].want.join('')); play(other(q), { do: 'refuse' }); }; }
    root.onclick = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { does[b.dataset.a]?.(b.dataset.k); if (!gone) draw(); return; } const c = e.target.closest('[data-cell]'); if (c) choose(+c.dataset.cell); };
    root.onkeydown = e => { const c = e.target.closest?.('[data-cell]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(+c.dataset.cell); } if (e.key === 'Escape') { panel = null; sel = null; draw(); } };
    function choose(i) { if (needPlans()) return; if (mineNow() && S.phase === 'setup') { if (S.cells[i].h && !S.cells[i].b) play(seat(), { do: 'place', i }); return; } if (mineNow() && S.phase === 'rise') { if (riseSpots(S).includes(i)) play(seat(), { do: 'rise', i }); return; } if (S.over || !S.cells[i].h) return; sel = sel === i ? null : i; panel = null; draw(); }
    const offs = [() => { gone = true; clearTimeout(timer); root.onclick = root.onkeydown = null; }];
    if (shared) offs.push(store.on(GAME, s => { if (gone) return; if (!s || s.id !== id) return menu(); if (s.turn !== S.turn || s.round !== S.round) { sel = null; if (panel !== 'plans' || one) panel = null; } S = s; draw(); after(); }), live.onHere(() => { if (!S.over && !mineNow() && !panel && !needPlans()) draw(); }));
    stop = () => offs.forEach(f => f()); draw(); after();
  }
  menu(); return () => { dead = true; stop(); };
}
