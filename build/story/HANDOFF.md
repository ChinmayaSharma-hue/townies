# Story handoff
No spoilers here. The mystery is in web/story/SPOILERS.md and web/story/chapters.js: don't show those, or the output of `story.test.mjs print`, to the players.

## Works (and how it was checked)
- **Front pages** (web/story/gazette.js, facts.js, gazette-words.js, gazette-small.js). `frontPage(S, mem, { names, extra })` gives the same page for the same month every time. Claude read twelve pages critically and rewrote what was weak; no person has read them yet. pages.mjs plays 5 towns for 48 months: no broken text, nothing twice on one page, 11 to 24 lines a town come back within a year.
- **Gazette screen** (web/story/gazette-view.js, web/places/gazette.js and .css): front, back, all the papers. Seen at 1280x640 and 390x780. two.py plays the real host page with two browsers: same paper in both and after a reload, missed months are printed later from the log.
- **First evening** (web/places/first.js and .css): train, blank sign, two keys, a name both must agree on, a first law. Seen at both sizes; two.py plays it with two players and alone.
- **Story** (web/story/story.js, chapters.js, and story-view.js for the screen, opened from the Gazette): 34 scenes over four years, a private notebook for each, a paper both must sign. story.test.mjs plays 12 whole stories; two.py checks agreeing, disagreeing, a wrong paper and a right one on screen.
- **Residents' lines** (web/story/lines.js): `react`, `press`, `court`, `houseCase`, `questions`, `objections`. The top of the file says what each takes. lines.test.mjs checks missing facts and ordinary ones; samples of `questions` and `objections` were read.

For other screens:
- `show(root, ctx, t)` from gazette-view.js draws month t (left out: the newest) and returns a function that removes it. `await newest(ctx)` gives the newest page as data, for a headline. `await pages(ctx)` lists the months that have a paper.
- `await month(ctx)` from story-view.js moves the story on after a month. `count(ctx)` says how many things wait for me. `open(root, ctx, { back })` shows the story.
- Shared keys: gazette:<t>, gazette:mem, story:state, first:keys, first:names, first:laws, first:law { text, t }, first:done, town:name. Private: story:seen, first:step.

## Written but not tested
- Nothing in the game uses lines.js yet, so its lines have not been seen on a screen. The reactions, court and press lines have been checked for broken text only.
- Story scenes of years two to four were played as data, not looked at on screen. Longer scenes may scroll on a phone.
- Not tried: two real computers, a screen reader, Safari or Firefox.

## Missing or broken
- The host page does not send anybody to `first`. Until it does, the town has no name and the paper is called "The Gazette".
- The host does not show that a scene is waiting. It only moves on when somebody opens the Gazette.
- Years with little going on give thin pages: in two of the five test towns 7 and 12 of 48 pages have fewer than four side stories.
- The story changes nothing in the town's economy, on purpose so far.

## Next, in order
1. web/host.js: after `town.start`, open `first` when `town:name` is missing. Call `month(ctx)` when a month ends, and put `count(ctx)` on the Gazette button.
2. Use lines.js: `questions` and `objections` on the desk and results day, `court` for the exchange's flags, `react` for town:events on the map.
3. Look at every scene of years two to four on a phone.
4. More pieces for quiet towns in gazette-words.js.

## How to run its checks
- `node build/story/pages.mjs check` (without `check` it prints twelve pages to read)
- `node build/story/story.test.mjs` and `node build/story/lines.test.mjs`
- `python3 tools/dev.py run build/story/two.py` plays the host page as two players, about half a minute
- `python3 tools/dev.py run build/story/look.py only=first FOLDER` takes pictures; leave out only= for all. Three are kept in build/story/shots
- `python3 tools/dev.py test build/story/load.js` needs no Node

## Decisions and why
- A page is stored once under gazette:<t> and the first writer wins. Both could work it out, but the story's pieces depend on what had been decided by then.
- The Gazette prints a company's figures only when that company has published them. Monthly books are private (docs/SCREENS.md).
- A sentence whose fact is missing drops out. That is why templates hold no typed digits.
- Month 1 is March, as in web/host.js. facts.js `m` is the month of the game year, `cal` the calendar month.
- At most two scenes wait at a time, so players who come late are not buried.
- The two players are real people: no made-up quotes, habits or feelings for them. Nobody knows the cats' markings, so they are never described.
