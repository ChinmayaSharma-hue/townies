# Notes for the play screens

Also read PLACES.md (look, voice, tools) and ENGINE.md (decisions D, order of a month).

- The screens never calculate the economy. They read S, build a Plan, and use the engine's own forecast helpers.
- Other companies' results: show exchange.published(...), never f.hist. Otherwise inside knowledge is free.
- A player must not see the other's plan, products in design, or private figures. Assume both may be looking at one shared screen: anything private sits behind "show my desk".
- Dividends are refused when there is no profit to pay them from. Say why whenever the engine refuses or trims something.
- Court cases for suspicious trading are in S.ex.flags, with the evidence.
- Every number shown can be opened to see where it came from. Money is in cents in the engine, dollars on screen.
- First evening: one product, one price, one button. Each later system appears when the town reaches it (PLAN.md).
