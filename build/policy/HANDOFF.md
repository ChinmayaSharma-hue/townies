# Policy (bank, council, world, stats): paused 2027-01-01
Saved: all four files are in engine/ and match build/policy/engine/. The versions they replaced are in build/policy/before-save/.
Last check before saving: 40 months from 60 households and 15 from 300, town building, books balanced every step, no unexplained reserves.
## Works
- Loans, credit scores, rate setter, town projects (including `works`), laws, votes, events, about 70 statistics, yearly town score.
- 240 months of nonsense, reckless and harsh town halls ran without breaking (books checked every 10th month). Worst month 125 ms.
- Rate up one point, 12 seeds: nothing in month 1, output about 0.3 to 1.3% lower by month 24, but the noise is as big as the effect.
  That test used an edit to shop.js (mine, in build/policy only, since overwritten): spending and loanDue read `S.bank.x?.base ?? S.bank.rate`.
  With plain S.bank.rate, output drops in month 1, which REAL.md rules out. The market builder should make this change.
## Half done
- GDP by income and by spending differ whenever the town builds: -8% in the last check, up to 60% in a wild boom. They agreed to 0.01% with
  nobody building. Cause not found. In the small case it is about -$20k a month from month 1, near the `works` payment to the builder ($26k).
- Budget: starting taxes cut to income 8%, sales 5%, property 0.8%, profit 10%, plus refunds when cash sits idle. Measured -6 to +30% a year at 60
  households, +41% in year one then -5 to +11% at 500. The 2% target is NOT met, and staffing was raised afterwards without measuring again.
- Bank earned about 40% a year on capital at 500 households (too much); late loans 0 to 0.4% (REAL.md says 1 to 4%). Later fix not measured.
- County takeover of a broke town is new: a reckless town still ended owing 4.6 times its yearly income.
- Town goals too easy: a town that does not grow at all scores 75, and the pass mark is 70.
## Next, in order
1. Fix the GDP gap (tests/policy-gap.js). 2. Budget and bank again at 60 and 500 (policy-budget.js). 3. Harder goals (policy-mayor.js).
4. Tax, service and benefit tests again on more seeds (policy-shock.js). 5. Never seen working in a full town: hospital, university, second school,
   bus, bond default, repossession, speed at 1,000 households.
Others: people.js should read S.council.quality, not services. New effect name: `credit` (bank branch). `works` lowers mood by 0.5.
