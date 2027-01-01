# Play screens: the desk and the exchange. State on 1 January 2027

Files: web/places/desk.js (cover, tabs, draft, forecast, lock) with web/screens/desk-product, desk-result, desk-people, desk-money, desk-books.
web/places/floor.js with web/screens/floor-facts.js. Shared: web/screens/kit.js and kit.css (fields, tables, charts, panels), facts.js (costs, statements,
what is open), rehearse.js + worker.js + forecast.js (forecasts), art.js (pictures).

## Works
Seen on screen at 1280x640 and 390x780, and played by the scripts below through the real buttons as both players, on the engine in build/economy/HANDOFF.md.
- Desk, first evening: pick, design, price and number, forecast from 16 rehearsals in a worker, lock in, take the plan back, one-page result with reasons.
  8 months as both players with 60 homes (also at phone size), 7 months with 320.
- Several products, adverts, quality, surveys, prices for other towns, stopping a product. Near-copies and hours lost to extra products are pointed out.
- Hiring, rises, letting go, stealing staff. Loans and early repayment, machines, own pay, dividends (paid, and refused with a reason).
- Books: three statements for each of the last 36 months, tied to the cent in every month of every run. Each line opens to its history.
- Exchange: prices, chart, order book, published results, orders, refusals with reasons, and listing. Tested with homes=320 and skip=20.
- Forecasts on 18 new towns x 6 months: sales inside the range shown 83% of the time, the bank balance 78% (88% would be perfect).
- The host page played alone: start, plan, lock in, month over, result.
- Both browsers had the same town at the end of every two-player run.

## Written but not tested
- Research spending, buybacks, selling more shares after listing, and the results of trains to other towns: the controls exist, nobody followed them through a month.
- Listing was tried on companies given a good year by the test script, not on one that earned it. Splits were tried in Node, not on screen.
- The notices page was seen with a made-up flag, not one the engine raised. Keyboard only, screen readers and Firefox or Safari: not tried.

## Missing or broken
- Pitching aloud (plan.pitch), takeover bids, share splits by choice, standing orders: no controls.
- In month 7 a small town's result page scrolls by about 10px at 1280x640 when there are many cost lines and a message.
- Engine, not fixed here:
  1. shop.why().who is a month old (sold 311, why().who adds up to 256). The desk reads p.who instead. Reproduce: launch a product, run two months, compare.
  2. An order with keep: true stays until filled, and no decision can cancel it (exchange.cancel changes the town directly). So the exchange screen never sends keep.
  3. There is no record of a player's orders that were not filled, only a count for both players together (S.last.unfilled).
  4. No decision to name a company. The screens say "Wren’s company"; the news and the map say "Company A".
  5. f.hist has no opening entry and no line for owners' money. facts.js works both out, which is right as long as owners move no money in month 1.

## Next, in order
1. Follow research, buybacks, a second share sale and trains through a month, and add them to play.py or floor.py.
2. Company names, once the engine takes one. 3. A pitch round, which needs the host page and both players.
4. Watch a person who has never seen it play the first evening, and fix where they stop.

## How to run its checks
- `python3 tools/dev.py run build/screens/play.py 8 [picture folder]` plays 8 months as both. Add a third value, 320, for a big town, or `--small` for a phone.
- `python3 tools/dev.py run build/screens/floor.py [picture folder]` the exchange (also `--small`). `python3 tools/dev.py run build/screens/corners.py [picture folder]` the less used buttons and the host page.
- `node build/screens/honest.mjs 18 6` forecasts against what happened (Node only).
- By hand: `python3 tools/dev.py shot desk out.png 1280 640 "js" --url="/web/dev.html?place=desk&homes=320&skip=3"`. Companies come to market after about a year, so use skip=20 for the exchange.
- pictures/ holds five examples of how it should look.

## Decisions and why
- The screens do no economics. Costs and limits come from engine helpers on a shallow copy of the town with the plan in it (facts.js, planned).
- A forecast is the real month run 16 times on a copy with other luck, so it can't disagree with the rules. It assumes the other company carries on as it is.
- Private things start hidden every time the place is opened. Prices on a shelf, published results and the share register are public, the other player's too.
- New systems open by month (facts.js, stage): adverts 1, staff, loans, machines and more products 3, research and owners 6, other towns 9. Everything once the exchange opens.
- The engine trims bad orders silently, so floor-facts.js refuses them first and says why.
- Share numbers in plan.list are in today's shares. The engine converts them if it splits the shares; don't multiply here.
- Forecast advice aims high for things that keep and at the middle for things that spoil.
- Names: ' becomes ’ because the engine strips straight quotes. Fonts have no long minus, so use -.
