# Economy (engine/, tests/): state on 1 January 2027
This file replaces the handoffs in build/market, build/policy and build/lab. "Before" is the engine in commit 815ea44; "now" is `engine/`.
Seeds 11 and up were not used for tuning, except that the starting income tax was picked on 11 to 18.

## Works
Checked on the installed engine. Chrome: `check` (money, fuzz, host), cheat, same, pump, many. Node: everything else.

| | before | now | aim |
|---|---|---|---|
| Nobody playing, 60 homes, year 7 (8 seeds) | | | |
| homes | 57.5 | 56.5 | steady |
| unemployment | 8.4% | 8.1% | 3-9% |
| median shop margin | 17% | 6.9% | 0-10% |
| shops opened at least a year ago / closed within a year | 0 / 0 | 11.3 / 2.9 (26%) | 12-28% |
| town cash, share of yearly income | 5.4% | 3.6% | steady |
| gap between the two GDP sums | -9.3% | 0.0% | 0 |
| Nobody playing, 500 homes, year 5 (5 seeds) | | | |
| homes | 419 (-16%) | 430 (-14%) | lose under 20% |
| unemployment | 10.3% | 6.9% | 3-9% |
| median shop margin | 17.2% | 6.8% | 0-10% |
| shops opened at least a year ago / closed within a year | 12.6 / 3.4 (27%) | 38.8 / 5.6 (14%) | 12-28% |
| household reserves, share of yearly income | 90% | 52% | steady |
| bank return on capital, a year | 40% | 25% | lower |
| Well played from 60 (6 seeds, `climber`, `cheap`, `grow`) | | | |
| homes after 4 / 5 years | 150 / 188 | 598 / 854 | 1,000 at 4 |

- Big employers come back: after the mill closes, 30 to 36 of 39 jobs are back within 5 years on 4 of 4 seeds (before: 7 to 14). After an export slump, 35 to 39 (before: 23 to 39).
- Copies of one product share their sales: 1, 2, 4, 8 copies hold 15, 17, 18, 20% of a category (16, 28, 43, 60% with the discount off; 5 seeds).
- Listing 10% of a company now sells 10%. The split used to be applied first.
- Same town on a second run and after reloading every month (`same.test.js`). Before, towns of 340 homes drifted apart after a reload; `state.js` shared one list between firms.
- Fuzz: 12 towns x 60 months from 60 homes, 6 towns x 48 months from 340. Books balanced at every step for 20 years on 4 seeds.
- Cheat: 25 tricks at 60 homes (seed 1, default) and 320 homes (seeds 2 and 3). It passes without arguments.
- Forecasts: `shop.expect` has a median of 0.88 of next month's real demand, middle half 0.73 to 1.14 (6 seeds). They change nothing in the town.

- Added afterwards, and not part of the table above (`before` here is commit a72a95f, with the `grow` council, 60 months):
  - Branches (`plan.branch`, `firms.branchQuote`), exports worth twice as much, and computer players that use both. A player's company has 8 to 10 staff in year 5 instead of about 2 (`mine.test.js`, seed 1).
  - Over 7 seeds, unemployment went from 8.0% to 8.6% and homes after 5 years from about 860 to 800 (`pace.test.js`). Seeds differ by far more than that, so it may be chance. Worth watching.
  - The trophy goes by return on January's value (`stats.yearReturn`), not dollars. Six five-year matches: three ended 4-1, three 3-2 (`series.test.js`).
  - The exchange opens at 150 homes: month 18 or 19 on seeds 1 and 2, about 24 companies listed by month 40 (`market.test.js`).
  - GDP gap 0.3% with 20 branches open, the same as before (`gap.test.js`). The check files pass, fuzz now includes branches, and build/host/year.py played a year as both players with no errors.

## Written but not tested
- Branches have no button on the desk and are not drawn on either map. Only computer players and tests have used them.
- `hoursEach(f, p)`, the old form, still works but leaves out a law on opening hours. web/screens/facts.js uses it. Not looked at on a screen.
- New reasons and numbers from shop.js and firms.js (visitors, own hours) have not been looked at on any screen.
- Never seen working in a full town: hospital, university, second school, bus, bond default, repossession.
- tests/lab.py, duel.test.js and real.test.js were not run on this engine.

## Missing or broken
- **Growth** is 598 at 4 years, not 1,000. Nearly all big employers in a boom town lose money (often 5 to 30% of sales), because wages climb faster than export prices. Some runs have a year of 10 to 12% unemployment.
- **Many different products win.** 1 / 4 / 12 different products end at $188k / 237k / 493k (median of 6 seeds). In `cheat`, twelve products at once doubled the plain player's result at 320 homes on seed 2 and added two thirds on seed 3.
- **Share pump** is smaller, not gone: the price peaks at 1.3 to 1.8 times fair value (the old lab saw 5), but pumping ended 7%, 81% and 24% ahead of simply holding on seeds 1 to 3.
- **Town cash** at 500 homes still climbs, from 6.9% to 11.9% of yearly income in 5 years. Household reserves climb too.
- **Bank return** rises with time and reaches about 60% a year in a fast-growing town. Late loans are mostly under 1%; REAL.md says 1 to 4%.
- **Shop step** is 27 ms at 959 homes; its budget in ENGINE.md is 25. The whole month is about 50 ms in Node; not timed in a browser at that size.
- Interest rate, tax and benefit effects were not measured again after these changes.

- **Later years are poor.** With the `grow` council the town meets its goal in years 1 to 3, then in only 1 of 3 games in years 4 and 5 (`goals.test.js`, 3 seeds), mostly through unemployment. Players' yearly returns often turn negative then too. Not compared with the engine before branches. Probably the same cause as the big employers' losses above.
- After the additions, twelve products at once end 38% ahead of plain play at 320 homes (cheat, seed 2), and pushing up your own share price ended behind. The older figures above were not measured again.

## Next, in order
0. A branch button on the desk (`firms.branchQuote` has the price, rent, hours and homes), and branches on the maps.
1. Make variety cost more: `firms.K.line` and `lineShop` are hours per product line. Check with clones `mixed` and cheat at 320 homes.
2. Big employers in a boom: `yards.mjs` shows each one. Try slower wage bids (`firms.K.bid`), then productivity. Raising export prices by 6% did not help.
3. Share pump: look at how the price answers small purchases in exchange.js.
4. Bank return and town cash at 500 homes.
5. Run duel and real, then the rate, tax and benefit tests on 10 or more seeds.

## How to run its checks
From the repo folder:
- `python3 tools/dev.py check`, then `python3 tools/dev.py test tests/cheat.test.js tests/same.test.js`
- `python3 tools/dev.py test tests/cheat.test.js '--arg={"seed":2,"households":320}'`
- The table: `sh build/economy/cmp.sh engine` (needs Node 22 or newer, about a minute).
- The old engine, to compare: `mkdir -p /tmp/old && git archive 815ea44 engine | tar -x -C /tmp/old`, then `sh build/economy/cmp.sh /tmp/old/engine`. For the "well played" part copy `engine/bots.js` into it first; the old one has no `grow` council.
- Try a setting without editing: `node build/economy/sim.mjs engine '{"n":60,"months":60,"seeds":[1,2],"K":{"firms":{"bid":0.003}}}'`
- Any test in Node: `ENG=engine node --import ./build/economy/hook.mjs build/economy/t.mjs tests/clones.test.js '{"mode":"play","seeds":[1,2,3,4,5,6],"ns":[1,4,12],"cats":["food","mixed"]}'`
- Also here: `rehire.mjs`, `forecast.mjs`, `speed.mjs`, `trace.mjs` (closing shops), `yards.mjs` (big employers), `diag.mjs` (where money sits). The first line of each says what it does.

sim.mjs columns: hh homes, un unemployment %, anch and shop jobs, shops, medM and aggM shop margin %, res household reserves and town town cash (% of yearly income), lost missed sales %, nb shops opened at least a year ago, d1 those closed within a year, dall all closed, gap GDP gap %, roe bank return %, goal town score, ms per month, A and B the players' worth, debt town debt.

## Decisions and why
- Shops keep money back for a month of wages and materials before buying machines. Without it they emptied the till and had nothing to sell, which caused most early closures.
- A works yard takes 2 months, the county pays 40%, and it suits towns from 40 homes, so that growth can start early.
- Starting income tax is 7% (was 8%), and the town returns idle cash above 6 months of costs (was 9).
- Town goals ask for more growth (weight 35, was 25). Quiet towns now score about 53 to 63 against a pass mark of 70 (they scored 60 to 74). Scores from before and after can't be compared.
- pump.test.js no longer multiplies the shares by the split, because the engine now does that. clones.test.js now uses the game's own discount unless `dup` is given. No limit in a test was loosened.
- Saved test towns from before this play out differently. Start a new one.
