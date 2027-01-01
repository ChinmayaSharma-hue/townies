// Low Water on two screens: a whole game through the buttons, with a reload of each tab in the middle. The chalkboard must count it once.
//A -
click('Low Water'); await wait(100); click('Two screens'); await wait(100); window.half = autoplay('even', S => S.round >= 4); return $('.isle-in h3').textContent;
//B lw-two-b4
click('Low Water'); await wait(100); click('Carry on'); await wait(100); return autoplay('hard', S => S.round >= 4);
//A lw-two-a4
return window.half;
//reload A
//reload B
//A -
click('Low Water'); await wait(100); const t = $('.sud-cards p').textContent; click('Carry on'); await wait(150); window.rest = autoplay('even'); return [t, $('.tag').textContent];
//B lw-two-b-end
click('Low Water'); await wait(100); click('Carry on'); await wait(100); return [await autoplay('hard'), $('.isle-in').innerText, window.events];
//A lw-two-a-end
return [await window.rest, window.events];
//A lw-two-board
click('Done'); await wait(50); click('Back to the room'); await wait(100); return [$('.board').innerText, ctx.store.get('cafe:score').isle];
//B -
click('Done'); await wait(50); click('Back to the room'); await wait(100); return [$('.board').innerText, game().told];
