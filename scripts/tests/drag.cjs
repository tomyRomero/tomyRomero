const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive, finger, line } = require('./browser.cjs');

const TABLET = { width: 820, height: 1100 };

const scale = p => p.evaluate(() => {
  const r = document.querySelector('[data-grab]').parentElement.getBoundingClientRect();
  return r.width / innerWidth;
});
const settled = p => p.waitForFunction(() => !document.querySelector('[data-grab]').parentElement.style.willChange);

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
    await p.waitForFunction(() => { const r = document.querySelector('[data-grab]').parentElement.getBoundingClientRect(); return r.width < innerWidth * .85 && r.top > 40; });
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

test('Text that is scrolled scrolls; the bar still pulls the app down', async t => {
  const { p, app } = await phoneApp(t, 'skills');
  await app.evaluate(el => { [...el.querySelectorAll('div')].find(d => d.scrollHeight > d.clientHeight + 100 && getComputedStyle(d).overflowY === 'auto').scrollTop = 200; });
  assert(await finger(p, line(195, 400, 195, 520, 8, 16), 120), 'the page keeps the drag');
  assert.equal(await scale(p), 1);
  await finger(p, line(195, 8, 195, 420, 12, 12));
  await app.waitFor({ state: 'hidden' });
});

test('An app caught on its way home stays open, and Back closes it again', async t => {
  const { p, app } = await phoneApp(t, 'contact');
  await app.locator('[data-home]').tap();
  await p.waitForFunction(() => { const r = document.querySelector('[data-grab]').parentElement.getBoundingClientRect(); return r.width < innerWidth * .9 && location.hash === ''; });
  const caught = await p.evaluate(async () => {
    const el = document.querySelector('[data-grab]').parentElement, r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height * .3;
    const send = (type, y) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] }));
    send('touchstart', y);
    for (let i = 1; i <= 8; i++) { await new Promise(done => setTimeout(done, 12)); send('touchmove', y - i * 60); }
    send('touchend');
    return r.width / innerWidth;
  });
  assert(caught < 1);
  await settled(p);
  assert(await app.isVisible());
  assert.equal(new URL(p.url()).hash, '#contact');
  await p.goBack({ waitUntil: 'commit' });
  await app.waitFor({ state: 'hidden' });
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
