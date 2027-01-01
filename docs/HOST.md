# The host: how the town, the map, the screens and the places fit together

web/town.js holds the one running town. web/index.html and web/host.js show the map, open places and run the month.
Every place and screen gets ctx (docs/PLACES.md) plus:

- ctx.go(id): leave this place and open another (web/places/<id>.js). ctx.close() goes back to the map.
- ctx.town (may be undefined: a place that is not about the economy must work without it):
  - S: the town now. READ ONLY, never change it; copy it with JSON for rehearsals. It is replaced in place each month: don't keep pieces of it.
  - E: the whole engine. month: months finished so far (S.t).
  - on(fn(S, why)) -> off. why: 'start' | 'month' | 'lock' | 'draft' | 'council'.
  - draft() -> { t, plan, orders }: my private plan for next month; setDraft(d => d) changes it. plan and orders are as in docs/ENGINE.md. Refused once locked.
  - lockIn(), unlock() (only while the other has not locked), locked() -> { A, B } (who, never what). When both are in, the month runs in both browsers.
  - council() and setCouncil(c => c): what the council has passed for next month, shared.
  - alone(): run the month with only my plan in. For local testing; the real game asks both.

The desk, floor and council are places too: web/places/desk.js, floor.js, council.js. They may import from web/screens/.
The map: web/map/index.js exports createMap(root, { ctx, onOpen(id) }) -> { update(S), destroy(), ... }; web/places/map.js is a thin place around it.

## Looking at it
web/dev.html?place=ID&me=A plus &homes=320 (bigger town) &skip=12 (months already played) &seed=3. Same town in both tabs if the address is the same.
python3 tools/dev.py shot any "out.png" 1280 640 "js" --url="/web/dev.html?place=desk&homes=320&skip=3"

## Who may change it
web/town.js is used by every screen and by both browsers. After changing it run python3 tools/dev.py check: tests/host.test.js plays two browsers against each other.
Saved under: town:start, town:log:<month>, town:lock:<month>, town:council:<month>, town:events, town:name, town:solo, names, council:bills:<month>, and town:draft (private).
