# Screens handoff, 2027-01-01 17:42 (stopped early to save usage)
Saved: web/screens/kit.js (fields, sliders, tabs, panels, tables, charts; loads, never seen on screen) and web/screens/rehearse.js (loads; the
same method was tried in a test snippet, this file was not run). NOT made: kit.css, art.js, desk.js/.css, floor.js/.css. No screenshots.
Design decided
- Forecast = rehearsals: clone the town, new seed, rs = {}, run month() 16 times with my plan, show the range and every run as a dot.
  Measured: 16 runs take 0.23 s at 60 households, 1.4 s at 500, so use a worker. shop.expect agreed (205 against runs of 152 to 241).
- Costs: call firms.unitCost/capacity on a shallow copy of S with the plan applied. Reasons: shop.why on a copy holding the changed product.
- Plan: private key desk:plan {t, plan, locked}; shared key desk:locked says only who has locked in. Product labels in shared desk:labels.
- Test town: E.create plus a shared log of decisions, replayed in both tabs. Steps by month for stages; exchange by exchange.isOpen.
- Private things sit behind a cover ("show my desk"). Statements to the cent with brackets, so they tie. Fonts have no long minus: use -.
- Cash flow from f.hist: change in cash = profit - stock - plant - inv + debt + owners, where owners = change in eq - profit.
- art.js was drafted, not saved: labels (shape, back, motif, ink, freehand strokes), one picture per category, faces seeded by person id.
Engine: wrong or missing (read at about 17:35; firms.js has changed since)
1. shop.why().who is a month old: it prefers p.whoLast, but after a month p.who is the finished one (217 sold, whoLast added up to 202).
2. f.hist has no opening entry, so month 1 statements must assume $30,000. Owners' money in and out is not in f.hist either.
3. No plan field to name the company. 4. No helper giving a new product's starting 'known' (it is inside firms.launch).
5. exchange keeps no reason, or even a record, for residents' and funds' trades; x.deals holds players only.
Confusing number: a founder alone has labour in unitCost at f.wage, but no wage in the books. Label it "your own time, unpaid".
Next, in order: kit.css, art.js, test town, desk (product, results, money, people, lock in), look at it as both players, then floor.
