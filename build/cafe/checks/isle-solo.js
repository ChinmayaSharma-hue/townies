// Low Water alone against two of the opponents, with a reload in the middle of the first game. These must not reach the chalkboard.
//A -
window.solo = 1; click('Low Water'); await wait(100); click('Play'); await wait(100); return autoplay('even', S => S.round >= 3);
//reload A
//A lw-solo-end
window.solo = 1; click('Low Water'); await wait(100); click('Carry on with'); await wait(100); const r = $('.tag').textContent; return [r, await autoplay('even'), $('.isle-in').innerText, window.events, ctx.store.get('cafe:score')];
//A -
click('Done'); await wait(50); click('The harbour master'); click('Play'); await wait(100); return autoplay('spread');
//A lw-room-after-solo
click('Done'); await wait(50); click('Back to the room'); await wait(50); return $('.board').innerText;
