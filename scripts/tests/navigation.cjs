const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive, tab } = require('./browser.cjs');

test('Classic follows the visible cards in keyboard order across resizes', async t => {
  const p = await pageFor(t);
  await p.goto('/classic');
  await interactive(p);
  const cards = p.locator('#about');
  const role = cards.locator('a[href="#experience"]');
  const photos = cards.getByRole('button', { name: /^Open photo gallery/ });
  const weather = cards.getByRole('button', { name: /Switch weather/ });
  for (const width of [1280, 390, 900]) {
    await p.setViewportSize({ width, height: 900 });
    const order = width === 390 ? [role, photos, weather] : [photos, weather, role];
    // The media query changes after resize. Wait for Classic to move the role link.
    await role.or(photos).first().and(order[0]).waitFor();
    await cards.getByRole('link', { name: 'LinkedIn' }).focus();
    for (const card of order) {
      await p.keyboard.press(tab);
      assert(await card.evaluate(el => document.activeElement === el), `Expected Tab to focus ${card} at ${width}px`);
    }
  }
});

for (const storage of ['deny', 'full']) {
  test(`Pages remain interactive when storage is ${storage === 'deny' ? 'blocked' : 'full'}`, async t => {
    const p = await pageFor(t, { storage });
    // Wait for the mocked weather failure before navigating away. WebKit
    // can otherwise report the interrupted request as an access error.
    const unavailable = p.getByText('Unavailable', { exact: true }).first();
    await p.goto('/');
    await p.locator('.mac-window').first().waitFor();
    await unavailable.waitFor();
    await p.goto('/project/Sparks');
    await interactive(p);
    await p.getByRole('button', { name: 'Portfolio' }).click();
    await p.locator('.mac-window').first().waitFor();
    await unavailable.waitFor();
    await p.goto('/classic', { waitUntil: 'domcontentloaded' });
    await interactive(p);
    await unavailable.waitFor();
    await p.locator('[aria-label^="Open photo gallery"]').click();
    await p.getByRole('dialog').waitFor();
    const response = await p.goto('/missing', { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 404);
    await p.getByText('Page not found', { exact: true }).waitFor();
  });
}

test('The Portfolio button still works after Back returns to a shared project', async t => {
  const p = await pageFor(t);
  await p.goto('/project/Sparks');
  await interactive(p);
  const back = p.getByRole('button', { name: 'Portfolio' });
  await back.click();
  await p.locator('.mac-window').first().waitFor();
  await p.goBack({ waitUntil: 'commit' });
  await interactive(p);
  await back.click();
  await p.locator('.mac-window').first().waitFor();
});

test('The Portfolio button returns to the project list on phones', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/');
  await interactive(p);
  await p.locator('[data-app=work]').click();
  await p.locator('#m-work a[href="/project/StoreOperations"]').first().click();
  await p.getByRole('button', { name: 'Portfolio' }).click();
  await p.locator('#m-work').waitFor();
  assert.equal(new URL(p.url()).hash, '#work');
});

test('Classic shares the canonical project metadata', async t => {
  for (const title of ['ArtifyMe', 'Sparks', 'StoreOperations']) {
    const tags = async prefix => {
      // Reusing a page interrupts link prefetches, which WebKit can report as access errors.
      const p = await pageFor(t);
      await p.goto(`${prefix}/project/${title}`);
      return p.evaluate(() => ['og:title', 'og:image', 'og:url', 'twitter:title', 'twitter:image'].map(key =>
        document.querySelector(`meta[property="${key}"],meta[name="${key}"]`).content));
    };
    const primary = await tags('');
    assert(primary[0].startsWith(title));
    assert(primary[2].endsWith(`/project/${title}`));
    assert.deepEqual(await tags('/classic'), primary);
  }
});

test('Help opens the icon credits and closes the menu', async t => {
  const p = await pageFor(t);
  await p.goto('/');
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
