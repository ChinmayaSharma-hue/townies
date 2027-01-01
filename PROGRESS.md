# Progress: the one place that says where everything stands

Last updated 2027-01-01. How to run things and pass work on: README.md. Details: build/AREA/HANDOFF.md.
A name means somebody is working on it. "free" means anybody can take it.

| Area | State | Who has it | Next | Notes |
|---|---|---|---|---|
| Economy (engine/) | New version in, tested. Quiet towns near target; branches, exports, return-based trophy and an earlier exchange added. Years 4 and 5 of a fast-growing town are weak | free | a branch button on the desk, then big employers' losses in a boom | build/economy (replaces market, policy, lab) |
| 3D town (main view) | Works for two players, 60 to 1,000 homes | chiraglokesh23-stack, branches | play each month out as a short scene | build/town3d |
| Flat map (second view) | Works for both players, 60 to 1,000 homes. web/town3d depends on its files | chiraglokesh23-stack, branches | look at finished schools and theatres on it | build/map |
| Desk and exchange | Playable, checked as both players | chiraglokesh23-stack, branches | follow research, buybacks, a second share sale and train sales through a month; company names need an engine decision first | build/screens |
| Story and Gazette | Gazette, first evening and four-year story playable; residents' lines written, not used yet | free | use web/story/lines.js on the desk, exchange and map; look at years two to four on screen | build/story |
| Cafe | Sudoku and Low Water playable on two screens, one screen or alone. Balance measured on computer players; no two people have played yet | free | two people play Low Water once, then even out the secret plans and add sound | build/cafe |
| Houses, post, library, work | Built, checked as both players in Chrome | free | record and listen with a real microphone, in Chrome and Safari | build/homes-and-letters |
| Main page, shared town | Works for two tabs and alone; joins the 3D town, desk, town hall, first evening, Gazette and story | free | a longer game as both players; sound | build/host |
| Town hall | Works, with gaps | free | tariffs, placing streets | build/council |
| Theatre | Plays can be read on one screen | free | the shared show | build/theatre |
| Sound | Written, nobody has listened | free | measure levels, then listen | build/sound |
| Online play (server/home.py) | Works for two separate browsers in tests. Running on a private Tailscale machine, whose owner still has to open port 8710 to the players | free | play from two homes once the port is open | build/server/HANDOFF.md |
| Cloudflare server (worker.js, town.js, local.py) | Written, never run. Not needed while home.py is used | free | decide whether to keep it | build/server |

## Waiting for a person
- What the two cats looked like, and how CR annoyed Chappy.
- A Cloudflare account, before anything goes online.
- Line endings are mixed (107 files Windows style). Fix with .gitattributes in a commit of its own, when nobody has work open.

The old Stage 1 economy list is done or carried over into build/economy/HANDOFF.md.
