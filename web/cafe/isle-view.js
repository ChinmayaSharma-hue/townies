// Placeholder: the rules are drafted in isle.js, the board on screen is not built yet.
export function island(el, ctx, back) { el.innerHTML = '<div class="sud-wait"><h2>Low Water</h2><p>The board is still being carved.</p><p><button class="btn">Back to the room</button></p></div>'; const b = el.querySelector('button'); b.onclick = back; b.focus(); return () => {}; }
