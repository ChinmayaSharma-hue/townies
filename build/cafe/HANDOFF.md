# Cafe handoff (2027-01-01)

Files: web/places/cafe.js and cafe.css (the room), web/cafe/room.js (its drawing), score.js (chalkboard), sudoku.js (puzzles, no screen), sudoku-view.js,
isle.js (Low Water rules, no screen), isle-bot.js (computer opponent), isle-view.js (Low Water on screen).

## Works
"Seen" means scripts pressed the real page in two Chrome tabs, one per player, and the pictures were looked at. No two people have played either game yet.

- Room: table art no longer sits under the two buttons. Chalkboard counts daily puzzles, races, Low Water, puzzles solved together and CR's wins.
- Sudoku, seen as both players at 1280x640 and 390x780: daily, solo, together, race, conceding, finishing, undo and redo, check, hint, corner and centre notes,
  drag select, reload and carry on. Fixed on the way: hints, checks and crossed-out numbers were lost in a shared grid; undo could wipe out the other person's newer
  number; two people filling the last two squares at once never finished; conceding showed a nonsense time.
- sudoku.js: 300 puzzles checked against their answer step by step (60 a level), none wrong.
- Low Water, whole games seen: two screens (reload of both tabs in round 4, desktop and phone), one shared screen (the other browser can only watch), solo against
  Judge Chappy and the harbour master (reload in round 3). The lesson was done step by step. Keyboard: one field chosen with Enter.
- A finished game is counted once and told to the town once with both browsers open, including a CR win. Solo games stay off the chalkboard.
- Rules: rules.mjs plays 150 games and checks that wrong, late or repeated moves change nothing.

## Low Water rules now (numbers are K and COST in web/cafe/isle.js)
- 16 of 30 fields are land. High ground gives its good every round. Low ground gives one extra at low tide and nothing at high tide; a wall saves it. Next tide is shown.
- Settling: two huts each in the order 1, 2, 2, 1. Each player starts with 1 driftwood and 1 oats plus one good per hut; the first player also gets 1 salt.
- Each round whoever is behind goes first. From round 2 the sea marks a low shore field and takes it at dusk unless walled (the owner salvages some goods), and the
  player who goes first places a new sandbank.
- Hut: 1 driftwood, 1 oats, +1 salt if not beside your own, +1 slate for every 3 buildings you already have. Hall: 2 slate, 1 oats, 1 honey. Wall: 1 driftwood, 1 slate.
- Points: hut 1, hall 3 in all, ship 4, credit for a deal 1, each secret plan 3 (dealt three, keep two, shown at the end).
- A deal can be offered at any time after settling. The side giving MORE goods takes the credit, first uneven deal of each round only.
- CR's stall: usually 2 for 1; prices move with use and drift back. CR gets 1 point a swap, 1 for each good over 8 at the end of a turn, and 4 for each ship nobody fills.
  If he is ahead of both players at the end, he has won.
- Ten rounds, or one more round after somebody shows 28.

## Balance, measured
`node build/cafe/sim.mjs 6000 seed=40` (18,000 games, about six minutes; 300 instead of 6000 gives a quick look). Computer players only.

| | Even against even | Nobody trades | Mixed styles |
|---|---|---|---|
| First player's share of games a player won (aim 47 to 53%) | 51.9% | 52.6% | 51.4% |
| CR wins | 4.0% | 22.9% | 5.0% |
| Level | 7.2% | 4.7% | 6.6% |
| Winner was behind after round 5 | 44.0% | 39.3% | 44.0% |
| Rounds: 7 / 8 / 9 / 10 | 0 / 10 / 48 / 42% | 0 / 0 / 8 / 92% | 0 / 8 / 44 / 47% |
| Average score, and gap | 36.1, 4.1 | 32.3, 4.6 | 35.7, 4.3 |

- Win share by style: spreads huts 57.3%, soft 51.7%, hard bargainer 51.2%, even 50.3%, halls and walls 48.0%, ships 41.7%. Leaning on ships is still the weakest way to play.
- How often a kept plan came off (even against even): sandbanks not in this sample, all five goods 82%, Open hand 81%, Main street 80%, Friend of the purser 73%,
  High and dry 67%, Good roofs 53%, Two villages 49%, Family business 35%. The computer keeps the two it thinks easiest, so Beachcomber never came up.

## Written but not tested
- The ferryman as an opponent over a whole game (only the lesson and the first screen after it were seen).
- "Finish yesterday's" daily, carrying on after midnight, the double-click that selects every copy of a number, and "Tidy notes" switched off.
- A real touch screen: phone size was checked with pressed buttons and made-up pointer events, not fingers. A whole Low Water game by keyboard alone. Screen readers.
- Two writes landing at the same instant on a real server. Here both tabs share one browser's storage.
- The game with Player names longer than about 12 letters (they are cut with dots in Low Water on a phone).

## Missing or broken
- Nothing known to crash. No sound in the cafe.
- Plans are not equally hard (35% to 82%), and ships are weak as a main strategy.
- In one-screen mode the two players must look away while the other reads plans; the sharing person's screen shows everything.
- Race times are whole seconds, so finishing within the same second is a dead heat and nobody gets the point.

## Next, in order
1. Two people play Low Water once. Ask: is the stall too tempting, do you trade, is ten rounds too long? People will trade less than the computer (10 deals a game), so expect CR to win
   somewhere between 4% and 23%.
2. Even out the plans: make Family business easier and Main street harder, then run sim.mjs and rules.mjs again.
3. Finish the untested list above, then sound for tide, deal and ship.

## How to run its checks
    node build/cafe/rules.mjs                                                        rules, half a minute at most
    node build/cafe/sim.mjs 300                                                      balance; try numbers without editing: target=30 cost.hall=0,2,1,0,1 style=hard,soft
    python3 tools/dev.py run build/cafe/play.py build/cafe/checks/NAME.js            on screen, 1280x640. Add 390 780 for phone size
    python3 tools/dev.py run build/cafe/run.py sud.html build/cafe/sud1.js           sudoku puzzles and hints

NAME is sudoku, isle-two, isle-one, isle-solo, isle-lesson, isle-look (each panel) or isle-edges. They print what they saw and do not say pass or fail: read the output for EXCEPTION,
OVERFLOW and the scores. play.py is used instead of tools/shot.py because a game needs both tabs to take turns. Its pictures go to build/cafe/shots/, which git ignores.
Kept pictures: room, sud-play-b, low-water, low-water-stall, low-water-phone.

## Decisions and why
- Solo games are saved in mine 'cafe:isle:solo', not 'cafe:isle:game', so playing alone cannot wipe out a game the two of you have on the table.
- Deals no longer cost CR a coin. With that rule two players could pass the same good back and forth to drain him for ever.
- The first player's extra salt is there because without it they won 46 to 47%.
- Ships went from 2 to 4 points and CR's stall from 3 coins a point to 1. Before that CR never won a game, traded or not.
- Fields too small to press are never land.
- Hands are open to both players; only the plans are secret. The computer never looks at your plans.
- Events: 'sudoku.finished', 'sudoku.won' (race), 'island.finished' (who, winner 'A', 'B', 'both', 'CR' or 'table' for the computer, points, rounds, deals). Each carries the game's id.
  The first browser to write its name in the game's `told` field sends the event.
