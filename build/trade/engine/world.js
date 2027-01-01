// What happens outside the town, and what the Gazette prints.
// Cycle: a slow AR(1) (real business cycles last years, so .96 carries over each month). Imported inflation drifts around 2%.
// Events only change conditions, by up to about a quarter, for a few months, and most are announced a month before they bite.
import { norm, chance, weighted, pick, range } from './rng.js';
import { say, clamp } from './state.js';
import { CATS, CK, NEIGH } from './data.js';
export const K = { carry: .96, wobble: .07, inflPull: .07, inflWobble: .0015, inflCycle: .0006, two: .18, none: .3, rest: 14, max: 2.2, min: .45 };
export function init(S) { const w = S.world; w.level = 1; w.grumbold = 60; w.seen = {}; w.cycle = +norm(S, 0, .12, 'world').toFixed(3); }

// Everything active right now that touches this thing, multiplied together. 1 means nothing is going on.
export function shock(S, kind, { cat, town } = {}) { const a = S.world.shocks; let m = 1; for (let i = 0; i < a.length; i++) { const s = a[i]; if (s.kind === kind && s.wait <= 0 && (!s.cat || s.cat === cat) && (!s.town || s.town === town)) m *= 1 + s.size; } return m < K.min ? K.min : m > K.max ? K.max : m; }
const fx = (kind, size, left, o = {}) => ({ kind, size, left, wait: 0, ...o }), soon = { wait: 1 };
const town = S => pick(S, Object.keys(NEIGH), 'world'), nm = t => NEIGH[t].name, uni = S => S.council.built.university ? 1 : 0;

// w = how likely (may look at the town). go = [headline, a line of story, ...effects].
export const DECK = [
  { id: 'heat', w: 1, go: S => ['Hottest week anyone can remember', 'Ice cream is being treated as a medical supply. Nobody wants a scarf.', fx('demand', .22, 2, { cat: 'treats', ...soon }), fx('demand', -.1, 2, { cat: 'clothes', ...soon })] },
  { id: 'cold', w: 1, go: S => ['Long frost on the way', 'The forecast says hats. Grumbold the boiler says nothing, which is worse.', fx('demand', .2, 3, { cat: 'clothes', ...soon }), fx('demand', .15, 3, { cat: 'home', ...soon }), fx('travel', -.1, 2, soon)] },
  { id: 'rain', w: 1, go: S => ['Rain for a month, says man with knee', 'The knee has been right since spring. People are buying things to do indoors.', fx('demand', .18, 2, { cat: 'books', ...soon }), fx('demand', .15, 2, { cat: 'play', ...soon }), fx('demand', -.12, 2, { cat: 'cafe', ...soon })] },
  { id: 'lantern', w: 1.2, go: S => ['Lantern week is next month', 'Visitors are expected from all three towns, and so are their appetites.', fx('demand', .22, 1, { cat: 'cafe', ...soon }), fx('demand', .25, 1, { cat: 'treats', ...soon }), fx('mood', .05, 2, soon)] },
  { id: 'wedding', w: 1, go: S => ['Three weddings in one month', 'The General Store has run out of sensible presents.', fx('demand', .18, 1, { cat: 'home', ...soon }), fx('demand', .15, 1, { cat: 'clothes', ...soon }), fx('demand', .1, 1, { cat: 'treats', ...soon })] },
  { id: 'cough', w: 1, go: S => ['Everyone has the same cough', 'Work is slow. Soap is not.', fx('wage', .03, 2), fx('demand', .25, 2, { cat: 'care' }), fx('demand', -.15, 2, { cat: 'cafe' }), fx('mood', -.04, 2)] },
  { id: 'craze', w: 1.4, go: S => { const c = pick(S, ['play', 'gadget', 'books', 'clothes', 'home'], 'world'); return [`The ${pick(S, CATS[c].kinds, 'world')} craze has reached us`, 'It started at the station and nobody can say why.', fx('demand', .25, 3, { cat: c })]; } },
  { id: 'scorn', w: .9, go: S => { const c = pick(S, CK.filter(c => c !== 'food'), 'world'); return [`Columnist is tired of ${CATS[c].name.toLowerCase()}`, 'She says so on the back page, beside an advertisement for some.', fx('demand', -.12, 2, { cat: c })]; } },
  { id: 'crane', w: 1, go: S => ['Crane stuck at Oldquay docks', 'It is pointing at the sea and will not discuss it. Goods from the port will cost more until it moves.', fx('materials', .16, 3, { town: 'oldquay', ...soon }), fx('export', -.1, 2, { town: 'oldquay', ...soon })] },
  { id: 'harvest', w: 1, go: S => ['Marrowfield has too many marrows', 'Farmers are leaving them on doorsteps and running away.', fx('materials', -.18, 3, { cat: 'food', ...soon }), fx('materials', -.08, 3, { cat: 'treats', ...soon })] },
  { id: 'blight', w: .8, go: S => ['Poor harvest in Marrowfield', 'The biggest marrow this year could be mistaken for a pencil.', fx('materials', .18, 4, { cat: 'food', ...soon }), fx('export', -.06, 3, { town: 'marrowfield', ...soon })] },
  { id: 'strike', w: .8, go: S => ['Sootley puts down its tools', 'The argument is about a kettle, but it is not really about the kettle.', fx('materials', .14, 2, { cat: 'home', ...soon }), fx('materials', .14, 2, { cat: 'play', ...soon }), fx('export', .1, 2, { town: 'sootley', ...soon })] },
  { id: 'payday', w: 1, go: S => { const t = town(S); return [`${nm(t)} has a very good month`, 'People there are buying things they do not need, which is the best kind of buying.', fx('export', .2, 3, { town: t, ...soon })]; } },
  { id: 'tight', w: 1, go: S => { const t = town(S); return [`${nm(t)} tightens its belt`, 'It was an imported belt, so they have stopped importing belts.', fx('export', -.16, 3, { town: t, ...soon })]; } },
  { id: 'dye', w: .8, go: S => ['Blue dye runs out everywhere', 'Clothes this season will be brown, and dearer.', fx('materials', .15, 3, { cat: 'clothes', ...soon })] },
  { id: 'parts', w: .8, go: S => ['Shortage of very small parts', 'They are so small that nobody noticed they had gone.', fx('materials', .18, 3, { cat: 'gadget', ...soon })] },
  { id: 'glut', w: .8, go: S => { const c = pick(S, ['gadget', 'clothes', 'home', 'care'], 'world'); return ['Warehouse at Oldquay clears its shelves', `Makings for ${CATS[c].name.toLowerCase()} are going cheap, if you can carry them.`, fx('materials', -.14, 3, { cat: c, ...soon })]; } },
  { id: 'sulk', w: S => S.world.grumbold < 45 ? 2 : .4, go: S => { S.world.grumbold = 65; return ['Grumbold is in a mood', 'The boiler went out twice on Tuesday and was heard muttering. The whole town is wearing two jumpers.', fx('mood', -.05, 2), fx('demand', .12, 2, { cat: 'clothes' }), fx('demand', .1, 2, { cat: 'cafe' })]; } },
  { id: 'hum', w: S => S.world.grumbold > 75 ? 1.5 : .3, go: S => ['Grumbold hums all night', 'Someone polished the boiler. Everybody slept well and is being unusually polite.', fx('mood', .05, 2)] },
  { id: 'track', w: .8, go: S => ['Works on the line', 'Trains will run late, which will feel familiar. Goods will take the slow road.', fx('travel', -.2, 2, soon), fx('materials', .05, 2, soon)] },
  { id: 'fares', w: .8, go: S => ['Half-price travel month', 'The Night Line would like its seats to feel less lonely.', fx('travel', .2, 2, soon), fx('demand', .06, 2, { cat: 'cafe', ...soon })] },
  { id: 'critic', w: 1, go: S => ['A food critic is in town', 'Nobody knows which one is the critic. Four people have been given free cake.', fx('demand', .14, 2, { cat: 'cafe', ...soon }), fx('demand', .08, 2, { cat: 'treats', ...soon })] },
  { id: 'novel', w: 1, go: S => ['Everyone is reading the same book', 'It is about a lighthouse. Please do not say how it ends, people are at different pages.', fx('demand', .22, 2, { cat: 'books' })] },
  { id: 'doormat', w: S => 1.5 - (S.council.quality?.safety ?? 1), go: S => ['Someone is stealing doormats', 'Only doormats. The constable is treating it as personal.', fx('demand', .1, 2, { cat: 'home' }), fx('mood', -.05, 3)] },
  { id: 'dentist', w: 1, go: S => ['Dentist gives alarming talk', 'There were slides. The slides were a mistake.', fx('demand', -.14, 2, { cat: 'treats' }), fx('demand', .14, 2, { cat: 'care' })] },
  { id: 'hiring', w: .8, go: S => [`${nm(town(S))} is hiring`, 'They are offering a clean desk and a view. Wages here may have to answer.', fx('wage', .04, 3, soon)] },
  { id: 'champion', w: .8, go: S => ['Local wins regional puzzle final', 'The trophy is in the window of the Paper Shop, facing inwards by accident.', fx('demand', .2, 2, { cat: 'play' }), fx('mood', .04, 2)] },
  { id: 'greens', w: .8, go: S => ['New diet allows only vegetables', 'It is being called a phase by everybody who is not on it.', fx('demand', .1, 2, { cat: 'food' }), fx('demand', -.12, 2, { cat: 'treats' })] },
  { id: 'photo', w: .7, go: S => ['Photograph of our station wins a prize', 'People are coming to stand where the photographer stood. They get hungry doing it.', fx('demand', .1, 3, { cat: 'cafe', ...soon }), fx('demand', .1, 3, { cat: 'treats', ...soon }), fx('travel', .08, 3, soon)] },
  { id: 'slow', w: S => S.world.cycle < -.25 ? 2 : .2, go: S => ['Orders are slow everywhere', 'Three towns are each waiting for one of the others to go first.', fx('export', -.1, 4, soon)] },
  { id: 'brisk', w: S => S.world.cycle > .25 ? 2 : .2, go: S => ['Order books are full across the region', 'Even the clerk at Sootley was seen walking quickly.', fx('export', .1, 4, soon), fx('wage', .03, 4, soon)] },
  { id: 'chappy', w: S => uni(S) * 2, go: S => ['Cat attends lecture, leaves early', 'Chappy sat through most of contract law and looked disappointed in everyone.', fx('mood', .05, 2)] },
  { id: 'cr', w: S => uni(S) * 2, go: S => ['Cat questioned about missing sandwiches', 'CR was found asleep on the evidence. He says he was holding it for a friend.', fx('mood', .03, 2), fx('demand', .08, 1, { cat: 'food' })] },
  { id: 'exams', w: S => uni(S), go: S => ['Exam month on campus', 'Coffee is now a building material.', fx('demand', .16, 1, { cat: 'cafe', ...soon }), fx('demand', .1, 1, { cat: 'books', ...soon })] },
  { id: 'play', w: S => S.council.built.theatre ? 1.6 : 0, go: S => ['The new play has people crying on purpose', 'They come out red-eyed and go straight for supper.', fx('demand', .14, 2, { cat: 'books' }), fx('demand', .12, 2, { cat: 'cafe' }), fx('mood', .04, 2)] },
  { id: 'saturday', w: S => S.hh.length > 150 ? .8 : 0, go: S => ['Shopping train to Oldquay on Saturdays', 'It leaves full of purses and comes back full of bags.', fx('demand', -.06, 3, soon)] },
  { id: 'clipping', w: S => S.hh.length > 120 ? .8 : .3, go: S => ['We are in a newspaper that is not ours', 'The article called the town "promising". People have cut it out and framed it.', fx('mood', .05, 3), fx('export', .05, 3)] },
];
const SMALL = ['The station clock was right all day. An engineer has been called.', 'Lost: one glove. Found: one glove. They are not a pair.', 'The brass band practised outside again, and was thanked for stopping.', 'Judge in cake contest retires, citing cake.', 'A heron stood on the town hall roof for six hours. No statement was given.', 'Last week\'s crossword had no answer to 14 down. We were hoping nobody would notice.', 'Inspector Grudge has fined a pigeon.', 'The night train arrived early. Passengers were confused and asked to wait.', 'A petition to rename Tuesday has nine signatures.', 'The post office queue is being used as a social club.', 'Somebody has knitted a hat for the signal box. It fits.', 'Man returns umbrella borrowed in spring. It was not the same umbrella.'];

export function news(S) {
  const w = S.world; w.cycle = +clamp(w.cycle * K.carry + norm(S, 0, K.wobble, 'world'), -1, 1).toFixed(4);
  w.infl = +clamp(w.infl + K.inflPull * (.02 - w.infl) + norm(S, 0, K.inflWobble, 'world') + K.inflCycle * w.cycle, -.015, .1).toFixed(5); w.level = +(w.level * (1 + w.infl / 12)).toFixed(6);
  w.grumbold = +clamp(w.grumbold + norm(S, 0, 7, 'world'), 20, 95).toFixed(1);
  for (const s of w.shocks) { if (s.wait > 0) s.wait--; else s.left--; } w.shocks = w.shocks.filter(s => s.left > 0);
  const k = chance(S, K.none, 'world') || S.t < 2 ? 0 : chance(S, K.two, 'world') ? 2 : 1;
  for (let i = 0; i < k; i++) { const e = weighted(S, DECK.filter(d => S.t - (w.seen[d.id] ?? -99) >= K.rest), d => typeof d.w === 'function' ? d.w(S) : d.w, 'world'); if (e) play(S, e); }
  if (!k) say(S, 'small', pick(S, SMALL, 'world'));
}
function play(S, e) { const [head, body, ...fxs] = e.go(S); S.world.seen[e.id] = S.t; for (const f of fxs) S.world.shocks.push({ id: 's' + S.n++, ev: e.id, text: head, ...f, size: +(f.size * range(S, .8, 1.15, 'world')).toFixed(3) }); say(S, 'news', head, { body, soon: fxs.every(f => f.wait > 0), fx: fxs.map(f => ({ kind: f.kind, cat: f.cat || null, town: f.town || null, up: f.size > 0, months: f.left })) }); }
// Play a named event now (tests, and story chapters later).
export const force = (S, id) => { const e = DECK.find(d => d.id === id); if (e) play(S, e); return !!e; };
