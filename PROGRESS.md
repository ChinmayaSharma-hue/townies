# Progress (read this first when picking the work up again)

Paused 2027-01-01 about 17:45 because the user reached 90% of their Claude usage. Everything is on disk. No Node here: tests run in Chrome
through tests/run.py. PY = C:/Users/chira/AppData/Local/Temp/claude/s/121203069517/scratchpad/venv/Scripts/python.exe (if that is gone: make a
venv and pip install playwright; it uses the installed Chrome).

## Stage 1, the economy: joined up, books balance, NOT tuned yet
backup/engine-good/ is the last version I measured. engine/ may be newer (market and policy were still working).
Averages with nobody playing (PY tests/run.py '--arg={"n":0,"months":84,"seeds":[1,2,3,4]}' tests/many.test.js ; "n":500 for the big town):
- 60 households: 60 -> 56 over 7 years, unemployment 6 to 9% (good). 500: 500 -> 401 over 5 years, 9 to 12% (still shrinking).
Done: people.js, homes.js, exchange.js, trade.js (their builders finished), my fixes to the starting job mix, national tax, bulk price.
To do, in order:
1. firms.js/shop.js (market): shops earn 11 to 16% net and employ too few. Aim for 0 to 10% median: new shops should open where profit is high, even in a
   quiet town; 12 to 28% of new firms close in year one; shops hire when busy. Wage offers should soften when unemployment is high. Mills and farms
   should rehire after a slump, and an empty works site should find a new employer. gap() crash with empty cats. Object.hasOwn on names from players.
   owners() must skip f.ctrl. shop.week is slow: 64 ms at 770 households, budget 25. Read council effects visitors, local*, reach*, shops, research*.
2. council.js (policy): a 'works' (employers' site) project, and starting taxes that match starting costs (town cash still creeps up). Check create.js values.
3. Reserves still grow 8 to 20% of yearly income a year. Measure again after 1 and 2; S.council.national is the number to tune.
4. Growth 60 -> 1,000: with real firms and generous sites it reached only 110 to 170 in four years. Needs 1 and 2 first.
5. Lab: does selling twelve products at once win too easily? Then the full scorecard, tournaments and cheat hunt (tests/lab.py).
6. Show published() results for other companies, never f.hist (docs/SCREENS.md).

## Everything else (docs/PLACES.md), started 17:30, files in web/ and server/
map, story, cafe, server, theatre, homes-and-letters (house, post, library, work), sound, screens (desk, floor).
Each was asked to leave build/<id>/HANDOFF.md saying what works and what is left. If there is none, look at the files and the brief in docs/.
None of it has been reviewed by me yet. Then: the host page that ties map, places, screens, sound and the month together.

## Rules to remember
- web/story/SPOILERS.md holds the mystery's answer: never mention it to the user unless they ask.
- Nothing goes online, and nothing gets installed (Node.js), without asking. The user must create the Cloudflare account.
- About 13 agents at once is the limit for this laptop's memory (16 GB). They use the plan's limit quickly: start fewer if usage is high.
- Still needed from the user: what Chappy and CR looked like, and how CR annoyed her. Sleep must be off while plugged in (was 5 minutes).
