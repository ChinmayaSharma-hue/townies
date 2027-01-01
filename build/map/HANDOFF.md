# Map handoff (stopped early: usage nearly used up)
Saved in web/map, none of it looked at on screen yet:
- geo.js: fixed world 3000 wide, 18 curved rows, lots and lane gaps, railway between rows 8 and 9, row 18 (RB) = strip by the railway. Changing its numbers moves every saved building.
- layout.js: layout(S, previous) -> plain JSON, only adds. Also planStreet, fitStreet, spot, streetAt, table, network (roads and lanes).
- light.js: light(hour, season) colours; seasonOf(month), month 0 = March. paint.js: house, shop, civic buildings, trees, sites, region() paints one box of town.
Place: web/places/map.js and map.css are only a placeholder. No map is shown, no speed measured, no screenshots.
Not saved (drafted only in the agent's conversation): scene.js and grow.js.
Next, in order:
1. scene.js: summary(S) (light copy; busy from p.sold and p.lost), scene(S, L) -> M for region(): { net, farm:[x,row], busy[row][chunk], rows[row], trees[row] as [x,y,size,seed], stakes[row] },
   buildings { id, kind, seed, look, r, i, n, x, y, w, rooms, q, empty, cat, level, size, done, under }; cards, search, shortest walking routes along rows and lanes.
2. grow.js: test towns up to 1,000 homes (districts of 18 lots, milestone buildings, shops, sites) with the makers in engine/state.js.
3. index.js: createMap(root, opts) -> { update(S), setLayout, show, search, plan, arrive, destroy, perf }. Cached 512px tiles at half zoom steps, old tiles kept until redrawn;
   sky drawn live; people, queues, smoke, train on top, timed from ctx.now() so both browsers agree; about 30 frames a second at rest.
4. Pan, pinch, wheel, keys, tap card, hover names, search and fly, other player's marker by ctx.live, street drawing with confirm callback. Engine streets are always 18 lots; fitStreet adds 2 corner shops.
5. Put the real map in web/places/map.js, layout in store key map:layout by patch. Then look at 60 and 1,000 homes at each hour and season, and measure frame time.
Load check (new town, seed 3):
A js -> {"homes": 68, "homesPlaced": 68, "firmsMissing": [], "sameTwice": true, "lanes": 15, "paintLoads": true}
A size [1280, 640] of [1280, 640]
