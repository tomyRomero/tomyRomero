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
    await p.getByRole('button', { name: 'Portfolio' }).click();
    await p.locator('.mac-window').first().waitFor();
    await unavailable.waitFor();
    // Not saved, the choice still holds from page to page
    await p.getByRole('button', { name: 'Switch to light mode' }).first().click();
    await p.getByRole('link', { name: 'Open the Mac' }).first().click();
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

test('The Portfolio button still works after Back returns to a shared project', async t => {
  const p = await pageFor(t);
  await p.goto('/project/Sparks');
  await interactive(p);
  const back = p.getByRole('button', { name: 'Portfolio' });
  await back.click();
  await p.locator('#projects').waitFor();
  await p.goBack({ waitUntil: 'commit' });
  await interactive(p);
  await back.click();
  await p.locator('#projects').waitFor();
});

test('The Portfolio button returns to the project list on phones', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  await p.locator('[data-app=work]').click();
  await p.locator('#m-work a[href="/project/StoreOperations"]').first().click();
  await p.getByRole('button', { name: 'Portfolio' }).click();
  await p.locator('#m-work').waitFor();
  assert.equal(new URL(p.url()).hash, '#work');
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

test('The Classic view button works after an old address opened the Mac', async t => {
  const p = await pageFor(t);
  await p.goto('/#about');
  await p.waitForURL('/mac#about');
  await p.getByRole('button', { name: 'Classic view' }).click();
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
