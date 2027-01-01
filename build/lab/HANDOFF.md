# Lab handoff, 1 January 2027, about 17:40
PY = C:/Users/chira/AppData/Local/Temp/claude/s/121203069517/scratchpad/venv/Scripts/python.exe. Run from build/lab. At most 4 browsers at once, so one lab.py command at a time.
**Run:** `python pull.py` takes each module's newest version and reapplies my local patches. Then `PY tests/lab.py` + `fuzz 12` | `cheat 3` | `shares 3` | `clones 10 0 both` | `search 4` | `duel 1` | `growth 6` | `real 500 20` | `health` | `quick`.
One test: `PY tests/run.py tests/pump.test.js '--arg={"seed":1}'`. `duel`, `growth`, `search` and `quick` are written but have never been run through lab.py.
Mine: engine/bots.js and tests/ (not run.py), copied to our-town. pull.py stays here. It also adds a trial discount to my copy of shop.js, off unless a test sets K.dup.
## Findings (drafts of about 17:30 to 17:37; nothing below is a balance verdict)
1. shop.js, not yet sent to main: near-identical products pay, because the choice model counts each copy as an extra option. 1, 2, 4, 8 copies hold 14-26%, 25-41%, 40-57%, 56-72% of a category (10 towns). The model holds spending fixed, so all of it is taken from others: other local shops 58-75%, imports 25-42%.
2. Whole matches, 24 months, 10 seeds, median final worth in $1000s with 1 / 4 / 12 copies: food 124/330/369, cafe 136/151/263, clothes 96/215/277, home 100/238/293, care 94/218/300, play 118/226/264, gadget 114/246/346, books 98/228/214, treats 110/247/212. Twelve used only 0.2 to 2.6 staff.
3. Twelve different products: 131/254/618, 12 beat 4 in 10 of 10 seeds, with 2.3 staff. So variety may need a cost in hours per product; I had not yet checked whether firms.js charges one.
4. exchange.js list(), not yet sent: it splits the shares before reading `sell` and `min`, so asking to sell 10% sold about 2%. Multiply both by the split.
5. Share pump, not yet sent: with that 2% on the market, buying about 20 shares a month took the price to 5 times fair value or more on 2 of 3 seeds (about 3 on the other), then it crashed. With 20% on the market (2 seeds) it peaked at 0.9 and 1.4 times. Cashing in was mixed: $606k against $194k for plain selling on seed 2, $743k against $1,150k on seed 1. The yearly score uses books, not share price.
6. Fuzzer: 12 towns x 48 months clean, with D reaching the exchange. Those towns start at 60 homes and the exchange opens at 300, so share dealing is hardly fuzzed yet. money.js and books.js: 31,319 checks passed on an earlier version.
7. Other tricks (25, first pass, 1 seed): no money machine seen. Putting money in and out, and trading in a loop, lose money.
8. Sent to main earlier: no employers' site project, effect() unread, category 'constructor' crash, CR with no category crash, month.js not passing D. Some are fixed; pull.py prints "patched" for any that are not.
## Next, in order
1. Read the result of `clones 10 0.9 both` (trial discount; I stopped or lost that run) and send findings 1 to 5 to main.
2. Fuzz a 320-home town with dividends, founder pay, listing and buybacks. Run `cheat 10` on the next firms.js and shop.js.
3. When council, firms, people and trade second versions land: `real 500 20`, `growth`, `duel`, `health` for 20 years. lab.py passes speed 0, which people.js reads as 1, so use 0.02.
4. Test deputy(S, k) in bots.js, then write the scorecard.
