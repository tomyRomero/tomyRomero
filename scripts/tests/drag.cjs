const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DESK, pageFor, interactive, finger, line } = require('./browser.cjs');

const TABLET = { width: 820, height: 1100 };

// A finger along the middle, up from the bar at the bottom
const up = (p, far, steps = 10, ms = 14, rest = 0) => {
  const { width, height } = p.viewportSize();
  return finger(p, line(width / 2, height - 8, width / 2, height - 8 - far, steps, ms), rest);
};
const scale = p => p.evaluate(() => {
  const r = document.querySelector('[data-bar]').parentElement.querySelector(':scope > :has(> section)').getBoundingClientRect();
  return r.width / innerWidth;
});
const settled = p => p.waitForFunction(() => !document.querySelector('[data-bar]').parentElement.querySelector(':scope > :has(> section)').style.willChange);

async function phoneApp(t, id = 'about', options = {}) {
  const p = await pageFor(t, { phone: true, motion: true, ...options });
  await p.goto('/mac');
  await interactive(p);
  const icon = p.locator(`button[data-app="${id}"]`), app = p.locator(`[id="m-${id}"]`);
  const open = async () => { await icon.tap(); await app.waitFor(); await settled(p); };
  await open();
  return { p, icon, app, open };
}

for (const [device, viewport] of [['phone', { width: 390, height: 760 }], ['tablet', TABLET]]) {
  test(`On a ${device} an app follows a drag down, goes home, and its icon has the focus`, async t => {
    const { p, icon, app, open } = await phoneApp(t, 'about', { viewport });
    const x = viewport.width / 2, far = viewport.height * .45;
    assert.equal(new URL(p.url()).hash, '#about');

    // Held half way down, it is under the finger and smaller, and home shows behind it
    const drag = finger(p, line(x, 14, x, 14 + far, 12, 16), 500);
    await p.waitForFunction(() => { const r = document.querySelector('[data-bar]').parentElement.querySelector(':scope > :has(> section)').getBoundingClientRect(); return r.width < innerWidth * .85 && r.top > 40; });
    await drag;
    await app.waitFor({ state: 'hidden' });
    assert.equal(new URL(p.url()).hash, '');
    await p.waitForFunction(el => document.activeElement === el, await icon.elementHandle());
    assert.equal(await p.locator('[data-art]').evaluateAll(all => all.filter(el => getComputedStyle(el).visibility === 'hidden').length), 0);

    // A short pull springs back, a short flick goes home
    await open();
    await finger(p, line(x, 14, x, 64, 6, 16), 160);
    await settled(p);
    assert.equal(await scale(p), 1);
    assert.equal(new URL(p.url()).hash, '#about');
    await finger(p, line(x, 14, x, 90, 5, 9));
    await app.waitFor({ state: 'hidden' });
    assert.equal(new URL(p.url()).hash, '');
  });
}

for (const [device, viewport] of [['phone', { width: 402, height: 714 }], ['tablet', TABLET]]) {
  test(`On a ${device} the home bar shows, and an app swiped up by it goes home`, async t => {
    const { p, app, open } = await phoneApp(t, 'skills', { viewport });
    const bar = p.locator('[data-bar]');
    // At rest, not in the nudge that goes with the hint
    const seen = await bar.locator('i').evaluate(el => { el.getAnimations().forEach(a => a.finish()); const r = el.getBoundingClientRect(); return { width: r.width, below: innerHeight - r.bottom, on: !!document.elementFromPoint(r.x + r.width / 2, r.y)?.closest('[data-bar]') }; });
    assert.deepEqual(seen, { width: 134, below: 7, on: true });
    // Held on its way, it has left the bottom edge and got smaller
    const swipe = up(p, viewport.height * .4, 12, 16, 400);
    await p.waitForFunction(() => { const r = document.querySelector('[data-bar]').parentElement.querySelector(':scope > :has(> section)').getBoundingClientRect(); return r.width < innerWidth * .85 && r.bottom < innerHeight * .8; });
    await swipe;
    await app.waitFor({ state: 'hidden' });
    assert.equal(new URL(p.url()).hash, '');
    // A small one springs back, and a flick is enough
    await open();
    await up(p, 40, 6, 16, 160);
    await settled(p);
    assert.equal(await scale(p), 1);
    await up(p, 80, 5, 9);
    await app.waitFor({ state: 'hidden' });
    assert(await bar.isVisible(), 'the bar stays on the home screen');
  });
}

for (const from of ['/desk', '/']) test(`The home screen swiped up goes back to ${from}`, async t => {
  const p = await pageFor(t, { phone: true, motion: true, viewport: { width: 402, height: 714 } });
  const phone = p.locator('[data-bar]').locator('xpath=..'), box = () => phone.boundingBox();
  await p.goto('/');
  await interactive(p);
  if (from === '/') await p.getByRole('link', { name: 'Open My iPhone' }).first().tap();
  else {
    await p.getByRole('link', { name: 'Open My Desk' }).tap();
    await p.waitForURL('/desk');
    await p.locator(`${DESK} [data-thing=iphone]`).press('Enter');
  }
  await p.waitForURL('/mac');
  await phone.waitFor();
  const full = () => p.waitForFunction(() => {
    const r = document.querySelector('[data-bar]').parentElement.getBoundingClientRect();
    return r.x === 0 && r.y === 0 && r.width === innerWidth && !document.querySelector('[data-over]') && !document.querySelector('[class*="home_mac__"]').getAnimations().length;
  });
  await full();

  // A small swipe leaves it where it was
  await up(p, 40, 6, 16, 160);
  await full();
  assert.equal(new URL(p.url()).pathname, '/mac');
  // A finger that goes up and down on a button of the dock opens nothing
  const swipe = up(p, 280, 12, 16, 300);
  await p.waitForFunction(() => { const r = document.querySelector('[data-bar]').parentElement.getBoundingClientRect(); return r.width < innerWidth * .85 && r.bottom < innerHeight * .85; });
  await swipe;
  await p.waitForURL(url => url.pathname === from);
  // It lands in its place, much smaller
  await p.waitForFunction(() => !document.querySelector('[data-over]') && !document.querySelector('[class*="home_mac__"]').getAnimations().length);
  if (from === '/desk') {
    const iphone = p.locator(`${DESK} [data-thing=iphone]`);
    assert.equal(await iphone.evaluate(el => getComputedStyle(el).visibility), 'visible');
    await p.waitForFunction(el => document.activeElement === el, await iphone.elementHandle());
    // And it opens again
    await iphone.press('Enter');
    await p.waitForURL('/mac');
    await full();
  } else assert((await box()).width < 402 * .95);
});

test('With less motion the home screen swiped up goes back, at once', async t => {
  const p = await pageFor(t, { phone: true, viewport: { width: 402, height: 714 } });
  await p.goto('/');
  await interactive(p);
  await p.getByRole('link', { name: 'Open My iPhone' }).first().tap();
  await p.waitForURL('/mac');
  await p.locator('[data-bar]').waitFor();
  await up(p, 200);
  await p.waitForURL(url => url.pathname === '/');
});

for (const motion of [false, true]) test(`Opened from the desk, the iPhone goes back to it ${motion ? 'after it was turned' : 'with less motion'}`, async t => {
  const p = await pageFor(t, { phone: true, motion, viewport: { width: 402, height: 714 } });
  await p.goto('/desk');
  await interactive(p);
  await p.locator(`${DESK} [data-thing=iphone]`).press('Enter');
  await p.waitForURL('/mac');
  await p.locator('[data-bar]').waitFor();
  await p.waitForTimeout(700);
  if (motion) { await p.setViewportSize({ width: 780, height: 360 }); await p.waitForTimeout(500); }
  await up(p, 200);
  await p.waitForURL(url => url.pathname !== '/mac');
  assert.equal(new URL(p.url()).pathname, '/desk');
});

test('Text that is scrolled scrolls; the strip at the top still pulls the app down', async t => {
  const { p, app } = await phoneApp(t, 'skills');
  await app.evaluate(el => { [...el.querySelectorAll('div')].find(d => d.scrollHeight > d.clientHeight + 100 && getComputedStyle(d).overflowY === 'auto').scrollTop = 200; });
  assert(await finger(p, line(195, 400, 195, 520, 8, 16), 120), 'the page keeps the drag');
  assert.equal(await scale(p), 1);
  await finger(p, line(195, 8, 195, 420, 12, 12));
  await app.waitFor({ state: 'hidden' });
});

// A finger that stops an app on its way home and throws it back up. How small it was
const caught = p => p.evaluate(async () => {
  const el = document.querySelector('[data-bar]').parentElement.querySelector(':scope > :has(> section)'), r = el.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height * .3;
  const send = (type, y) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] }));
  send('touchstart', y);
  for (let i = 1; i <= 8; i++) { await new Promise(done => setTimeout(done, 12)); send('touchmove', y - i * 60); }
  send('touchend');
  return r.width / innerWidth;
});

test('An app caught on its way home stays open, and Back closes it again', async t => {
  const { p, app } = await phoneApp(t, 'contact');
  await app.locator('[data-home]').tap();
  await p.waitForFunction(() => { const r = document.querySelector('[data-bar]').parentElement.querySelector(':scope > :has(> section)').getBoundingClientRect(); return r.width < innerWidth * .9 && location.hash === ''; });
  assert(await caught(p) < 1);
  await settled(p);
  assert(await app.isVisible());
  assert.equal(new URL(p.url()).hash, '#contact');
  await p.goBack({ waitUntil: 'commit' });
  await app.waitFor({ state: 'hidden' });
});

test('A project opened from Projects is swiped home past it, and caught on its way it still leads back there', async t => {
  const { p, app: list } = await phoneApp(t, 'work');
  const app = p.getByRole('region', { name: 'Sparks', exact: true }), hash = () => new URL(p.url()).hash;
  const inside = async () => {
    await list.getByRole('link', { name: 'How I built it: Sparks' }).press('Enter');
    await app.waitFor();
    await p.waitForTimeout(400);   // it has slid in
  };
  await inside();
  await p.evaluate(() => document.querySelector('[data-bar]').click());
  await p.waitForFunction(() => { const r = document.querySelector('[data-bar]').parentElement.querySelector(':scope > :has(> section)').getBoundingClientRect(); return r.width < innerWidth * .9 && location.hash === ''; });
  await caught(p);
  await settled(p);
  assert.equal(hash(), '#Sparks');
  await p.goBack({ waitUntil: 'commit' });
  await list.waitFor();
  assert.equal(hash(), '#work');
  await inside();
  await up(p, 300);
  await app.waitFor({ state: 'hidden' });
  assert(!await list.isVisible());
  assert.equal(hash(), '');
});

test('The next app opens before the last one has landed', async t => {
  const { p, app } = await phoneApp(t, 'work');
  await app.locator('[data-home]').tap();
  await p.waitForFunction(() => location.hash === '');
  // As soon as the icon shows again, with the last app still on its way
  const icon = p.locator('button[data-app=photos]');
  await p.waitForFunction(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, await icon.elementHandle());
  assert(await app.isVisible());
  await icon.tap({ force: true });
  await p.locator('#m-photos').waitFor();
  await settled(p);
  assert.equal(await scale(p), 1);
  assert.equal(new URL(p.url()).hash, '#photos');
  assert(!await app.isVisible());
});

test('With less motion a drag down still goes home, at once', async t => {
  const { p, app } = await phoneApp(t, 'experience', { motion: false });
  await finger(p, line(195, 14, 195, 400, 8, 12));
  await app.waitFor({ state: 'hidden' });
  assert.equal(new URL(p.url()).hash, '');
});

test('A second tap on an icon as its app opens leaves the app open', async t => {
  const p = await pageFor(t, { phone: true, motion: true });
  await p.goto('/mac');
  await interactive(p);
  const { x, y, width, height } = await p.locator('button[data-app=skills]').boundingBox(), at = [x + width / 2, y + height / 2];
  await p.touchscreen.tap(...at);
  await p.waitForTimeout(90);
  await p.touchscreen.tap(...at);
  await settled(p);
  assert.equal(await scale(p), 1);
  assert.equal(new URL(p.url()).hash, '#skills');
});

test('An address that means nothing shows the home screen', async t => {
  for (const hash of ['#100%', '#nothing']) {
    const p = await pageFor(t, { phone: true });
    await p.goto(`/mac${hash}`);
    await interactive(p);
    await p.locator('button[data-app=skills]').tap({ trial: true });
  }
});

test('An app that could not load leaves the page standing, and is tried again the next time it opens', async t => {
  const p = await pageFor(t, { phone: true });
  let lost = false;
  await p.route('**/_next/static/chunks/**', route => (lost ? route.abort() : route.fallback()));
  await p.goto('/mac');
  const icon = p.locator('button[data-app=desk]'), app = p.locator('#m-desk');
  await interactive(p);
  lost = true;
  await p.waitForTimeout(2000);   // it is asked for ahead of time, too
  await icon.tap();
  await p.waitForFunction(() => location.hash === '#desk');
  await p.waitForTimeout(300);
  assert.equal(await app.locator('[data-thing]').count(), 0);
  lost = false;
  await p.goBack();
  await icon.tap();
  await app.locator('[data-thing=ball]').waitFor();
});
