# market (firms.js, shop.js): stopped 2027-01-01 to save usage
LIVE engine/ was left alone on purpose. Both versions balance (48 months, 60 and 500 homes, checks on), but mine closes too many shops:
closed in 4 years, live / mine: 60 homes 0.5 / 5; 500 homes 26 / 45. Few seeds (4 and 1). live-before/ is a copy of the live pair.
## Live now
Crash fixes (gap() with empty list, odd names like 'constructor'). Dividends: owners() pays private firms only, skips listed, f.ctrl, players, CR;
exchange.close pays the rest. Keep owners(): exchange.js skips private firms, so without it they paid nothing. Tested: nobody paid twice.
## Only in build/market/engine (works, needs tuning)
Shopkeepers with own hours and pay; softer wage offers; visitors, local*, reach*, shops, research* effects; hours and adverts laws by category;
f.mem.broke and settleFailure; works yards counted once; founder pay left out of results; stock buffer for small sellers.
## Next, in order
1. Early closures. tests/deaths.js: cash falls to 0, then the shop has nothing to sell, then the owner gives up (most of the closures).
   Seen in code: produce() holds back a month's wages before buying materials, so a shop with less cash than that makes nothing.
   Not proven: what empties the till first. Check buyPlant, owners(), extra hires and wantMade after a sell-out. Then loans for stock.
2. Tune with tests/sweep.py (4 settings at once), then tests/many.py [months] [seeds] [homes]. Aim: net 0-10%, year-one exits 12-28%.
   Last sweep (keeper .6, draw .5): net 9% at 60 homes, 20% at 500; year-one exits 33% and 60%; missed sales 11-15%.
3. Shops should hire when busy; anchors rehire after a slump; check an empty works yard finds an employer (untested).
4. shop.week speed: 64 ms at 770 homes, budget 25. Not started.
5. Not run with the real modules: founder.js, 240-month audits, 1,000 homes, odd-decision fuzz. Elasticity was -2.1 to -3.0, aim -2.6.
6. Copy the pair back only once it beats live on closures.
## For others
council: an untouched town banked about $380 a home each month (may be fixed since), which drains spending. facts.js "bal":1 hands it back.
create: 500 homes start with 124 shop staff; trade supported about 35-45 in my version. Pull the latest modules before testing.
