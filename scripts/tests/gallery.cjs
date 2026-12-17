const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive } = require('./browser.cjs');

for (const view of ['phone', 'Classic', 'desktop']) {
  test(`Gallery traps focus and closes with Back or Escape on ${view}`, async t => {
    const p = await pageFor(t, { phone: view === 'phone' });
    const path = { phone: '/#about', Classic: '/classic', desktop: '/' }[view];
    // A second Back would leave the portfolio view. Phone already has Home before About.
    if (view !== 'phone') await p.goto('/project/Sparks');
    await p.goto(path, { waitUntil: 'domcontentloaded' });
    if (view === 'Classic') await interactive(p);
    let trigger = p.locator('[aria-label^="Open photo gallery"]');
    if (view !== 'Classic') {
      const about = p.locator(view === 'phone' ? '#m-about' : '.mac-window[aria-label="About Me"]');
      trigger = about.getByRole('button', { name: 'Open photo: Graduation' });
    }
    await trigger.waitFor();
    const underlyingUrl = p.url();
    await trigger.click();
    const dialog = p.getByRole('dialog');
    await dialog.locator('button:focus').waitFor();
    for (const key of ['Shift+Tab', 'Tab', 'Tab']) {
      await p.keyboard.press(key);
      assert.equal(await dialog.locator(':focus').count(), 1);
    }
    const img = dialog.locator('img').first();
    async function arrow(key) {
      const alt = await img.getAttribute('alt');
      await p.keyboard.press(key);
      await p.waitForFunction(prev => document.querySelector('[role="dialog"] img').alt !== prev, alt);
      return alt;
    }
    await arrow('ArrowRight');
    await dialog.locator('[aria-label="Next photo"]').click();
    const start = await img.getAttribute('alt');
    const seen = new Set();
    for (let i = 0; i < 15; i++) seen.add(await arrow('ArrowRight'));
    assert.equal(seen.size, 15);
    assert.equal(await img.getAttribute('alt'), start);
    await img.click();
    await arrow('ArrowLeft');
    if (view === 'Classic') {
      await dialog.getByRole('option').first().click();
      await arrow('ArrowRight');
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

    await trigger.click();
    await dialog.locator('button:focus').waitFor();
    const calls = await dialog.getByRole('button', { name: /^Close/ }).evaluate(button => {
      // Issue both clicks in one task, before the browser can deliver popstate.
      const back = history.back;
      let calls = 0;
      history.back = () => { calls++; back.call(history); };
      try {
        button.click();
        button.click();
        return calls;
      } finally {
        history.back = back;
      }
    });
    assert.equal(calls, 1);
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(p.url(), underlyingUrl);
    assert(await trigger.evaluate(b => document.activeElement === b));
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
