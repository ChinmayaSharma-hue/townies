# Town hall (web/places/council.*, web/council/: bills.js does the voting, worker.js the forecast)
**Works** (seen with two players, 2027-01-01): adding projects, taxes and laws; each resident's vote and reason; the forecast; passing and voting down; refusal messages; 1280x640.
**Written but not tested**: service, benefit, minimum wage and bond sliders; repealing a law; the county taking over; several bills in one month that change the same thing (the last one passed wins); how it looks at 390x780 (it loads, nobody has looked).
**Missing**: choosing where things go from this screen (streets can be drawn in the 3D town), tariffs and trade deals, asking a councillor for a favour (the engine has lobbied(), but it changes the town, so it must travel in the month's decisions first).
**Next, in order**: tariffs; look at the phone size.
**Checks**: python3 tools/dev.py shot council out.png 1280 640 "js" --two="js"
**Decisions and why**: a bill is settled as soon as three of five say yes or no, because PLAN.md says neither player can block alone. Passed bills wait in town.council() until the month runs.
