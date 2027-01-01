# Main page and shared town (web/index.html, host.*, town.js, dev.html)
**Works** (seen 2027-01-01): start screen, names, playing alone, the bars, the end-of-month card with the Gazette's headline; a new town opening on the first evening; two players through index.html (build/town3d/two.py); phone size; tests/host.test.js shows two browsers and a reload give the same town.
**Written but not tested**: every place opened from the bar.
**Missing**: sound (ctx.sound is null), online play (needs web/store-online.js, see build/server/HANDOFF.md), a way to start over.
**Next, in order**: play several months as both players through this page; sound.
**Checks**: python3 tools/dev.py check, then python3 tools/dev.py run build/host/year.py (a year as two players through this page)
**Decisions and why**: only the seed and the decisions are saved, and each browser works the town out again. It keeps saves tiny, but changing engine rules changes old test towns.
