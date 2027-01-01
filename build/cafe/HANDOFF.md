# Cafe handoff (2027-01-01, stopped early to save the user's usage)
Works: room with chalkboard (score.js); sudoku.js (unique answers; about 230 sampled puzzles graded and every step checked against the answer, 0 wrong);
sudoku-view.js: together mode, shift/alt notes, typing and two-stage hint seen working as player B with A's page open. Pictures: room.png, sud-play-b.png.
Written but not yet tried on screen: daily, solo, race, finishing a puzzle, score counting, undo/redo, check, saving and resuming, drag select, phone size (390x780).
Not built: Low Water on screen (isle-view.js is a placeholder), its computer opponent, and the 2,000 game balance test. isle.js is a rules draft that has never played a game.

## Low Water rules so far (numbers in K and COST in isle.js are guesses)
- Map of 30 irregular fields, 16 above water. Low ground gives +1 at low tide and nothing at high tide (a wall saves it); high ground is steady. Next tide is shown.
- Each round the sea marks one low shore field and takes it at dusk unless walled; owner salvages goods. Whoever is behind goes first and places the new sandbank.
- Draft two huts each (1,2,2,1). Hut 1 point, hall 3, ship 2, credited deal 1, each of two secret plans (dealt 3, keep 2) 3. Ten rounds, or one more round after someone shows 18.
- Trade: the side giving MORE goods takes a point (first deal each round). CR earns from swaps (3 coins a point) and unfilled ships (2 points); ahead of both, he wins.
- CR's stall: two for one, each price step changes it by one; prices move with what both players do and drift back. Over 8 goods at end of turn goes to CR.
- Plans live in store.mine; each player's client reveals them with its last 'end' action. One-screen mode: host keeps both, press and hold to look.

## Next, in order
1. Try the untested sudoku parts above as both players; fix. In room.js move table art up about 34px: the two buttons cover it.
2. isle-bot.js: value projects (hut, boat hut, hall, wall, ship), find cheapest swaps to pay, make and judge offers by own gain against rival's gain.
   Styles to compare: even, spread, mason, purser, loner, hard, soft.
3. Harness page on build/cafe/run.py (no Node here): 2,000+ games. Measure first player 47 to 53%, comebacks, length, style win shares, CR wins with and without trading. Tune K and COST.
4. isle-view.js: board from geo() polygons, offers, peek at plans, two-minute lesson, solo/two screens/one screen; store keys cafe:isle:game and mine cafe:isle:plans.
5. addScore(ctx, id, 'isle', winner), ctx.event('island.finished', ...), check with shot.py --two at 1280x640 and 390x780.
Run sudoku checks: PY build/cafe/run.py sud.html build/cafe/sud1.js
