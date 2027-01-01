# Server: where it stands (2027-01-01, stopped early to save usage)
NOTHING HAS BEEN RUN OR TESTED YET. No server or browser was started. Nothing was installed, published or uploaded.
## Written, untested
- server/worker.js: front gate (paths, Origin and Sec-Fetch-Site checks, headers, files only after sign-in). server/wrangler.jsonc, server/build-id.js (default 'dev').
- server/town.js: the Durable Object: sign-in, PINs, lockout, sessions, store, live, turns, saves, backup, restore, undo. Limits sit in K at the top.
- server/local.py: the same in standard-library Python. If it is missing or fails py_compile, saving was cut off: rewrite it from town.js.
## Not started
web/store-online.js, web/door.html, web/door.js, web/door-in.js, server/build.py, server/tests/suite.py, server/tests/worker_in_chrome.py, server/GOLIVE.md.
## Facts confirmed (developers.cloudflare.com, plus the workerd source for the last one)
- Free: 100,000 requests/day, 10 ms CPU per Worker request, 50 subrequests: /workers/platform/limits/
- Durable Object: 30 s CPU, reset by each request or WebSocket message; rows up to 8 MB (not 2 MB); 1 GB per object, 5 GB per account on Free: /durable-objects/platform/limits/
  The same page also says objects share Workers' per-invocation limits, so 30 s on Free is not certain: time a real sign-in first.
- Free: 100,000 rows written and 5 million read a day, 13,000 GB-s; incoming WebSocket messages count 20 to 1; each index update is another row: /durable-objects/platform/pricing/
- Hibernation: acceptWebSocket, serializeAttachment (16 KB), getWebSockets; clients must reconnect themselves: /durable-objects/best-practices/websockets/
- assets.run_worker_first true runs the Worker before every file: /workers/static-assets/routing/worker-script/
- PBKDF2 is capped at 100,000 iterations a call, hence 6 chained calls: github.com/cloudflare/workerd src/workerd/io/limit-enforcer.h
## Design for the missing parts
- door.html and door.js are public: password box only, no hint of two people or a game. theme.css names the companies, so it is served only after the password.
  door-in.js (after the password): two doors, PIN pads, first setup, forced PIN change (must). The setup code is typed into the password box.
- store-online.js: get() is instant, so load everything on 'hi' (since, epoch) into a Map of JSON text. One write in flight per key, with an op id; on 'no'/'old' run the
  patch again on the value sent back. Batch live sends every 50 ms, send 'h' every 25 s, back off with jitter, keep the offline queue per tab in localStorage and replay it with base.
  Turn helpers: lock, claim, renew every 20 s, upload gzip with the SHA-256 of the unzipped JSON, confirm from the other player.
- worker_in_chrome.py: run the real worker.js and town.js in Chrome with SQL over synchronous XHR to Python sqlite3, and run the same suite on it.
## Next, in order
1. py_compile and start local.py --test. 2. suite.py with the attack tests. 3. worker_in_chrome.py. 4. store-online.js. 5. Door pages, looked at 1280x640 and 390x780. 6. build.py, GOLIVE.md.
## Known weaknesses: a flood can use up the day's free requests; the host account owner can read everything, private keys and locked plans included.
