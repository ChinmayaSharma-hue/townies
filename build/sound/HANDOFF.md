# Sound: handoff (stopped early on 2027-01-01 to save usage)

Written in web/sound/: fx.js (instruments, effects, ambience), score.js (theme, tunes, chords, arranging), sound.js (createSound, mixing desk, renderMusic, renderEffect).
How places use it: the comment at the top of sound.js.
- Music, 11: morning market townhall exchange court theatre cafe home train results letters. Other names are in ALSO in score.js (town, hall, library...).
- mood -1..1 steers exchange and results; hour makes market busier. Calling music() again with the same name only updates these.
- Effects: the FX list in fx.js. Ambience, 10: rain wind crowd cafe birds night train fire clock water.
- volume and mute are kept in localStorage under 'our-town-sound'.

NOT CHECKED: nothing has been measured and nobody has listened. No levels, clipping, clicks, loop points, balance, note collisions, chords or repetition
have been tested. Unlocking, hidden tab, headset and mute code has not been tried. TRIM in sound.js (level per piece) is all 1, a placeholder.
NOT MADE: web/sound/listen.html, build/sound/check.py.

Next, in order
1. Load check: see the last line of this file. If it failed, fix that first.
2. build/sound/check.py (Playwright as in tools/shot.py): render every effect and 120 s of each piece; print peak, loudness (kweight in fx.js),
   silence, clicks and frequency bands. Aim: music about -25 LUFS, effects about 7 dB above it, peaks under .9. Then set TRIM and BAND.
3. Print the bars from composer() as chords; list notes a semitone apart held together over .25 s; count repeated bars at periods 1 to 16. Try several salts.
4. Check the loop points of the ten beds.
5. Live test: call everything before a click, then click; mute, suspend and resume, rebuild.
6. listen.html with a button for everything. Also make a one-file copy in build/sound/, because Chrome blocks modules opened from file://.
7. Ask a person to listen first to: cats, crowd, applause, reed, theme in morning.

Load check (loads, composes 150 bars and renders 4 s of each piece, draws each effect; not sound quality): {"errors": [], "faults": 0, "last": "", "pieces": 11, "effects": 62, "beds": 10}
