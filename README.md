# Our town

A town-building and business game for two people, each in their own browser. Plain JavaScript, no build step. The only library is Three.js, for the 3D town (web/vendor/three).
Several people work on it, each with their own Claude. This page is enough to start; PROGRESS.md says what to pick up.

## Start
You need Python 3.9+ and Chrome. On Windows type `python` instead of `python3`.

    python3 tools/dev.py play      then open http://localhost:8710/web/index.html in two tabs, one per player (or "Try it alone")
    python3 tools/dev.py setup     once per computer, before running checks
    python3 tools/dev.py check     the checks to run before handing over

Node is optional. Progress in the game is kept in your browser only, so nobody else sees your test town.

## Where things are
| Folder | What | Read first |
|---|---|---|
| engine/ | the economy; no screen, same answer every time | docs/ENGINE.md, docs/REAL.md |
| web/index.html, host.*, town.js | main page, and the one running town every screen shares | docs/HOST.md |
| web/places/, and web/map, screens, council, cafe, rooms, theatre, story, sound | what you see | docs/PLACES.md, docs/SCREENS.md |
| web/town3d/ | the main view: the town in 3D. Uses web/map/ for where things stand | build/town3d/HANDOFF.md |
| server/home.py, web/store-online.js | playing from two computers | build/server/HANDOFF.md |
| server/ (the rest) | an older Cloudflare version, never run | build/server/HANDOFF.md |
| tests/, tools/ | checks, screenshots, dev.py | the top of each file |
| build/AREA/ | each area's HANDOFF.md, test scripts and pictures. Old engine copies here are history: the live one is engine/ | |
| PLAN.md | the whole design | |

web/story/SPOILERS.md holds the answer to the mystery. Don't open it unless you are writing the story, and never quote it anywhere else.

## Passing work on
Starting:
1. Pull, run `check`, read PROGRESS.md and the area's build/AREA/HANDOFF.md.
2. Put your name on the area in PROGRESS.md and push that line, so two people don't take the same one. Work on a branch named after the area.

Stopping, even halfway:
1. Run `check`. If something fails, write down what, don't hide it.
2. Update build/AREA/HANDOFF.md (replace old text, don't pile on top) with these headings:
   **Works** (and how it was checked) / **Written but not tested** / **Missing or broken** / **Next, in order** / **How to run its checks** / **Decisions and why**.
3. Update the area's row in PROGRESS.md: state, next step, and take your name off if you are done with it.
4. Commit and push. Work that is only on your computer has not been handed over.

Rules that keep this easy:
- Stay in your own area's files. Shared files (engine/state.js, web/town.js, web/theme.css, docs/) affect everybody: say so in the commit.
- No paths from your own computer in files that others use. Write commands as `python3 tools/dev.py ...`.
- "Works" means somebody saw it work. Otherwise it is "not tested".
- Changing engine rules changes how a saved test town plays out. Start a new town afterwards.
- This repository is public: no passwords, saves, letters, or personal facts.
