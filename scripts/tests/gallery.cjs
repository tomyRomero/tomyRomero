const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive } = require('./browser.cjs');

for (const view of ['phone', 'Classic', 'desktop']) {
  test(`Gallery traps focus and closes with Back or Escape on ${view}`, async t => {
    const p = await pageFor(t, { phone: view === 'phone' });
    const path = { phone: '/#about', Classic: '/classic', desktop: '/' }[view];
    await p.goto(path, { waitUntil: 'domcontentloaded' });
    if (view === 'Classic') await interactive(p);
    let trigger = p.locator('[aria-label^="Open photo gallery"]');
    if (view !== 'Classic') {
      const about = p.locator(view === 'phone' ? '#m-about' : '.mac-window[aria-label="About Me"]');
      trigger = about.getByRole('button', { name: 'Open photo: Graduation' });
    }
    await trigger.click();
    const dialog = p.getByRole('dialog');
    await dialog.locator('button:focus').waitFor();
    for (const key of ['Shift+Tab', 'Tab', 'Tab']) {
      await p.keyboard.press(key);
      assert.equal(await dialog.locator(':focus').count(), 1);
    }
    const firstAlt = await dialog.locator('img').first().getAttribute('alt');
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(alt => document.querySelector('[role="dialog"] img').alt !== alt, firstAlt);
    await dialog.locator('[aria-label="Next photo"]').click();
    if (view !== 'Classic') {
      const seen = new Set();
      for (let i = 0; i < 15; i++) {
        const img = dialog.locator('img').first();
        const alt = await img.getAttribute('alt');
        seen.add(alt);
        await p.keyboard.press('ArrowRight');
        await p.waitForFunction(prev => document.querySelector('[role="dialog"] img').alt !== prev, alt);
      }
      assert.equal(seen.size, 15);
    }
    await p.goBack({ waitUntil: 'commit' });
    await dialog.waitFor({ state: 'hidden' });
    await trigger.waitFor();
    assert(await trigger.evaluate(b => document.activeElement === b));
    await p.goForward({ waitUntil: 'commit' });
    await dialog.locator('button:focus').waitFor();
    await p.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await trigger.waitFor();
  });
}

test('Tapping Close once returns focus to About Me on phones', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/');
  await interactive(p);
  await p.locator('nav [data-app=about]').tap();
  const graduation = p.locator('#m-about').getByRole('button', { name: 'Open photo: Graduation' });
  await graduation.tap();
  const dialog = p.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Close', exact: true }).tap();
  await dialog.waitFor({ state: 'hidden' });
  await graduation.waitFor();
  assert(await graduation.evaluate(b => document.activeElement === b));
  assert.equal(new URL(p.url()).hash, '#about');
  await p.goBack({ waitUntil: 'commit' });
  await p.locator('#m-about').waitFor({ state: 'hidden' });
  assert.equal(new URL(p.url()).hash, '');
});
