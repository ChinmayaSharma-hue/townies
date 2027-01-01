# The flat map: handoff

The flat map is the second view of the town, and the one for computers without 3D. The main view is web/town3d.
**web/town3d is built on these files.** Add to them freely, but don't rename or reshape: geo.js (W, ROWS, RB, MID, LOTS, PITCH, rowY, baseY, railY, hash),
layout.js (layout, fitsTown, planStreet, fitStreet), light.js (light, seasonOf), scene.js (scene, router; M.net, byId, trees, stakes, busy, box),
live.js (walkers, trainAt, trainStands), cards.js (card, personCard, nameOf; personCard takes a walker's `p`).

## The files
- geo.js: the ground. 3000 wide, 18 curved rows, lots 32 wide. Changing its numbers moves every building in every saved town.
- layout.js: layout(S, previous) says where everything stands, as plain JSON. It only adds. Saved by patch in the shared key `map:layout`.
- scene.js: S and the layout turned into buildings, trees and roads to draw (M), and the shortest walking routes.
- paint.js and light.js: still drawings, and colours by hour and season. live.js: sky, people, train, smoke, from the clock. cards.js: all words, and search.
- index.js and map.css: the view itself. web/places/map.js is a thin wrapper.

createMap(root, { ctx, onOpen(id), inset: { top, bottom }, hour, clock }) returns
update(S), show(buildingId), search(text), plan(cb, { kind, lots }), home(), whole(), close(), setInset(i), setHour(h), destroy(), and for checks: view, look(v), at(id), people, scene, perf(reset).
It listens to ctx.town.on by itself. Without onOpen it uses ctx.go(id). plan's cb gets { kind, x, y, d } or null; it returns a function that cancels.

## Works
Used in Chrome by build/map/check.py with real mouse, keyboard and touch, and looked at in pictures.
- Same layout and same building positions in both players' browsers, at the start and after a month.
- Eight landmarks from month 0 (desk, council, cafe, theatre, library, post, house, work): label, building and keyboard all open them. The exchange (floor) showed up in the 320 and 1,000 home towns.
- Home and person cards, hover names, search, drag, wheel, pinch, tap on a phone, and the other player's pointer.
- Placing a street: the returned x and y, put into a copied town as a project and then as a finished district, give a street on exactly the plots chosen, once.
- Looked at: 1280x640 and 390x780, 60 and 1,000 homes, day and night, and winter dusk at 320 homes; inside web/index.html too.
- Speed at 1,000 homes, six seconds of scripted panning and zooming, headless Chrome on one Mac: middle 16.7 ms and 95% within 16.8 ms a frame,
  at 1280x640, at 1440x900 double sharpness and at 390x780 double sharpness. Worst single frame seen: 33.5 ms.

## Written but not tested
- Shop, building-site and closed-shop cards; the council's finished buildings drawn in place (school, hospital, university and so on); the big theatre or library taking over the small one's label.
- plan() for anything except a street. One browser being a month ahead of the other for a while (layout.js, `behind`).
- Two players in different time zones at once. Only one browser in another zone was tried.
- Real phones, Safari, Firefox, Windows, slow computers. Screen readers.
- Reduced motion: opened once, nothing checked beyond that.

## Missing or broken
- No screen calls plan() yet: web/places/council.js sends projects without a place, so the engine picks the spot.
- On a 390 wide screen the host's top bar was about 170px tall, not 56, when last looked at, and it covered the search box. Fix the bar in web/host.css or pass the real height with setInset.
- In big test towns (&homes=1000) farms stand among the houses, because the engine makes several of them.
- When labels crowd, the less important one becomes a dot until hover or focus (the cafe, at 1,000 homes).
- A street that was drawn but never passed stays in the layout's `plans` (the last six are kept). Harmless, not shown.
- check.png is an old picture of the placeholder and can go.

## Next, in order
1. Let the council place streets, in the 3D view or with plan() here.
2. Play a town until the council has finished a school and a theatre, and look at them.
3. Sort out the phone top bar with whoever owns the host.

## How to run its checks
    python3 tools/dev.py run build/map/check.py            about a minute; add a folder to get pictures
    python3 tools/dev.py shot map out.png 1280 640 "townMap.setHour(20);await wait(1500);return townMap.perf()" --url="/web/dev.html?place=map&seed=3&homes=1000"
Pictures kept here: day60.png, winter320.png, night1000.png.

## Decisions and why
- One town clock. The first browser to open the map saves its time zone in `map:zone` and both use it, so it is evening for both and a shared screen matches.
  For each player's own hour instead, pass clock: 'mine'.
- Walkers and trains come from ctx.now(), never from frames, so both browsers show the same ones. The people are real residents, going to work, shops or home.
- Still things are painted into 512px tiles over one coarse picture of the whole town, so panning never shows a hole.
- The saved layout carries the town's seed and first size (`town`), so a new town never inherits old streets, and its month (`t`), so a browser that is behind never undoes the other's work.
- The small theatre, library, cafe and others stand from month 0 because those places are open from the first evening.
- Chappy and CR are not drawn: what they looked like is not known yet.
