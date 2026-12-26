const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, finger, line } = require('./browser.cjs');

// The hoop, once the ball is there to be played with
async function pickUp(p, path = '/desk') {
  await p.addInitScript(() => {
    const ask = window.requestAnimationFrame;
    window.requestAnimationFrame = f => { window.lastFrame = performance.now(); return ask.call(window, f); };
  });
  await p.goto(path);
  const desk = p.locator('[data-shape]'), court = desk.getByRole('region', { name: 'Shoot hoops', includeHidden: true });
  await desk.locator('[data-thing=ball]').press('Enter');
  await ready(court);
  const box = await court.locator('canvas').boundingBox();
  return { desk, court, box, ball: [box.x + box.width / 2, box.y + box.height * .8] };
}
const ready = court => court.locator('[data-how][data-on]').waitFor({ state: 'attached' });
// Nothing moves: the ball is back, the net hangs still, and no frame is drawn
const still = p => p.waitForFunction(() => performance.now() - window.lastFrame > 200, null, { polling: 60, timeout: 10000 });
// What it says after a shot
async function shot(p, court, shoot) {
  const said = court.getByRole('status');
  await still(p);
  await shoot();
  // It is emptied as the ball leaves, so that the same words are read out again
  await p.waitForFunction(el => el.textContent, await said.elementHandle());
  return said.textContent();
}

for (const [device, viewport] of [['phone', { width: 390, height: 664 }], ['small phone', { width: 320, height: 568 }], ['phone on its side', { width: 844, height: 390 }], ['tablet', { width: 820, height: 1100 }]]) {
  test(`On a ${device} the ball is flicked at the hoop, and counted`, async t => {
    const p = await pageFor(t, { phone: true, motion: true, viewport });
    const { court, ball: [x, y] } = await pickUp(p);
    const flick = dx => () => finger(p, line(x, y, x + dx, y - 150, 6, 11));
    assert.equal(await shot(p, court, flick(0)), 'In. 1 in a row');
    assert.equal(await shot(p, court, flick(5)), 'In. 2 in a row');
    assert.equal(await p.evaluate(() => localStorage.getItem('hoop-best')), '2');   // the iPhone speaks of it
    assert.equal(await shot(p, court, flick(110)), 'Missed');
  });
}

test('The wall goes dark and light with the rest while the game is on', async t => {
  const p = await pageFor(t, { phone: true });
  const { court } = await pickUp(p);
  const wall = () => court.locator('canvas').evaluate(el => [...el.getContext('2d').getImageData(6, el.height * .4, 1, 1).data].slice(0, 3));
  const light = ([r, g, b]) => r + g + b;
  await still(p);
  const evening = await wall();
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  await still(p);
  const day = await wall();
  assert(light(evening) < 300 && light(day) > 400, `${evening} then ${day}`);
});

test('On a phone the ball is pulled down to put it back, and a short pull keeps the game', async t => {
  const p = await pageFor(t, { phone: true, motion: true, viewport: { width: 390, height: 664 } });
  const { desk, court, ball: [x, y] } = await pickUp(p);
  // After three in a row the ball stands somewhere else, and comes back there
  for (let i = 1; i < 4; i++) assert.equal(await shot(p, court, () => finger(p, line(x, y, x, y - 150, 6, 11))), `In. ${i} in a row`);
  await still(p);
  await finger(p, line(x, y - 200, x + 4, y - 150, 5, 16), 150);
  await p.locator('[data-held=ball][data-game=court]').waitFor();
  await still(p);
  await finger(p, line(x, y - 300, x + 8, y - 80, 9, 16));
  await p.locator('[data-shape]:not([data-held], [data-game])').waitFor();
  await p.waitForFunction(el => document.activeElement === el, await desk.locator('[data-thing=ball]').elementHandle());
  assert(await court.evaluate(el => el.inert && getComputedStyle(el).visibility === 'hidden'));
});

for (const path of ['/desk', '/mac?app=desk']) {
  test(`On a computer the ball is pulled back and let go, or shot from the keyboard, at ${path}`, async t => {
    const p = await pageFor(t, { motion: true });
    const { desk, court, box, ball: [x, y] } = await pickUp(p, path);
    const most = Math.max(130, Math.min(320, Math.min(box.width, box.height) * .36));
    const pull = (dx, dy = most / 2) => async () => {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + dx, y + dy, { steps: 4 });
      await p.mouse.up();
    };
    assert.equal(await shot(p, court, pull(0)), 'In. 1 in a row');
    // A mouse can flick it too. The page keeps the time, or a slow computer makes it a slow flick.
    assert.equal(await shot(p, court, () => court.locator('canvas').evaluate((el, path) => {
      const send = (type, [clientX, clientY]) => el.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerType: 'mouse', buttons: 1, bubbles: true }));
      const from = performance.now();
      send('pointerdown', path[0]);
      path.forEach((at, i) => { while (performance.now() - from < i * 14); send('pointermove', at); });
      send('pointerup', path.at(-1));
    }, line(x, y, x, y - 150, 6))), 'In. 2 in a row');
    for (let i = 0; i < 2; i++) assert.equal(await shot(p, court, pull(-most / 2)), 'Missed');
    // Let go over the wallpaper, it does not clear the Mac's windows away
    assert.deepEqual(await court.locator('canvas').boundingBox(), box);

    // Held for as long as it takes to be strong enough, by the game's own clock: a
    // frame counts for 34 ms at most, so a slow computer holds it for longer.
    const space = async () => {
      await p.keyboard.down(' ');
      await p.evaluate(() => new Promise(done => {
        let held = 0, last = performance.now();
        const tick = now => { held += Math.min(34, Math.max(0, now - last)); last = now; if (held < 420) requestAnimationFrame(tick); else done(); };
        requestAnimationFrame(tick);
      }));
      await p.keyboard.up(' ');
    };
    assert.match(await shot(p, court, space), /^In\. /);
    assert.equal(await shot(p, court, async () => {
      await p.keyboard.down('ArrowRight');
      await p.waitForTimeout(1300);
      await p.keyboard.up('ArrowRight');
      await space();
    }), 'Missed');

    // On the way back, Space is the button's
    await desk.getByRole('button', { name: 'Back to My Desk' }).focus();
    await p.keyboard.press(' ');
    await p.locator('[data-shape]:not([data-held])').waitFor();
  });
}

test('The game is there at once with less motion, and on a page that is loaded again', async t => {
  const p = await pageFor(t);
  const { court } = await pickUp(p);
  assert.equal(await p.locator('[data-game]').getAttribute('data-game'), 'court');
  await p.reload();
  await ready(court);
  await p.keyboard.press('Escape');
  await p.locator('[data-shape]:not([data-held], [data-game])').waitFor();
});

test('A hoop that could not load puts the ball back, and is tried again', async t => {
  const p = await pageFor(t);
  const lost = route => route.abort();
  await p.route('**/desk/hoop-*', lost);
  await p.goto('/desk');
  const ball = p.locator('[data-thing=ball]');
  await ball.press('Enter');
  await p.waitForFunction(el => document.activeElement === el && !el.inert, await ball.elementHandle());
  await p.unroute('**/desk/hoop-*', lost);
  await ball.press('Enter');
  await ready(p.getByRole('region', { name: 'Shoot hoops' }));
});
