# Places rulebook (for everyone building something you can see, hear or read)

The game: two people who are a couple and live far apart build a small town together. Read PLAN.md first. Each has their own browser and
they are usually on a video call. Sometimes one shares a screen, so nothing may depend on both having the page open. Player ids are 'A' and 'B'.
Names come from ctx.names; never write real names in code. No economy code here: that is engine/ (docs/ENGINE.md), which others are building.

## A place
web/places/<id>.js:  export default { id, name, line, open(root, ctx) { ...; return () => {/* stop timers, sound, listeners */} } }
web/places/<id>.css: every rule starts with .p-<id>, every keyframe with <id>-. Plain JS, CSS, SVG, canvas. No libraries (web/town3d/ alone uses Three.js), no network, no image files.
ctx = { me, other, names, close(), now() use instead of Date.now(), event(type, data) tell the town something happened ('sudoku.won', 'play.performed', with who and how well), sound,
  store: get(key) now, set(key, value), patch(key, fn), on(key, fn) -> off, keys(prefix), remove(key), mine: {get,set,on} only this player can read these,
  live: send(topic, data), on(topic, fn), here() -> who has the page open, onHere(fn) }
Start every key with your id ('cafe:sudoku:2027-01-02'). Values are JSON under 100 KB each. Shared keys can be written by both at once: use patch and make it safe to run twice.
Look at it with:  python3 tools/dev.py shot <id> out.png 1280 640 "js"   (see the top of that file; --two="js" opens the second player)
Set up once with python3 tools/dev.py setup (README.md).

## Look
web/theme.css and web/fonts.css. Flat woodblock travel posters at dusk: big simple shapes, two or three tones each, warm lit windows, deep blue-greens.
Calm, never glaring white, never metallic. No gradients that shine, no blurred shadows, no emoji, no tracked capitals, no monospace, no slogans. Sentence case. Draw with SVG.
Text 17px or more. Fits 1280x640 without scrolling, works at 390x780. Real buttons, keyboard works, visible focus, reduced motion respected.
Extra letters in the fonts: list them in your HANDOFF.md, don't change fonts.css.

## Voice
Warm, dry, specific, funny by being exact. Never cute for its own sake. Never invent memories or facts about the two players. Nothing explicit. No pressure to come back.
The two cats: Judge Chappy (she; dignified, fair) and CR (he; runs CR Holdings, endlessly annoying to her). What they looked like is not known yet: don't describe or draw their
markings as final. Where a cat is drawn, take colours from one object { base, patch, patch2, eyes, nose } so they can be changed in one place.

## Work rules
Edit only your own files. Test pictures go in build/<id>/. One browser at a time: many others are using this computer. Check scripts finish within a minute. Don't install anything,
publish anything, commit anything, or send anything about the players to the internet. Finished means you have looked at it and used it as both players.
