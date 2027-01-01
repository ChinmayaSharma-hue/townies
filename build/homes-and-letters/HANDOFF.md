# homes-and-letters: stopped early at 17:40, 2027-01-01 (usage limit, asked to stop)
State of the four places
- house: written in full (web/places/house.js, .css), loads with no console errors. Barely tested, see below.
- post, library, work: NOT started. No files exist, so web/dev.html?place=post (or library, work) fails.
Shared files (web/rooms): things.js = 103 pieces (90 for the cupboards, 13 that can only be given), 9 wallpapers, 6 floors, 16 colours. views.js = sky by real hour, 6 window views. bits.js = h(), sheet() dialog, say(), dates, fold/unfold, keeper(), pluck() notes.
Checked: street as both players (build/house/street.png, street-b.png; only the first was looked at). Furniture sheets 0-2 looked at; hammock, poster lettering and "A note" changed afterwards, not looked at again.
Ran without errors but not looked at: own room with Arrange open (build/house/room.png).
Never run: dragging, turning, recolouring, undo, small things standing on tables, saving, visiting, presence in a room, leaving a gift, bringing it in, painting the front, keepsakes, tunes, 390x780, --calm, --ahead, keyboard.
Seen: headings on the street sit tight under the pavement.
Keepsakes format is documented at the top of house.js. Nothing writes keepsakes yet, as far as I know.
Not enforceable with the present store: shared keys can be read by both, so "only they can bring it in" and hidden notes are only page rules. fold() is a disguise, not a lock.
Sealed letters need the same: a real lock needs the server to hold back post:words:ID until the date or opening. Changing the computer clock defeats dates.
Next, in order
1. Look at room.png; test the house as both players (list above); fix.
2. post: planned keys post:env:ID (envelope), post:words:ID (folded words, fetched with await only on opening), post:bell (patched so the other page re-lists), drafts in store.mine.
3. library: MediaRecorder opus about 24 kbps, 90 KB base64 chunks in own keys. Trim silence by pausing the recorder, with about 0.5 s delay before it so first words survive. Estimate, not measured: 10 min is about 1.8 MB, 2.4 MB as base64.
   Real store should not preload sound chunks. Reading together: note words in separate keys, opened when the other's page mark reaches them. LibriVox titles: none checked yet.
4. work: timer worked out from one start time in work:timer, lists work:list:P:DATE, call link in store.mine (https only), WebAudio rain/train/cafe/fire.
Note: run one browser at a time. I broke that once, with three at once for the furniture sheets.
