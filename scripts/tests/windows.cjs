const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, tab, interactive, openAbout } = require('./browser.cjs');

test('About Me uses the desktop placement on first widening and stays closed on a round trip', async t => {
  const p = await pageFor(t, { viewport: { width: 500, height: 800 } });
  await p.goto('/mac');
  await interactive(p);
  const wide = { width: 1440, height: 900 };
  await p.setViewportSize(wide);
  await p.locator('.mac-window').first().waitFor();
  const about = await openAbout(p);
  const { x, width, height } = await about.boundingBox();
  assert.deepEqual({ x, width, height }, { x: 320, width: 680, height: 734 });
  await about.locator('[aria-label^="Close"]').first().click();
  await about.waitFor({ state: 'hidden' });
  await crossPhoneBreakpoint(p);
  assert.equal(await about.count(), 0);
});

test('A Sketch link waits for desktop activation without clearing phone history', async t => {
  const p = await pageFor(t, { viewport: { width: 500, height: 800 } });
  await p.goto('/?app=sketch');
  await interactive(p);
  await p.locator('nav button[data-app=about]').click();
  await p.locator('#m-about').waitFor();
  const sketch = p.locator('.mac-window[aria-label="Sketch"]');
  assert.equal(await sketch.count(), 0);
  assert.equal(new URL(p.url()).search, '?app=sketch');
  await p.setViewportSize({ width: 1440, height: 900 });
  await sketch.locator('canvas').last().waitFor();
  assert.equal(new URL(p.url()).search, '');
  assert.equal(await p.evaluate(() => history.state.mApp), 'about');
});

async function crossPhoneBreakpoint(p) {
  const windows = await p.locator('.mac-window').count();
  await p.setViewportSize({ width: 740, height: 760 });
  await p.locator('nav:has(button[data-app=work])').waitFor();
  await p.keyboard.press('Control+Shift+o');
  await p.setViewportSize({ width: 900, height: 720 });
  await p.locator('[data-dock-id="about"]').waitFor();
  // The phone ignores the shortcut that opens every window
  assert.equal(await p.locator('.mac-window').count(), windows);
}

test('Skip reaches a visible keyboard control', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  await p.keyboard.press(tab);
  assert(await p.locator('.skip-to-content:focus').count());
  await p.keyboard.press('Enter');
  await p.keyboard.press(tab);
  assert(await p.evaluate(() => !document.activeElement.closest('[inert]') && document.getElementById('top').closest('[inert]')), 'The page behind the Mac takes no focus');
  assert(await p.evaluate(() => {
    const focused = document.activeElement;
    const r = focused.getBoundingClientRect();
    return focused.matches(':focus-visible') && r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight;
  }));
});

test('The keyboard can leave Terminal, and brings a window behind another forward', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  const about = await openAbout(p);
  const front = () => p.evaluate(() => [...document.querySelectorAll('.mac-window')].sort((a, b) => b.style.zIndex - a.style.zIndex)[0].getAttribute('aria-label'));
  assert.equal(await front(), 'About Me');
  const input = p.getByLabel('Terminal command input');
  await input.focus();
  await p.waitForFunction(() => document.querySelector('.mac-window[aria-label="Terminal"]').style.zIndex > document.querySelector('.mac-window[aria-label="About Me"]').style.zIndex);
  await p.keyboard.press(tab);
  assert.equal(await input.evaluate(el => el === document.activeElement), false);
  assert(await about.isVisible());
});

test('Contact selects the address when clipboard access fails', async t => {
  const p = await pageFor(t);
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = () => false;
  });
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  const dock = p.locator('[data-dock-id="contact"]');
  const win = p.locator('.mac-window[aria-label="Contact"]');
  await dock.click();
  await win.getByRole('button', { name: /^Email/ }).click();
  await p.waitForFunction(() => window.getSelection().toString().includes('@'));
  assert.equal(await p.evaluate(() => window.getSelection().toString()), 'tomyfletcher99@hotmail.com');
});

test('Contact subject ideas fill the subject, and every way to write fits the smallest window', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  await p.locator('[data-dock-id="contact"]').click();
  const win = p.locator('.mac-window[aria-label="Contact"]');
  const subject = win.getByRole('textbox', { name: 'Subject:' });
  const react = win.getByRole('button', { name: 'React', exact: true });
  await react.click();
  assert.equal(await subject.inputValue(), 'React');
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'TEXTAREA');
  await subject.fill('My own words');
  assert.equal(await react.getAttribute('aria-pressed'), 'false');
  await react.click();
  await react.click();
  assert.equal(await subject.inputValue(), '');

  await win.evaluate(el => { el.style.width = '640px'; el.style.height = '460px'; });
  const box = await win.boundingBox();
  for (const control of [
    win.getByRole('button', { name: /^Email/ }), win.getByRole('button', { name: /^Resume/ }),
    win.getByRole('link', { name: /^LinkedIn/ }), win.getByRole('link', { name: /^GitHub/ }),
    win.getByRole('button', { name: 'Open email draft' }),
  ]) {
    const b = await control.boundingBox();
    assert(b.x >= box.x && b.x + b.width <= box.x + box.width && b.y + b.height <= box.y + box.height);
  }
});

test('Minimized drafts survive a phone resize without window motion', async t => {
  const p = await pageFor(t);
  await p.addInitScript(() => {
    const original = Element.prototype.animate;
    window.travel = [];
    Element.prototype.animate = function (frames, timing) {
      if (this.matches('.mac-window')) window.travel.push(timing.duration);
      return original.call(this, frames, timing);
    };
  });
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  const dock = p.locator('[data-dock-id="contact"]');
  const win = p.locator('.mac-window[aria-label="Contact"]');
  await dock.click();
  await win.locator('input').fill('Project details');
  await win.locator('textarea').fill('Can we discuss the storefront?');
  const contactBounds = async () => {
    await win.waitFor();
    await win.evaluate(async el => {
      const entrance = el.getAnimations().find(a => a.animationName === 'winOpen');
      await entrance?.finished;
    });
    return win.boundingBox();
  };
  const original = await contactBounds();
  await win.locator('[aria-label="Minimize window"]').click();
  await win.waitFor({ state: 'hidden' });
  await p.setViewportSize({ width: 800, height: 600 });
  await p.waitForFunction(() => document.querySelector('.mac-window[aria-label="Skills"]').getBoundingClientRect().bottom <= document.querySelector('.mac-dock').getBoundingClientRect().top);
  await p.setViewportSize({ width: 1440, height: 900 });
  await dock.click();
  assert.deepEqual(await contactBounds(), original);
  await win.locator('[aria-label="Minimize window"]').click();
  await win.waitFor({ state: 'hidden' });
  await crossPhoneBreakpoint(p);
  await dock.click();
  const bounds = await contactBounds();
  assert(bounds.x >= 0 && bounds.x + bounds.width <= 900 && bounds.y + bounds.height <= 720);
  assert.equal(await win.locator('input').inputValue(), 'Project details');
  assert.equal(await win.locator('textarea').inputValue(), 'Can we discuss the storefront?');
  await win.locator('[aria-label="Close window"]').click();
  await win.waitFor({ state: 'detached' });
  assert.deepEqual(await p.evaluate(() => window.travel), []);
});

test('Resizing and arranging keep windows on screen and usable', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  await p.locator('[data-dock-id="contact"]').click();
  const win = p.locator('.mac-window[aria-label="Contact"]');
  await win.locator('textarea').waitFor();
  const r = await win.boundingBox();
  await p.mouse.move(r.x + 195, r.y + 20);
  await p.mouse.down();
  await p.mouse.move(r.x + 945, r.y + 30, { steps: 5 });
  await p.mouse.up();
  assert((await win.boundingBox()).x > 900);
  await p.setViewportSize({ width: 900, height: 720 });
  await p.waitForFunction(() => document.querySelector('.mac-window[aria-label="Contact"]').getBoundingClientRect().right <= 900);
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.keyboard.press('Control+Shift+o');
  await p.waitForFunction(() => document.querySelectorAll('.mac-window').length === 10);
  await p.keyboard.press('Control+Shift+a');
  await p.waitForFunction(() => Array.from(document.querySelectorAll('.mac-window')).every(el => {
    const b = el.getBoundingClientRect();
    return b.width >= 640 && b.height >= 460 && b.x >= 0 && b.right <= innerWidth &&
      b.y >= document.querySelector('.mac-menubar').getBoundingClientRect().bottom &&
      b.bottom <= document.querySelector('.mac-dock').getBoundingClientRect().top;
  }));
});

test('Sketch survives minimize and restores exact pixels after clear, undo and redo', async t => {
  const p = await pageFor(t);
  await p.goto('/?app=sketch');
  const win = p.locator('.mac-window[aria-label="Sketch"]');
  const canvas = win.locator('canvas');
  await canvas.last().waitFor();
  const b = await canvas.last().boundingBox();
  const pixels = () => canvas.first().evaluate(c => c.toDataURL());
  const blank = await pixels();
  await p.mouse.move(b.x + 20, b.y + 40);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width - 20, b.y + b.height - 35, { steps: 10 });
  await p.mouse.up();
  const drawn = await pixels();
  assert(drawn !== blank);
  await win.locator('[aria-label="Minimize window"]').click();
  await win.waitFor({ state: 'hidden' });
  await crossPhoneBreakpoint(p);
  await p.locator('[data-dock-id="sketch"]').click();
  await win.waitFor();
  assert(await pixels() === drawn);
  const undo = win.locator('[aria-label^="Undo"]');
  const redo = win.locator('[aria-label^="Redo"]');
  await undo.click();
  assert(await pixels() === blank);
  await redo.click();
  assert(await pixels() === drawn);
  await win.locator('[aria-label="Clear canvas"]').click();
  assert(await pixels() === blank);
  await undo.click();
  assert(await pixels() === drawn);
  await redo.click();
  assert(await pixels() === blank);
});
