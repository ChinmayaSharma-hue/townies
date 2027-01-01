# Theatre: where it stands (2027-01-01)
Done and saved:
- web/theatre/plays-1.js, plays-2.js: six finished originals: Accepted with pleasure, F sharp, A good likeness, A vacancy on Tuesday, The matter of the sunbeam, Ballast (two endings).
- web/theatre/classics.js: five scenes: Much Ado 4.1, Macbeth 2.2, Earnest (hand-bag), The Bear (Julius West; about 10 min, long), School for Scandal 3.1.
  build/theatre/check.py <folder of pgNNNN.txt> checks them against Gutenberg and estimates lengths. Its one complaint (Scandal, "single at fifty") is the source's own "of [at]".
- web/theatre/script.js: script format and parser. web/places/theatre.js/.css: plain reader for one screen only: list, next (space), back, the live choice.
Not built: everything else in the brief. No shared state, sounds, sets, off-book, curtain call, review, wall, improvisation or play.performed event yet.
Next, in order:
1. Shared show in ctx.store 'theatre:show' {id, play, parts, mode two/one/solo, stage parts/warm/house/play/call, trail [[step, ms]], picks}. Turn with patch, only if the step is still the
   one you saw, so two presses move one line. Solo reading stays in store.mine.
2. Play screen: words on top like surtitles (near the camera), stage below, prompter in the left wing, sound and light desk in the right. Own lines bright, the other's dimmer, next line shown small.
   Off-book mode: first press gives three words, second the line. Ad-lib effects go through ctx.live.
3. web/theatre/sound.js (WebAudio). Cue ids: clock phraseflat phrasetrue fsharp phrasestop buzz footsteps blackout tick chime coin gavel gasp cloud sunback wind splash creak gull bell owl knock train crack.
   F sharp phrase: D4 A4 B4 D5 E5 then F#5 (flat version about half a semitone low; phrasestop waits before the last note). cloud, sunback and blackout also change the light.
4. web/theatre/sets.js: parlour piano interview bureau court balloon castle church bare. Lights: day lamp dusk dawn gold cold narrow night cloud blackout. Two simple figures, the speaker lit.
5. Foyer with posters (each play has `art`), parts screen with swap and `wear` ticks, warm-up, house lights and three knocks.
6. Curtain call, applause, critic Ottoline Crake (seat behind a pillar: hears nothing, sees the clock, so reviews timing, cues and choices), playbill 'theatre:bill:<id>', notes, wall, event once.
7. Improvisation, neutral open scenes with secrets, cold reads. Macbeth's verse line breaks. Then test with --two and at 390x780.
