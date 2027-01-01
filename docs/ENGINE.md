# Engine rulebook (for everyone writing engine code)

Read engine/money.js, books.js, state.js, data.js, rng.js, create.js, month.js first: they are short and they are the contract.

## Hard rules
1. ES modules, no libraries, no DOM, no Date, no Math.random. Use rng.js with a stream named after your module ('shop', 'people' ...).
2. S (the town) is plain JSON at all times. Put private state in S.<yourmodule> or f.mem / h.mem under your own key. No Maps, functions or cycles.
3. Money is whole cents and moves only through money.js (people, town, bank, outside) and books.js (every firm). pay() pays only what
   the payer has and returns the amount: always use the returned amount. Never write S.acc, f.eq, f.m, p.val, p.stock or L.bal yourself.
4. Changing jobs or homes: call touch(S). Removing a household: its account must be emptied first, then delete S.acc[id].
5. Same seed and same decisions give exactly the same town. Don't iterate anything whose order can vary.
6. Edit only your own files. Work in your own copy of the whole folder (build/<your id>/, made with
   cp of engine, tests, docs), run tests there (tests/run.py serves its own parent folder), and copy only your finished files back to
   our-town/engine. Look at our-town/engine now and then: when a neighbour's real file lands, take it into your copy and test with it.
7. A month at 1,000 households must take under about 100 ms in total. Budgets: shop 25, exchange 15, people and homes 15, the rest 15.
8. Comment the why in plain words: model used, and what number comes from where. Tunable numbers sit together in an exported K = {...}.
9. Player decisions come from a browser: clamp and check all of them (NaN, negatives, strings, huge, unknown ids, other people's products).
10. Keep scripts under about a minute, run at most 4 browsers at once, close them. Run tests with python3 tools/dev.py test FILE, or directly in Node. Don't install anything.

## Who owns what
| id | files | job |
|---|---|---|
| people | people.js, homes.js | jobs, pay, skills, school, mood, births, moving in and out; rent, house prices, buying, building |
| market | shop.js, firms.js | what residents buy, product design, production, how every computer-run firm decides, CR, new firms, failures |
| policy | council.js, bank.js, world.js, stats.js | taxes, budget, services, laws, votes, projects, town bonds; loans, interest, defaults, policy rate; news and cycles; statistics |
| trade | trade.js | neighbours: import prices, materials, exports, tariffs, retaliation, deals, the mill's and farm's world prices |
| exchange | exchange.js | listing, order book, investors, dividends, buybacks, bids, insider dealing flags |
| lab | bots.js, tests/* except run.py | computer players, tests, tournaments, cheat hunting |

## Order of a month (month.js) and what each step must do
news -> enact -> prices -> plan -> jobs -> materials -> payday -> 4 x (shop, trade) -> exports -> rent -> bank -> council -> close -> holders -> live -> record

- world.news(S): moves S.world.cycle (-1 slump to 1 boom, AR(1)), infl, active shocks. Shocks are data: {id, kind, cat?, town?, size, left, text}.
  shock(S, kind, {cat, town}) exported by world.js gives the combined multiplier, 1 when nothing is happening. kinds: 'demand', 'materials', 'export', 'wage', 'travel', 'mood'.
- council.enact(S, d): applies decisions that passed. Exports lawOn(S, kind, target) -> strength or 0. Law kinds at least: tax, subsidy, ban, cap (price), licence, hours, adverts, minimum quality; target = category, firm or 'all'.
- trade.prices(S): sets S.world.price[cat] (material price index, 1 = normal) and keeps one import product per category in S.products, id 'imp:'+cat
  {firm:'w:<town>', stock: Infinity is not JSON so use 1e9, price: landed price including transport and tariff, tariff: cents of it}.
  Exports: materialCost(S, cat, q, local) -> cents per unit; buyMaterials(S, f, p, units) does the paying with stockIn (local share goes to 'farm' or households' firms where sensible, rest to the neighbour, tariff to 'town'), and returns units bought.
  buyImport(S, h, prod, units) -> cents: splits payment between the neighbour and the town's tariff.
- firms.plan(S, D): applies D.A and D.B; computer firms set price, p.make, f.jobs (headcount wanted), f.wage (offer at skill 1), p.ads, investment. Exports forecast helpers for the screen: unitCost(S,f,p), capacity(S,f).
- people.jobs(S, D): firms with more staff than f.jobs lay off; firms with fewer hire by search and matching; quits and job-to-job moves; raises; D hires, fires and poaching. Town uses S.council.jobs and .wage, bank S.bank.jobs and .wage, 'away' jobs have a limited number depending on the cycle.
- firms.produce(S): hours from staff (HOURS x skill x machines; founders add one person's hours), split across p.make; buys materials; adds stock. Anchors, rail, power, build set f.mem.out (units or hours available this month).
- National tax: S.council.national (10%) of taxable pay goes to 'w:away' in people.payday, as pensions and grants come in from there. It is not ours to change. Use it to keep reserves steady.
- people.payday(S): every employer pays gross wages (firm: spend(...,'wages','wage'); town 'wage:public'; bank fromBank 'wage:bank'; away 'wage:away'); income tax straight to 'town' ('tax:income'); benefit for the unemployed; pension from 'w:away'. Sets h.inc (take-home), h.incAvg (slow average). If a firm is short call bank.overdraft(S, f, cents) -> cents lent; still short = unpaid staff, who leave.
- shop.week(S, w): budgets, then choice. Revenue by earn(S, f, h.id, cents, 'sales', 'shop:'+cat), then sales tax from the firm with spend(...,'tax','tax:sales'); stockOut for cost. Also the BILLS (travel, power, faraway). Records p.sold, p.lost (wanted but out of stock), h.spent.
- exchange.session(S, w, orders, D): one call auction a week per listed firm.
- trade.exports(S): consumer goods sent to neighbours (earn(...,'export','export:'+cat)), and anchors' f.mem.out sold at world prices.
- homes.month(S): rent (earn for 'land' as 'sales','rent'), maintenance, rent changes, house sales with mortgages via money.lend, new homes built by firm 'build' using f.mem.out hours plus outside crews. Exports vacant(S), findHome(S, h), vacate(S, h).
- bank.month(S): interest and repayments on every loan, missed payments, defaults, repossession, deposit interest, policy rate. Exports overdraft(S, f, cents), quote(S, who, kind) -> {max, rate}, borrow(S, f, cents), score(S, f).
- council.settle(S): property tax, profit tax, service bills, project payments to 'build', bonds, approval. Exports vote(S, proposal) -> [{seat, yes, why}] for three resident councillors, forecast(S, proposal).
- firms.close(S, D): machine wear, brand and reputation, old stock spoils, failures, new firms. Dividends are in exchange.close.
- exchange.close(S, D): dividends, founders' pay, valuations. Exports list(S, firm, o), value(S, firm), handover(S, holderId) (sells or passes on a leaver's shares).
- people.live(S): ages, births, deaths, school, skills, mood, moving in and out.
- stats.record(S): pushes one plain record to S.stats: gdp (three ways if possible), cpi, infl, unemployment, vacancies, wage, pop, hh, mood, rent, housePrice, imports, exports, townCash, townDebt, moneySupply, gini, shares index, score {A,B,town}.

## Decisions, D
D = { A: Plan, B: Plan, council: {...}, orders: [...] }      every field optional, nothing = carry on as before
Plan = { products: { pid: { price, make, ads, q?, export: { town: price or 0 } } }, new: [{ cat, kind, name, q, style:[3], local, price, make }], drop: [pid],
  pitch: { pid: 0..3 }, jobs: headcount wanted, wage: offer at skill 1, fire: [personId], poach: { person, wage }, plant: cents, borrow: cents, repay: cents,
  research: cents, dividend: cents, founderPay: cents, list: { sell: shares, min: cents }, buyback: cents,
  branch: district id or [ids] to open a shop there, closeBranch: id or [ids] }     firms.branchQuote(S, f, d) -> { ok, why, cost, rent, hours, homes, name } for a screen
council = { tax: {...}, tariff: { town or 'all': rate }, services: { school: level }, benefit, minWage, projects: [{ kind, x, y, d }], laws: [...], repeal: [id], bonds: cents, deal: {...} }  already voted through
orders = [{ who: 'pA'|'pB'|'A'|'B', firm, side: 'buy'|'sell', n, limit, week }]
'pA' and 'pB' are the players' own wallets. 'A' and 'B' are their companies.

## What good looks like
- Books balance to the cent after every step, for hundreds of months, for any decisions, however silly.
- With nobody playing (D = {}), 60 households stay healthy for 10 years: no collapse, no explosion, reserves neither draining nor ballooning,
  unemployment mostly 3 to 9%, inflation mostly 0 to 5% a year, about a 3 to 8% saving rate, firms with small margins, a few failures and new firms.
- Growth comes from jobs plus homes. speed 1 should allow about 60 -> 120 -> 250 -> 500 -> 1,000 households over four years when both companies and the council play well, and much less when they don't. New firms and employers must appear as the town grows.
- A company of one founder is viable from month 1. A good player can reach real profit in 3 to 6 months. Bad play loses money, but recovery is possible.
- Policies have trade-offs that economists would recognise, with delays. docs/REAL.md (being written) has real-world ranges.
