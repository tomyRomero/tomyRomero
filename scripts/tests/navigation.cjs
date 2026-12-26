const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive } = require('./browser.cjs');

for (const storage of ['deny', 'full']) {
  test(`Pages remain interactive when storage is ${storage === 'deny' ? 'blocked' : 'full'}`, async t => {
    const p = await pageFor(t, { storage });
    // Wait for the mocked weather failure before navigating away. WebKit
    // can otherwise report the interrupted request as an access error.
    const unavailable = p.getByText('Unavailable', { exact: true }).first();
    await p.goto('/mac');
    await p.locator('.mac-window').first().waitFor();
    await unavailable.waitFor();
    await p.goto('/project/Sparks');
    await interactive(p);
    await p.getByRole('button', { name: 'Back to Classic' }).click();
    await p.locator('.mac-window').first().waitFor();
    await unavailable.waitFor();
    // Not saved, the choice still holds from page to page
    await p.getByRole('button', { name: 'Switch to light mode' }).first().click();
    await p.getByRole('link', { name: /^Open My (Mac|iPhone|iPad)$/ }).first().click();
    await p.waitForURL('/mac');
    await p.locator('html[data-theme=light]').waitFor();
    await p.goto('/desk', { waitUntil: 'domcontentloaded' });
    await p.getByRole('button', { name: 'My job' }).waitFor();
    const response = await p.goto('/missing', { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 404);
    await p.getByRole('heading', { name: 'This page isn’t here' }).waitFor();
    await p.getByRole('link', { name: 'Go home' }).waitFor();
  });
}

test('The Classic button still works after Back returns to a shared project', async t => {
  const p = await pageFor(t);
  await p.goto('/project/Sparks');
  await interactive(p);
  const back = p.getByRole('button', { name: 'Back to Classic' });
  await back.click();
  await p.locator('#projects').waitFor();
  await p.goBack({ waitUntil: 'commit' });
  await interactive(p);
  await back.click();
  await p.locator('#projects').waitFor();
});

test('Projects opens a project inside the iPhone, and leads back to where it was', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  const list = p.locator('#m-work'), app = p.getByRole('region', { name: 'Sparks', exact: true }), hash = () => new URL(p.url()).hash;
  const link = list.getByRole('link', { name: 'How I built it: Sparks' });
  const open = async () => {
    await link.press('Enter');
    await app.waitFor();
    assert.equal(hash(), '#Sparks');
  };
  await p.locator('nav [data-app=work]').tap();
  await list.waitFor();
  await open();
  const back = app.getByRole('button', { name: 'Projects' });
  assert(await back.evaluate(el => el === document.activeElement));
  // By its button, and by Back
  for (const leave of [() => back.tap(), () => p.goBack()]) {
    await leave();
    await list.waitFor();
    assert.equal(hash(), '#work');
    assert.equal(await p.evaluate(() => location.pathname), '/mac');
    await p.waitForFunction(el => el === document.activeElement, await link.elementHandle());
    await open();
  }
  // Loaded again it still says where it came from
  await p.reload();
  await back.waitFor();
  // Put away it goes home, past the list
  await p.evaluate(() => document.querySelector('[data-bar]').click());
  await app.waitFor({ state: 'hidden' });
  assert.equal(await list.isVisible(), false);
  assert.equal(hash(), '');
  // From its own icon the way back is Home
  await p.locator('button[data-app="project:Sparks"]').tap();
  await app.getByRole('button', { name: 'Home', exact: true }).and(p.locator('[data-home]')).tap();
  await app.waitFor({ state: 'hidden' });
});

test("Anywhere on a project's card opens it, but for its code, and a new tab gets its page", async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac#work');
  const list = p.locator('#m-work');
  await list.waitFor();
  await interactive(p);
  for (const name of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    const link = list.getByRole('link', { name: `How I built it: ${name}` }), code = list.getByRole('link', { name: `${name} code on GitHub` });
    const on = (item, x, y) => item.evaluate((el, [x, y]) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)?.closest('a')?.getAttribute('aria-label'); }, [x, y]);
    await link.scrollIntoViewIfNeeded();
    assert.equal(await on(code, .5, .5), `${name} code on GitHub`);
    // Its words, and its pictures
    const words = list.getByText(name, { exact: true }).first();
    await words.scrollIntoViewIfNeeded();
    assert.equal(await on(words, .5, .5), `How I built it: ${name}`);
    const picture = link.locator('xpath=../../..').locator('img').last();
    await picture.scrollIntoViewIfNeeded();
    assert.equal(await on(picture, .5, .3), `How I built it: ${name}`);
    const box = await picture.boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height * .3);
    await p.getByRole('region', { name, exact: true }).waitFor();
    await p.goBack();
    await list.waitFor();
    // With a key held it is left to the browser
    const left = await link.evaluate(el => new Promise(done => {
      addEventListener('click', e => { done(!e.defaultPrevented); e.preventDefault(); }, { once: true });
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }));
    }));
    assert(left);
    assert.equal(await link.getAttribute('href'), `/project/${name}`);
  }
});

test('Photos opens a project inside the iPhone, and Back leads to the photo', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac#photos');
  const photos = p.locator('#m-photos'), app = p.getByRole('region', { name: 'ArtifyMe', exact: true });
  await photos.waitFor();
  await interactive(p);
  await photos.getByRole('button', { name: /^ArtifyMe/ }).first().tap();
  await photos.locator('button[data-src]').first().tap();
  const how = photos.getByRole('button', { name: 'How I built it' });
  await how.press('Enter');
  await app.waitFor();
  assert.equal(new URL(p.url()).pathname, '/mac');
  await app.getByRole('button', { name: 'Photos' }).tap();
  await photos.getByText(/1 of 14$/).waitFor();
  assert(await how.evaluate(el => el === document.activeElement));
});

test('Old addresses still arrive', async t => {
  for (const [from, to] of [
    ['/classic', '/'], ['/classic/project/Sparks', '/project/Sparks'], ['/?app=projects', '/mac'], ['/#about', '/mac#about'], ['/#work', '/mac#work'],
  ]) {
    const p = await pageFor(t);
    await p.goto(from);
    await p.waitForURL(url => url.pathname + url.hash === to);
  }
});

test('The Classic button works after an old address opened the Mac', async t => {
  const p = await pageFor(t);
  await p.goto('/#about');
  await p.waitForURL('/mac#about');
  await p.getByRole('button', { name: 'Classic' }).click();
  await p.waitForURL(url => url.pathname === '/' && !url.hash);
  await p.locator('#projects').waitFor();
});

test('Help opens the icon credits and closes the menu', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await interactive(p);
  await p.getByRole('button', { name: 'Help', exact: true }).click();
  const link = p.getByRole('link', { name: /Icon credits/ });
  const popup = p.waitForEvent('popup');
  await link.click();
  const credits = await popup;
  await credits.waitForLoadState();
  assert.match(await credits.locator('body').innerText(), /WhiteSur/);
  await credits.close();
  await link.waitFor({ state: 'hidden' });
});
