# Real-world checks for the town economy

Checked 2027-01-01. Mostly US data, because it is the most complete; UK where it was easier to open.

## How to read the table
- **Real value** is what the source says. **Accept** is my judgement: wider than the data, because a small town is noisier and need not copy the US.
- **Confidence**
  - High: the number is stated plainly in a source I opened. PDFs and the BLS spreadsheet I read directly; web pages went through an automatic page reader.
  - Medium: opened, but only an abstract, a summary or a large table read by the page reader, or a figure I calculated.
  - Extract: seen only in search results, because the site refused the page. Check before relying on it.
  - Memory: unconfirmed, from memory. No source claimed.
- **How to test.** Drop the first 24 months, run at least 20 random seeds, and compare the pooled average. Do not fail a single run.
- **Small-town noise.** US households average 2.4 people and 1.3 earners (row 1 source). So 60 households is about 145 people and 78 workers, and one job is 1.3 points of unemployment. With true unemployment at 5%, chance alone gives a monthly spread (one standard deviation) of about 2.5 points at 60 households and 0.6 at 1,000. Test rates from about 300 households up.
- **Growth distorts ratios.** Going from 60 to 1,000 households inflates hiring, building and vacancies. Also run a no-growth town of 500 households; most ranges below are meant for that one.

## 1. Checkable facts

| # | Fact | Real value | Accept in game | How to measure (monthly output) | Source | Confidence |
|---|---|---|---|---|---|---|
| **Households** | | | | | | |
| 1 | Grocery share of spending | 7.9% average; 9.5% lowest-income fifth, 6.5% highest (2025). Without pensions, insurance and gifts: 9.3 / 10.0 / 8.1% | Average 8-18%; top fifth below bottom fifth | Groceries / all consumption, by income fifth, 12-month sums | [BLS table 1101](https://www.bls.gov/cex/tables/calendar-year/mean-item-share-average-standard-error/cu-income-quintiles-before-taxes-2025.xlsx) | High |
| 2 | Engel slopes: % change in category per 1% more total spending | Groceries 0.73, utilities 0.54, health 0.64, housing 0.76, transport 1.02, clothing 1.14, eating out 1.15, entertainment 1.21; rent is slightly negative (-0.16) | Groceries 0.4-0.85; eating out, clothes, fun 1.0-1.6 | Slope of log category on log total across households, 12-month sums | Same table, my calculation (lowest against highest fifth) | Medium |
| 3 | Housing share of spending | 33.9%; 42.7% lowest fifth, 30.3% highest | Average 28-40%; bottom exceeds top by 5-20 points | Rent or mortgage interest, upkeep and utilities / consumption | Same table | High |
| 4 | Other shares | Transport 16.5%, health 7.9%, eating out 5.1%, entertainment 5.0%, clothing 2.5% | Within half to double, unless the category does not exist in the game | Category / consumption | Same table | High |
| 5 | Household saving rate | 4.2% of disposable income (Nov 2026) | 2-12% | (Income after tax - consumption) / income after tax, town total | [FRED PSAVERT](https://fred.stlouisfed.org/series/PSAVERT) | High |
| 6 | Saving rises with income | Spending / pre-tax income: 2.09 lowest fifth, 0.74 average, 0.56 highest. Saving rates run from about 0 (bottom) to over 25% (top) | Bottom fifth -20% to +5%; top fifth 15-35% | Saving rate by income fifth, 12-month sums | Ratios: row 1 table. Rates: [Dynan et al. 2004](https://econpapers.repec.org/RePEc:ucp:jpolec:v:112:y:2004:i:2:p:397-444) | Medium / Extract |
| 7 | Average share of a windfall spent within a year (MPC) | Most estimates 0.2-0.6 | 0.2-0.5 | Give every household $100 in a twin run with the same seed; extra consumption over 12 months / 100 | [Carroll et al. 2017](https://www.econ2.jhu.edu/people/ccarroll/papers/cstwMPC/cstwMPC.html) | Medium |
| 8 | MPC by cash held | About 1 for small prizes to low-cash winners; just under 0.5 for large prizes to high-cash winners | Poorest half by liquid wealth 0.4-0.9; richest fifth 0.03-0.45 | As row 7, split by liquid wealth | [Fagereng et al. 2021](https://econpapers.repec.org/RePEc:aea:aejmac:v:13:y:2021:i:4:p:1-54) | Medium |
| 9 | Income inequality (Gini) | US 0.418 (2024) | 0.28-0.45 | Gini of 12-month household income | [FRED, World Bank](https://fred.stlouisfed.org/series/SIPOVGINIUSA) | High |
| 10 | Wealth concentration | Top 1% hold 29.0%, next 9% hold 38.6% (top tenth 67.6%), bottom half 2.5% (Q3 2026) | Top tenth 45-75%; bottom half 1-12% | Net worth including home equity and shares, yearly | FRED [top 1%](https://fred.stlouisfed.org/series/WFRBST01134), [next 9%](https://fred.stlouisfed.org/series/WFRBSN09161), [bottom 50%](https://fred.stlouisfed.org/series/WFRBSB50215) | High |
| **Work** | | | | | | |
| 11 | Labour share of income | 56.8% of GDP (2023), 59.2% in 2019 | 52-70% | (Wages + owners' own pay) / town value added | [FRED, Penn World Table](https://fred.stlouisfed.org/series/LABSHPUSA156NRUG) | High |
| 12 | Unemployment rate | 4.0% (Nov 2026) | Average 3-8%; 12-month average rarely outside 2-12% | Seeking work / (employed + seeking) | [FRED UNRATE](https://fred.stlouisfed.org/series/UNRATE) | High |
| 13 | Monthly job flows | Separations 3.3% of jobs (quits 2.1, layoffs 1.0); hires 3.4% (Oct 2026) | Separations 2-4.5%; hires 2-5% plus job growth; quits exceed layoffs outside recessions | Leavers and starters / jobs | [BLS JOLTS](https://www.bls.gov/news.release/jolts.nr0.htm) | High |
| 14 | Vacancies and the Beveridge curve | Vacancy rate 4.6% US, 2.2% UK; UK has 2.4 unemployed per vacancy, US about 0.9 (my division) | Vacancy rate 1.5-5.5%; unemployed per vacancy 0.7-4; correlation with unemployment below -0.3 | Open posts / (jobs + open posts), against unemployment, 3-month averages | Row 13; [ONS](https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/employmentandemployeetypes/bulletins/jobsandvacanciesintheuk/latest) | High |
| 15 | Okun: unemployment change per 1% output gap | US -0.4 to -0.5; Japan -0.15, Spain -0.85 | -0.2 to -0.7 | Yearly change in unemployment on % change in real output, less trend | [Ball, Leigh, Loungani](https://imf.org/external/np/res/seminars/2012/arc/pdf/BLL.pdf) | High |
| 16 | Pay rarely falls | About 2% of people staying in a job get a base pay cut in a year; about 35% get no change | Cuts up to 5% a year; no change 20-50% | Compare each stayer's base wage with 12 months earlier | [Grigsby et al. 2021](https://econpapers.repec.org/RePEc:aea:aecrev:v:111:y:2021:i:2:p:428-71) | Medium |
| 17 | Wage curve: % pay change per 1% rise in the local unemployment rate | -0.07 after bias correction; -0.1 is the classic figure. Nominal wage growth of 3-4% a year is Memory | -0.03 to -0.2; wage growth 1.5-6% a year | Log new-hire wage on log unemployment rate, lagged 3 months | [Nijkamp & Poot 2005](https://econpapers.repec.org/RePEc:bla:jecsur:v:19:y:2005:i:3:p:421-450) | Medium |
| 18 | Phillips slope | 1 point more unemployment lowers inflation by about 0.34 points | -0.1 to -0.7 | Yearly inflation of locally made services on unemployment | [Hazell et al. 2022](https://eml.berkeley.edu/~enakamura/papers/StateLevelCPIs.pdf) | High |
| 19 | Schooling premium | About 9% more pay per extra year. US degree pays 1.63 times high school; unemployment 2.8% against 4.3% (2025) | 6-13% a year; degree 1.3-1.9 times | Log wage on years of schooling, controlling for age | [World Bank](https://blogs.worldbank.org/en/education/50-years-after-landmark-study-returns-education-remain-strong); [BLS](https://www.bls.gov/emp/tables/unemployment-earnings-education.htm) | Medium |
| **Firms** | | | | | | |
| 20 | Price changes | 9-12% of prices change a month without sales, 19-20% with; a third are cuts; median size 8.5% | 7-20% a month; 25-45% cuts; median size 4-12% | Share of products repriced; size of non-zero changes | [Nakamura & Steinsson 2008](https://business.columbia.edu/sites/default/files-efs/pubfiles/3556/fivefacts.pdf) | High |
| 21 | Gross margin | Listed firms: general retail 33%, grocery 26%, specialist 35%, restaurants 32%, food makers 23%, furniture 30%, all 38%. A 33% margin is a 50% markup on cost | Shops 25-50%; grocers 18-32%; makers 20-45% | (Sales - direct costs) / sales. Direct costs include kitchen staff for cafes | [Damodaran, Jan 2026](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/margin.html) | Medium |
| 22 | Net margin | General retail 5.6%, grocery 1.3%, specialist 5.2%, restaurants 9.4% (big chains), food makers 2.8%, furniture 1.1%. Independent cafes 3-6% is Memory | Median firm 0-10%; grocer 0-4%; 15-40% of firms losing money in any year | Profit after interest and tax / sales, 12-month | Same page | Medium |
| 23 | Price elasticity of one brand | Mean -2.62 over 1,851 estimates | -1.5 to -5 per product; whole category -0.3 to -1.2 (Memory) | Twin run: raise one price 5%, compare units sold over 3 months | [Bijmolt et al. 2005](https://repository.tilburguniversity.edu/items/813834f9-4626-45f8-ad0a-2920a545e089) | Extract |
| 24 | Business survival | Alive after 1 year 79.6%, 2 years 68.8%, 3 years 61.2%, 5 years 50.7%, 10 years 34.2%. Yearly exit: 20% new, 8% at five years, 7% at ten | Year-1 exit 12-28%; exit falls with age; half gone by year 4-8 | Life table by opening month | [BLS](https://www.bls.gov/bdm/us_age_naics_00_table7.txt) | High |
| 25 | Firm size | Over 60% of employer firms have 1-4 staff. Jobs: 4.7% in firms of 1-4, 16% under 20, 43% at 1,000+ | 45-75% of firms with 1-4 staff; largest employer 5-30% of town jobs | Snapshot of staff per firm | [Chicago Fed](https://www.chicagofed.org/publications/chicago-fed-letter/2025/509); [BLS](https://www.bls.gov/web/cewbd/table_f.txt) | Medium |
| **Homes** | | | | | | |
| 26 | Rent / income | Median 31%; owners with a mortgage 21.4% (2024) | Renters 24-36%; owners 14-28% | Median of rent + utilities / gross income | [Census ACS](https://census.gov/newsroom/press-releases/2025/acs-1-year-estimates.html) | High |
| 27 | House price / income | US 5.0 (2024), 4.1 (2019); cheapest big metro 2.8, dearest about 12 | 2.5-6.5 | Median sale price over 12 months / median household income | [Harvard JCHS](https://jchs.harvard.edu/blog/home-prices-surge-five-times-median-income-nearing-historic-highs) | Extract |
| 28 | Empty homes and ownership | Rental vacancy 7.6%, for-sale vacancy 1.2%, ownership 65.5% (Q3 2026) | Rental 4-10%; for sale 0.8-3%; ownership 50-72% | Empty / stock, by type | [Census HVS](https://www.census.gov/housing/hvs/current/index.html) | High |
| **Money** | | | | | | |
| 29 | Mortgage spread | 30-year rate 7.25% against policy range 4.00-4.25%: about 3 points | 1.25-3.5 points | New mortgage rate - policy rate | [Freddie Mac](https://www.freddiemac.com/pmms); [Fed](https://www.federalreserve.gov/monetarypolicy/openmarket.htm) | High |
| 30 | Small-firm loans | Variable term loans 6.8-7.2% in Q3 2026, with the policy ceiling at 3.75-4.00%: about 3 points. Mid-sized banks approve 75% | Spread 2-6 points, rising with risk; approval 55-90% | New loan rate - policy rate; approved / applied | [Kansas City Fed](https://www.kansascityfed.org/documents/20958/Small-Business-Lending-Survey-Kansas-City-Fed-Third-Quarter-2026.pdf) | High |
| 31 | Late loans and losses | Late: mortgages 1.8%, business 1.3%, cards 2.8%. Written off per year: all loans 0.54%, business 0.32%. Peaks 2009-10: mortgages late 11.5%, business losses 1.6%, all losses 3.0% | Late 1-4%; losses 0.2-1% a year; slump up to 12% late, 3% lost | Loans 30+ days late / stock; losses / stock x 12 | Fed [late](https://www.federalreserve.gov/releases/chargeoff/delallsa.htm), [losses](https://www.federalreserve.gov/releases/chargeoff/chgallsa.htm) | Medium |
| 32 | Effect of a 1-point rate rise | Most studies: output falls 0.6-2.2%, lowest after 8-24 months | Output -0.3 to -2.5%; low point at month 6-24, never month 1 | Twin run with a temporary 1-point shock | [Ramey 2016, table 1](https://econweb.ucsd.edu/~vramey/research/Shocks_HOM_Ramey_published_corrected.pdf) | High |
| **Council** | | | | | | |
| 33 | Size of local government | US state + local tax $7,038 a head (2023). English councils spend about GBP 2,290 a head on services (my division; population from memory) | Council spending 8-20% of town income | Council outlays / town income | [Tax Foundation](https://taxfoundation.org/data/all/state/state-local-tax-collections-per-capita/); [gov.uk](https://www.gov.uk/government/statistics/local-authority-revenue-expenditure-and-financing-england-2024-to-2025-final-release/local-authority-revenue-expenditure-and-financing-england-2024-to-2025-first-release) | Medium |
| 34 | Who pays, and for what | England: central grants 54%, council tax 31%, business rates 15%. Spent on education 33%, adult care 19%, police 13% | Outside grant 20-60%, or 0 if the council also keeps income tax; education the largest item | Revenue and spending by line | Same gov.uk page | Medium |
| 35 | Teachers | 15.4 pupils per teacher (elementary 15.1, secondary 16.3); roughly 9-10 teachers per 1,000 people (my estimate) | 13-20 pupils per teacher | Pupils / teachers | [NCES](https://nces.ed.gov/programs/digest/d23/tables/dt23_208.10.asp) | High |
| 36 | Police and doctors | 2.4 officers per 1,000; 3.8 in cities under 10,000. One family doctor per 1,800 people. OECD 3.9 doctors and 9.2 nurses per 1,000 (Extract) | Police 1-4 per 1,000; one family doctor per 1,200-2,500 | Staff / population | [FBI 2018](https://ucr.fbi.gov/crime-in-the-u.s/2018/crime-in-the-u.s.-2018/topic-pages/police-employee-data.pdf); [UK fact sheet](https://assets.publishing.service.gov.uk/media/65324afae839fd000d867273/Fact_sheet_4._New_homes_and_healthcare_facilities.pdf) | High |
| 37 | Fiscal multiplier | National spending 0.6-1; tax changes -2 to -3. Money from outside spent in one region: 1.8 | Locally funded 0.3-1.0; funded by outside grant 1.0-1.8 | Twin run: extra spending of 1% of income; extra income over 24 months / cost | [Ramey 2019](https://www.aeaweb.org/articles?id=10.1257/jep.33.2.89); [Chodorow-Reich 2019](https://econpapers.repec.org/RePEc:aea:aejpol:v:11:y:2019:i:2:p:1-34) | Medium |
| **Trade** | | | | | | |
| 38 | Openness of a small town | Residents of small rural communities make over half their retail purchases in bigger centres | Imports 40-80% of town income, falling as the town grows (range is Memory) | Imports / town income; also exports / income | [USDA ERS article](https://ageconsearch.umn.edu/record/311245) | Extract |
| 39 | Trade and distance | 1% further means 1.14% less trade (median, better methods), 0.89% across all studies; 1.29% between US regions | -0.7 to -1.5 | Log trade on log distance for the three towns, controlling for their size | [Head & Mayer](https://www.cepii.fr/PDF_PUB/wp/2013/wp2013-27.pdf); [Monte et al.](https://www.princeton.edu/~reddings/papers/CMEE.pdf) | High |
| 40 | Switching between home and foreign goods | About -0.76 in the first year, -2 after 7-10 years. Cross-section tariff studies: median -5.03 | Year 1 -0.5 to -1.5; long run -2 to -5 | Twin run: 10% tariff; % change in import volume at 12 and 48 months | [Boehm et al. 2023](https://econpapers.repec.org/RePEc:aea:aecrev:v:113:y:2023:i:4:p:861-905); Head & Mayer | High |
| 41 | Who pays a tariff | A 20% tariff raised importers' cost 18.9%, but shelf prices at two big retailers only 0.7% relative to other goods in the first 18 months | At the border 80-100%; on the shelf 5-60% in year 1 | Price change / tariff, at import and at shop | [Cavallo et al. 2021](https://web.ntpu.edu.tw/~guan/courses/Cavallo-etal21.pdf) | High |
| **Shares** | | | | | | |
| 42 | Volatility of one share | Firm-specific 25% a year, industry 10%, market 12.3%: about 30% together (1962-97, weighted to large firms). Market explains about 17% | 25-60% a year, or 7-17% a month; whole market 10-25% a year | Standard deviation of monthly log returns x 3.46 | [Campbell et al. 2001](https://personal.utdallas.edu/~yexiaoxu/clmx1_44.pdf) | High |
| 43 | Shape of returns (daily S&P 500) | Return on yesterday's return -0.01. Size of move: 0.19 at 1 day, 0.13 at 25, 0.07 at 100. Tail index about 3.3 (Cont's range: 2 to 5) | Returns -0.1 to 0.1; size of move 0.05-0.35 at lag 1, still positive at lag 10; tail index 2-5 | Pool all shares; use trading steps, as monthly data is nearly normal | [Franke & Westerhoff](https://www.uni-bamberg.de/fileadmin/vwl-fiwi/Forschung/BERG/BERG78_Westerhoff.pdf), table A1; [Cont's facts retested](https://arxiv.org/html/2311.07738v2) | High |
| 44 | Share valuation | S&P 500: P/E about 25 (end 2025), about 22 on 2021-25 yields; dividend yield 1.15-1.78%. Long-run P/E near 15-16 is Memory. New listings rise 19.0% on day one (1980-2026), but 30% of them do not rise | P/E 8-30 for firms in profit; yield 1-5%; first-day rise 5-35% on average, with 20-45% flat or down | Price / 12-month earnings; first close / offer price | [Damodaran](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histimpl.html); [Ritter](https://site.warrington.ufl.edu/ritter/files/IPO-Statistics.pdf) | High |
| **Places** | | | | | | |
| 45 | People needed for services (homes at 2.4 each) | Local shop 1,500-5,000 (625-2,080 homes); primary, two classes a year, 2,500-4,000 (1,050-1,660); doctor 2,500-4,000 (1,050-1,660); pharmacy 5,000 (2,080); secondary 7,000-8,000 (2,920-3,330); health centre 9,000-12,000 (3,750-5,000). Hospital 50,000+, university a wide region, bus a matter of density: all Memory | See "Our milestones" below | Population at opening; use rate; cost per user | [UK planning guide](https://basp.basingstoke.gov.uk/content/doclib/1249.pdf) | High |

## 2. What small towns are like

**Export jobs carry the rest.** In economic base theory a town lives on what it sells outside; shops, cafes and schools recycle that income. Two definitions get confused:
- *Total jobs per new job.* Careful US estimates are nearer 1.5 than 2.0 ([Bartik & Sotherland](https://econpapers.repec.org/RePEc:upj:weupjo:19-301)). Their policy brief puts counties near 1.1 (Extract). High-tech can approach 3.
- *Extra local-service jobs per new factory job.* 1.6, with a standard error of 0.26; 2.5 for skilled jobs, 1 for unskilled ([Moretti 2010](https://eml.berkeley.edu/~moretti/multipliers.pdf)). Re-estimates give 0.8 to 1.0 (Extract).

Accept 1.1 to 1.8 total jobs per new export job, building up over one to three years.

**Money leaks.** A dollar arriving in town turns into roughly k = 1 / (1 - c(1 - t)(1 - m)), with c the share spent, t tax leaving town and m the share spent on outside goods. With c = 0.9 and t = 0.25: m = 0.8 gives 1.16, m = 0.6 gives 1.37, m = 0.4 gives 1.68. So replacing imports makes every later dollar work harder, which is a good lesson to show the players. Leaks to book explicitly: imported stock and materials, tax to a higher government, interest and dividends to outside owners, commuters' wages, savings lent elsewhere. Matching inflows: exports, visitors, grants, pensions, outside investment. Over a year, inflows minus outflows must equal the change in the town's outside assets. If it does not, money is being invented.

**Commuting matters.** In the median US county about 27% of residents work outside it and 20% of its workers live outside ([Monte et al.](https://www.princeton.edu/~reddings/papers/CMEE.pdf), High). Commuters give a small town slack that stops wages exploding when one employer expands.

**Company towns.** With two players as the main employers, this is a two-company town. Expect (Memory, qualitative): pay held below productivity when workers have few alternatives, shared fate when the main firm fails, house prices tied to one payroll, and political pressure on the council. Track the largest employer's share of jobs and warn above 30%.

**Boomtowns.** In western US drilling counties income per head rose more than 10% in the boom, then ended about 6% *below* where it would have been without one, with unemployment payments staying up ([authors' summary](https://blogs.lse.ac.uk/usappblog/2016/06/02/resource-booms-leave-regions-worse-off-once-they-fade-out), Medium). Williston, North Dakota went from 12,512 people in 2000 to 29,595 in 2013 (Extract), about 7% a year, and that strained roads, housing and services. Annual growth of 10% is often described as straining a small town and 15% as breaking its services (Memory; I could not find the original).

Usual order of trouble: rents jump, then shops lose staff to the boom employer, wages rise, schools and clinics overfill, the council borrows for pipes and classrooms, and tax arrives a year or two late. Then hiring stops, builders are laid off first, and the town is left with debt and empty homes.

**Our growth is far beyond any of this.** From 60 to 1,000 households in 48 months is 6.0% a month, or doubling every year. Consequences:
- Building is a large share of all jobs, then collapses when growth slows. Use outside building crews for part of it, and taper growth rather than stopping it.
- Newcomers bring savings. Book these as money entering from outside.
- Most firms and workers are always new, so survival, tenure and price-to-income tests only make sense in the no-growth run.
- Council tax lags need. Give it bonds or a per-newcomer grant.

**Our milestones.** 1,000 households is about 2,400 people. By the planning guide that supports a primary school, a doctor and a few shops, not a secondary school (about 3,000 homes), and nowhere near a hospital or university. Three honest fixes: open small versions (a two-room school, a cottage hospital, a college campus); let the three neighbouring towns send pupils, patients and students, which makes them exports; or fund them by outside grant. Without one of these the council will go broke running them, which would be realistic.

## 3. Good models to copy

Parameters marked * were read in the opened paper. Other citations are from memory.

**Skeleton: agent-based and stock-flow consistent.**
- [Caiani et al. 2016](https://business.columbia.edu/sites/default/files-efs/imce-uploads/Joseph_Stiglitz/Agent%20based-stock%20flow.pdf) is the closest full template: households, firms, banks, government and central bank with balance sheets that close, 8,000 households, quarterly.
- [Lengnick 2013](https://legacy.econ.tuwien.ac.at/lva/compeco.se/artikel/jebo_2013_agent_based_macroeconomics_a_baseline_model.pdf) is the simplest monthly one that still produces business cycles, Phillips and Beveridge curves. Start here, then add Caiani's accounts.
- Also Godley & Lavoie, *Monetary Economics* (2007); Assenza, Delli Gatti & Grazzini (2015) for credit-driven slumps; Poledna et al. (2023) for a data-calibrated version.

**Household consumption.**
- Caiani: C = 0.386 x expected income + 0.25 x wealth, per quarter*. Lengnick: C = (money / price level)^0.9, per month, capped at cash held*.
- Recommended: C = a1 x usual income + a2 x max(0, cash - target), with a1 higher for low-cash households and a target of 1-3 months' income. This gives row 8 without extra machinery.
- Check: with a fixed rule, wealth settles at (1 - a1) / a2 periods of income. Household saving then equals growth times wealth, so total saving must be matched by someone's borrowing or by an external surplus.
- Split across categories with Stone-Geary: spend_k = p_k x need_k + b_k x (budget - cost of all needs). This gives row 2. (Stone 1954)

**Product choice.** Logit: share_j = exp(quality_j - a x price_j) / (1 + sum over products). Own elasticity = -a x price_j x (1 - share_j), so set a for about -2.6 at the usual price. Always include an outside option (buy nothing, or buy from the next town), or monopolists can charge anything. (McFadden 1974; Berry 1994) For habit, use Lengnick's search: each household keeps 7 shops, has a 25% chance a month of checking one rival, and switches if it is at least 1% cheaper*.

**Labour matching.**
- Aggregate check: hires = A x U^e x V^(1-e), with e between 0.5 and 0.7* ([Petrongolo & Pissarides 2001](https://personal.lse.ac.uk/petrongo/jel-final.pdf)).
- Agent rule (Lengnick)*: the unemployed visit up to 5 firms a month and take the first offer above their current income; 10% of satisfied workers look at one firm. A firm raises pay by a random 0-1.9% if a post stayed empty last month, and cuts only after 24 months of full staffing. That delay gives row 16 almost for free.

**Firm pricing.**
- Caiani: price = (1 + markup) x expected unit labour cost. Raise the markup a little when stock is below target, lower it when above. Target stock 10% of expected sales; starting markup 0.32*.
- Lengnick: keep price between 1.025 and 1.15 times marginal cost, stock between 0.25 and 1 month of demand, reprice with 75% probability in steps up to 2%*. That reprices too often and too little against row 20. Use about 12% a month and steps near 8%, or a fixed cost of changing price.
- Sanity check: the best markup over marginal cost is 1 / (|elasticity| - 1). At -2.6 that is about 62%; at -4, 33%.

**Bank credit.** Caiani: chance of default = 1 / (1 + exp((cash flow - z x debt service) / debt service)), with z = 3.9 for consumer-goods firms, set so a normal firm has about 1%*. Lend if the expected return, after collateral, is positive; 20-quarter loans. Rate = policy rate + 2 points + expected loss. Lending creates a deposit; losses hit the bank's equity; the bank stops growing its loans when equity falls below about 8% of them.

**Policy rate.** Taylor rule: rate = r* + inflation + 0.5 x (inflation - 2) + 0.5 x output gap*. Smoothed version: 0.85 x last quarter's rate + 0.15 x a rule with an output-gap weight of 1* ([Federal Reserve](https://www.federalreserve.gov/monetarypolicy/policy-rules-and-how-policymakers-use-them.htm)). One small town should not set the region's rate: take most of it from outside, with a town premium.

**Migration.** Chance of choosing town n is proportional to (amenity x real income after rent x chance of a job)^e, compared with the neighbouring towns. e = 3.3* is Monte et al.'s taste parameter for where to live and work. Cap arrivals by empty homes, and move only 1-3% of the gap a month. People chase expected, not actual, wages, so unemployment can persist in a boomtown. (Harris & Todaro 1970)

**Housing.** Bank of England model ([Baptista et al. 2016](https://www.bankofengland.co.uk/-/media/boe/files/working-paper/2016/macroprudential-policy-in-an-agent-based-model-of-the-uk-housing-market.pdf))*:
- Buyers aim for about 4.5 x income, with noise, and more if prices have been rising.
- Chance of buying rather than renting = logistic(yearly rent - yearly owning cost net of expected gain). Renters bid 33% of income.
- Owners sell about every 11 years. Unsold homes have about a 6% chance a month of a price cut.
- Example lending cap: 3.5 x income, with 15% of loans allowed above it.

**Trade.** Gravity with constant elasticity: share bought from town i = (price_i x distance_i^0.43)^(1-s) / sum over towns, s = 4*. That gives the -1.29 distance effect in row 39. For slow adjustment, move actual shares 5-10% of the way to these targets each month, which gives the small first-year response in row 40. Foreign demand for town exports uses the same formula from their side.

**Share trading by mixed investors.** [Franke & Westerhoff](https://www.uni-bamberg.de/fileadmin/vwl-fiwi/Forschung/BERG/BERG78_Westerhoff.pdf), daily*:
- Value buyers' orders = 0.12 x (log value - log price) + noise (0.76). Trend followers' orders = 1.5 x last return + noise (2.09).
- Log price change = 0.01 x (orders weighted by each group's size).
- Value group's share = 1 / (1 + exp(-A)), A = -0.33 + 1.79 x (value share - trend share) + 18.4 x (log price - log value)^2.
- Herding plus the larger trend noise produces quiet and wild spells and fat tails. Switching on past profits did worse in their contest.
- For us: take value from expected dividends / (6-10% required return), run about 20 trading steps a month, and give dividend pensioners slow demand, panickers a loss trigger and gossips a copy rule. Keep some patient value orders in the book always, or thin trading will swamp everything.

## 4. Test order
1. Accounts close every step; the town's outside position explains all money growth.
2. No-growth town of 500 households: rows 5, 12, 13, 20-22, 28, 31.
3. Shock twins (same seed, one change): rows 7, 23, 32, 37, 40, 41. These catch what averages hide.
4. Cross-sections: rows 1-3, 6, 8-10, 24, 25.
5. Growth run last, judged on direction and order of events, not levels.
