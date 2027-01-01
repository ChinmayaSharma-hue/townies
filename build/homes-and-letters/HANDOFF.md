# Homes and letters: the two houses, post office, library, work station
Files: web/places/house, post, library, work (.js and .css), web/rooms/ (shared helpers), build/house, post, library, work, and this folder.
Everything below was checked on 2027-01-01 in Chrome on a Mac, with the local pretend store, unless it says otherwise.

## Works
Checked by the scripts below as both players, at 1280x640 and at 390x780 with reduced motion, and by looking at the pictures. Reloading kept everything.
- House: dragging, turning, recolouring, undo, small things standing on tables and travelling with them, wallpaper, floor, view, lamps, visiting, seeing the other
  in the room, changes appearing for a visitor, gifts and notes on the step, bringing them in, painting the front, keepsakes (a script inside one does not run),
  arrow keys, Enter and Delete. Dragging was also done by touch (made by the test, not a real phone).
- Post office: drafts, letters that open at once, on a date (in the reader's time zone if their house has recorded it) or on an occasion, "has just come in" on the
  other page, taking an unopened letter back, a full store (words stay, second try posts one letter), leaving mid-letter.
- Library: record, pause, stop, title, listen, jump, take down; refused microphone; full store (nothing half saved, recording stays, "Save a copy" works);
  walking out with an unsaved recording or while recording; books with a bookmark each and notes that open at a page or chapter.
- Work station: one clock worked out from one start time, pause, carry on, stop, rounds; a list each; unfinished things brought over; shared call link, https only;
  rain, train, cafe and fire. Sound levels were measured (about 0.09 RMS, peaks under 0.45 at full volume), not listened to.
- All four open from web/index.html, their way out is not covered, and they clean up after themselves.

## Written but not tested
- A real microphone and a human voice. The tests use Chrome's pretend one that beeps. Nobody has listened to a recording, the chime, the tunes or the background sounds.
- Recordings longer than 8 seconds (cutting 2 MB into pieces and back was tested). About 240 KB of store a minute, so a 5 MB browser store holds roughly 15 to 20 minutes; the half-hour stop was never reached.
- The warning when closing the tab with an unsaved recording (only that it is off once saved). Unplugging a microphone. Remembering where you stopped listening.
- Safari, Firefox, real phones. Safari records mp4, Chrome webm: whether each plays the other's is unknown.
- The online store (not written yet). Two real computers whose clocks differ: the work clock and dated letters trust ctx.now().
- Taking a present back off the step, lists changing at midnight, a 60-item list, the "too long for one envelope" message, throwing a draft away, pulling a margin note out, chapters instead of pages.

## Missing or broken
- Seals are not locks. Envelopes, letters, gifts and margin notes sit in shared keys; the words are only folded up (bits.js fold), and a changed computer clock opens a dated
  letter. The post office and library say so on the page. A real lock needs the server to hold back post:words:ID and library:noteword:* until they may be opened.
- News of a letter, note or recording shows only inside that place. The map shows nothing. post.js exports waiting(store, me, now) -> how many letters can be opened, for the map to use.
- Nothing writes keepsakes yet. The format is at the top of house.js.
- The chime can come up to a minute late in a hidden tab without background sound, because browsers slow hidden tabs.
- ctx.sound is used only to turn music down (duck) while recording, listening or using background sounds. No place asks for music yet.

## Next, in order
1. Record and listen with a real microphone, between Chrome and Safari if one of the two uses it. Listen to the sounds in web/rooms/hum.js.
2. Show waiting letters on the map or in the host's bar with waiting().
3. Online store: don't load library:snd:* when the page opens, fetch each piece when asked (library.js already awaits get). server/town.js allows 20 MB for everything,
   about 80 minutes of recordings with nothing else stored: raise it or give sound its own limit. isFull() in bits.js must recognise the server's "no room" error.
4. Let the server hold back sealed words, then change the line about promises and locks.
5. Keepsakes from the theatre, cafe and exchange.

## How to run its checks
    python3 tools/dev.py run build/homes-and-letters/two.py build/post/t1.py                     1280x640
    python3 tools/dev.py run build/homes-and-letters/two.py build/post/t1.py 390 780 --calm      phone size, reduced motion
Scenarios: build/house/t1.py (wide only), build/house/t2.py, build/post/t1.py, build/library/t1.py, build/work/t1.py, build/homes-and-letters/t1.py (from the main page). One at a time,
up to two minutes each when the computer is busy. The last lines are ALL FINE or PROBLEMS and the folder with the pictures. QuotaExceededError warnings are the full-store tests.
tile.py puts several pictures in one. build/house/sheet.html draws the furniture (sheet0 to sheet2 show an older hammock, poster and note).

## Store keys
P is 'A' or 'B'. The full shapes are at the top of each place's file.
| Key | What | Written by |
|---|---|---|
| house:P:front | colours, and P's time zone (the post office and work station read it) | P |
| house:P:room:ROOM | wallpaper, floor, view, things; ROOM is front, bed or kitchen | P |
| house:P:step | presents waiting outside | both, patch by id |
| house:P:gift:ID | presents brought in | P |
| keepsakes:P:ANYTHING | things won or made elsewhere | any place |
| post:env:ID, post:words:ID | envelope; folded words | sender; both patch the envelope (opened, taken back) |
| post:bell | last letter for each, tells the other page to look again | both, patch |
| mine post:drafts, post:draft:ID | list of drafts; one draft | only that player |
| library:rec:ID, library:snd:ID:N | recording; its pieces | recorder |
| library:book:ID | a book read together | either, patch |
| library:mark:ID:P | how far P has read | P |
| library:note:ID:NOTE, library:noteword:ID:NOTE | margin note; folded words | writer; the reader patches opened |
| library:bell | as post:bell | both, patch |
| mine library:at | where I stopped listening | only that player |
| work:timer | the shared clock | both, patch by timer id |
| work:list:P:DATE | P's list for P's own day | P |
| work:call | the call link | both |
| mine work:sound | sound, volume, chime | only that player |
Live: house:where, work:at. Events: house.gift, house.brought, house.decorated, post.sent, post.opened, library.recorded, library.note, work.started, work.round (each open page sends its own).

## Decisions and why
- Words are written before the envelope, sound before the recording's entry, and a draft is removed last. A failure halfway leaves something to retry, never half a letter.
- One bell key per place, because the store can only listen to keys whose names it knows.
- Ids are made before the first try, so posting, giving or tucking in twice writes the same thing once.
- Opened margin notes stay open if the bookmark moves back.
- The call link is shared, not private as first planned, so either can paste it. It is checked again before it is shown, because the other page could have stored anything.
- The timer has no "time's up" state to save: round and rest come from the start time, so a late page is right at once.
- Lists are open to the other player and the page says so. Nobody is told off for unfinished things.
- An unsaved recording is kept outside the place (loose in library.js), so leaving the library and coming back does not lose it.
