const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive, finger, line, tab } = require('./browser.cjs');

const VIEW = { width: 390, height: 700 };
async function iphone(t, options = {}) {
  const p = await pageFor(t, { phone: true, motion: true, viewport: VIEW, ...options });
  if (options.kept) await p.addInitScript(kept => { for (const [k, v] of Object.entries(kept)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, options.kept);
  await p.goto('/mac');
  await interactive(p);
  await notes(p, true).waitFor({ state: 'attached' });
  return p;
}
const { width: W, height: H } = VIEW;
const pullDown = p => finger(p, line(W / 2, 60, W / 2, 460, 9, 14));
const swipe = (p, by) => finger(p, line(W / 2 - by / 2, 330, W / 2 + by / 2, 334, 8, 14));
const middle = async l => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const hold = async (p, l) => { const [x, y] = await middle(l); await finger(p, [[x, y]], 560); };
const notes = (p, includeHidden = false) => p.getByRole('dialog', { name: 'Notifications', includeHidden });
const icon = (p, id) => p.locator(`[data-grid] [data-app="${id}"]`);
// Once nothing on it is on its way anywhere
const at = (l, side, to) => l.evaluate((el, [side, to]) => new Promise((done, fail) => {
  const start = performance.now();
  const look = () => {
    const now = el.getBoundingClientRect()[side];
    if (Math.abs(now - to) < 1) done(); else if (performance.now() - start > 5000) fail(new Error(`${side} is ${now}, not ${to}`)); else requestAnimationFrame(look);
  };
  look();
}), [side, to]);

test('The home screen pulled down shows the notifications, and each opens its app', async t => {
  const p = await iphone(t), cover = notes(p);
  assert.equal(await cover.isVisible(), false);
  await pullDown(p);
  await at(cover, 'top', 0);
  await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Notifications');

  // Everything on it says something of its own, and nothing under it can be reached
  const said = await cover.locator('[data-note] b').allTextContents();
  assert(said.length >= 4 && new Set(said).size === said.length, said.join());
  assert.equal(await icon(p, 'skills').evaluate(el => !!el.closest('[inert]')), true);

  await cover.getByRole('button', { name: /^There/ }).tap();
  await p.locator('#m-desk').waitFor();
  assert.equal(new URL(p.url()).hash, '#desk');
  await cover.waitFor({ state: 'hidden' });

  // Home from there is its own icon, not the notification
  await p.locator('[data-bar]').tap();
  await p.locator('#m-desk').waitFor({ state: 'hidden' });
  await p.waitForFunction(el => document.activeElement === el, await icon(p, 'desk').elementHandle());
  assert.equal(await cover.isVisible(), false);
});

test('An app opened from a notification goes home to its own icon, whichever way it is sent', async t => {
  const p = await iphone(t, { told: false }), cover = notes(p);
  // Where the app is as it lands, and what then has focus
  const landsOn = async (id, go) => {
    await p.locator(`[id="m-${id}"]`).waitFor();
    await p.waitForTimeout(900);
    const last = p.evaluate(id => new Promise(done => {
      const layer = document.getElementById(`m-${id}`).parentElement;
      let r;
      const look = () => {
        if (layer.hasAttribute('data-closed')) { done([r.x + r.width / 2, r.y]); return; }
        r = layer.getBoundingClientRect();
        requestAnimationFrame(look);
      };
      look();
    }), id);
    await go();
    const [x, y] = await last, to = await icon(p, id).locator('[data-art]').boundingBox();
    assert(Math.abs(x - to.x - to.width / 2) < 30 && Math.abs(y - to.y) < 30, `${id} landed at ${x}, ${y}, not at ${JSON.stringify(to)}`);
    await p.waitForFunction(el => document.activeElement === el, await icon(p, id).elementHandle());
  };
  const up = () => finger(p, line(W / 2, H - 12, W / 2, H - 330, 9, 14));

  // The one that drops in by itself
  await p.getByRole('status').getByRole('button', { name: /basketball hoop/ }).tap();
  await landsOn('desk', () => p.locator('[data-bar]').tap());

  // One on the lock screen, which was pulled down over the widgets
  await swipe(p, -220);
  await at(p.getByRole('group', { name: 'Widgets' }), 'left', 0);
  await pullDown(p);
  await at(cover, 'top', 0);
  await cover.getByRole('button', { name: /^Two people/ }).tap();
  await landsOn('project:StoreOperations', up);
  assert.equal(await cover.isVisible(), false);
});

test('Turned over, the iPhone shows what it showed, and leaves nothing half open', async t => {
  const p = await iphone(t), cover = notes(p), turn = async (width, height) => { await p.setViewportSize({ width, height }); await p.waitForTimeout(300); };
  await icon(p, 'desk').dispatchEvent('contextmenu');
  await p.getByRole('dialog', { name: 'My Desk shortcuts' }).waitFor();
  await turn(H + 60, W - 40);
  await p.getByRole('dialog', { name: 'My Desk shortcuts' }).waitFor({ state: 'detached' });
  assert.equal(await icon(p, 'desk').evaluate(el => !!el.closest('[inert]')), false);

  // Turned back while the lock screen is on its way down
  await p.getByRole('button', { name: 'Show notifications' }).evaluate(el => el.click());
  await p.waitForTimeout(60);
  await turn(W, H);
  await at(cover, 'top', 0);
  await p.keyboard.press('Escape');
  await cover.waitFor({ state: 'hidden' });

  await swipe(p, -220);
  await at(p.getByRole('group', { name: 'Widgets' }), 'left', 0);
  await turn(H + 60, W - 40);
  await at(p.getByRole('group', { name: 'Widgets' }), 'left', 0);
});

test('Notifications go back up by a swipe, by the bar and by Escape', async t => {
  const p = await iphone(t), cover = notes(p);
  const away = [
    () => finger(p, line(W / 2, H - 12, W / 2, H - 330, 9, 14)),
    () => p.locator('[data-bar]').tap(),
    () => p.keyboard.press('Escape'),
  ];
  for (const go of away) {
    await pullDown(p);
    await at(cover, 'top', 0);
    await go();
    await cover.waitFor({ state: 'hidden' });
    assert.equal(new URL(p.url()).pathname, '/mac');
  }
  // A short pull goes back by itself
  await finger(p, line(W / 2, 60, W / 2, 120, 6, 20), 150);
  await cover.waitFor({ state: 'hidden' });
});

test('A notification pushed to the left is gone, and stays gone', async t => {
  const p = await iphone(t), cover = notes(p);
  await pullDown(p);
  await at(cover, 'top', 0);
  const first = cover.locator('[data-note="hoop"]'), [, y] = await middle(first);
  await finger(p, line(300, y, 90, y + 4, 8, 14));
  await first.waitFor({ state: 'detached' });

  // The others from the keyboard, which leaves the way back
  for (let left = await cover.locator('[data-note]').count(); left; left--) {
    await cover.getByRole('button', { name: /^Clear/ }).first().focus();
    await p.keyboard.press('Enter');
    await p.waitForFunction(n => document.querySelectorAll('[data-note]').length === n, left - 1);
  }
  await cover.getByText('That was all of them.').waitFor();
  await p.keyboard.press('Escape');
  await cover.waitFor({ state: 'hidden' });
  await pullDown(p);
  await cover.getByText('That was all of them.').waitFor();
});

test('One notification drops in by itself, once a visit', async t => {
  const p = await iphone(t, { told: false }), banner = p.getByRole('status').getByRole('button', { name: /basketball hoop/ });
  await banner.waitFor();
  assert.equal(await notes(p).isVisible(), false);
  await banner.waitFor({ state: 'hidden', timeout: 12000 });
  await p.reload();
  await interactive(p);
  await p.waitForTimeout(2600);
  assert.equal(await banner.isVisible(), false);
});

test('What was begun here is what the notifications speak of', async t => {
  const p = await iphone(t, { kept: { 'hoop-best': '7' } }), cover = notes(p);
  await p.locator('nav [data-app="contact"]').tap();
  await p.getByRole('textbox', { name: 'Message' }).fill('Hi Tomy, I saw your desk');
  await p.waitForTimeout(500);   // two quick taps are the browser's own
  await p.locator('[data-bar]').tap();
  await p.locator('#m-contact').waitFor({ state: 'hidden' });
  await pullDown(p);
  await at(cover, 'top', 0);
  const all = await cover.locator('[data-note]').allTextContents();
  assert.match(all[0], /Your message is still here.*Hi Tomy, I saw your desk/);
  assert.match(all[1], /7 in a row on my hoop/);

  // Opening a project and going back leaves it in the form as well
  await p.keyboard.press('Escape');
  await cover.waitFor({ state: 'hidden' });
  await p.locator('nav [data-app="work"]').tap();
  await p.locator('#m-work a[href^="/project/"]').first().tap();
  await p.waitForURL(/#StoreOperations$/);
  await p.waitForTimeout(500);
  await p.goBack();
  await p.locator('#m-work').waitFor();
  await p.waitForTimeout(500);
  await p.locator('[data-bar]').tap();
  await p.locator('#m-work').waitFor({ state: 'hidden' });
  await p.locator('nav [data-app="contact"]').tap();
  assert.equal(await p.getByRole('textbox', { name: 'Message' }).inputValue(), 'Hi Tomy, I saw your desk');
  await p.waitForTimeout(500);
  await p.locator('[data-bar]').tap();
  await p.locator('#m-contact').waitFor({ state: 'hidden' });
  await pullDown(p);
  await at(cover, 'top', 0);

  // The desk is as it was left, and is said to be only while it is
  await p.keyboard.press('Escape');
  await cover.waitFor({ state: 'hidden' });
  for (const [press, said] of [['Mess it up', true], ['Tidy up', false]]) {
    await icon(p, 'desk').tap();
    await p.locator('#m-desk').getByRole('button', { name: press }).tap({ timeout: 8000 });
    await p.waitForTimeout(900);
    await p.locator('[data-bar]').tap();
    await p.locator('#m-desk').waitFor({ state: 'hidden' });
    await pullDown(p);
    await at(cover, 'top', 0);
    assert.equal(await cover.getByText('You left my desk a mess').count(), said ? 1 : 0, press);
    await p.keyboard.press('Escape');
    await cover.waitFor({ state: 'hidden' });
  }
});

test('The widgets are a swipe away, and an app opened from one goes back to it', async t => {
  const p = await iphone(t), page = p.getByRole('group', { name: 'Widgets' }), grid = p.locator('[data-grid]');
  assert.equal(await page.isVisible(), false);
  const { x } = await grid.boundingBox();
  await swipe(p, -220);
  await at(page, 'left', 0);
  assert.equal(await grid.evaluate(el => el.inert), true);
  assert.deepEqual(await page.locator('[data-cell]').evaluateAll(all => all.filter(el => {
    const r = el.getBoundingClientRect(), dock = document.querySelector('nav:has([data-app=work])').getBoundingClientRect();
    return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > dock.top;
  }).map(el => el.dataset.cell)), []);

  const calendar = page.getByRole('button', { name: /^Calendar/ }), said = () => calendar.getAttribute('aria-label');
  const was = await said();
  await calendar.tap();
  assert.notEqual(await said(), was);

  await page.getByRole('button', { name: /Photos/ }).tap();
  await p.locator('#m-photos').waitFor();
  await p.waitForTimeout(700);
  await p.goBack();
  await p.locator('#m-photos').waitFor({ state: 'hidden' });
  await at(page, 'left', 0);

  await swipe(p, 220);
  await at(grid, 'left', x);
  await page.waitFor({ state: 'hidden' });
  // There is nothing before the first page
  await swipe(p, 220);
  await at(grid, 'left', x);
});

for (const [width, height, day] of [[375, 548, true], [780, 360, true], [820, 1180, false], [1180, 820, false]]) test(`The widgets have their own places at ${width} by ${height}`, async t => {
  const p = await iphone(t, { viewport: { width, height }, motion: false }), page = p.getByRole('group', { name: 'Widgets' });
  await p.getByRole('button', { name: 'Show the widgets' }).evaluate(el => el.click());
  await page.waitFor();
  const boxes = await page.locator('[data-cell]').evaluateAll(all => all.map(el => el.getBoundingClientRect().toJSON()));
  const dock = await p.locator('nav:has([data-app=work])').boundingBox();
  boxes.forEach((a, i) => {
    assert(a.left >= 0 && a.right <= width && a.top >= 0 && a.bottom < dock.y, `${i} is on the screen: ${JSON.stringify(a)}`);
    boxes.slice(i + 1).forEach(b => assert(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${i} is clear of the others`));
  });
  // A month that would be too small to read shows as today alone
  const said = await page.locator('[data-cell=calendar]').innerText();
  assert.equal(said.includes(String(new Date().getDate())) && said.length < 40, day, said);
});

test('An app that is held shows its shortcuts, and does not open', async t => {
  const p = await iphone(t), menu = p.getByRole('dialog', { name: 'My Desk shortcuts' });
  await hold(p, icon(p, 'desk'));
  await menu.waitFor();
  assert.equal(new URL(p.url()).hash, '');
  await menu.getByRole('button', { name: 'Shoot hoops' }).tap();
  await p.locator('#m-desk').waitFor();
  await p.locator('#m-desk canvas[aria-roledescription=game]').waitFor();
  await p.waitForTimeout(500);
  await p.locator('[data-bar]').tap();
  await p.locator('#m-desk').waitFor({ state: 'hidden' });

  // Beside it closes it; so does Escape, which goes back to the icon
  await hold(p, icon(p, 'desk'));
  await menu.waitFor();
  await p.touchscreen.tap(W / 2, H - 90);
  await menu.waitFor({ state: 'detached' });
  assert.equal(new URL(p.url()).hash, '');
  await icon(p, 'desk').focus();
  await icon(p, 'desk').dispatchEvent('contextmenu');
  await menu.waitFor();
  await p.keyboard.press(tab);
  assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Shoot hoops');
  await p.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  await p.waitForFunction(el => document.activeElement === el, await icon(p, 'desk').elementHandle());
});

test('Every shortcut fits on the screen, for every app', async t => {
  const p = await iphone(t, { viewport: { width: 375, height: 548 } });
  for (const app of await p.locator('[data-app]').all()) {
    await app.dispatchEvent('contextmenu');
    const menu = p.getByRole('dialog', { name: /shortcuts$/ });
    await menu.waitFor();
    await menu.locator('> div').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const out = await menu.locator('a, button').evaluateAll(all => all.filter(el => {
      const r = el.getBoundingClientRect();
      return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || r.height < 44 || el.scrollWidth > el.clientWidth;
    }).map(el => el.textContent));
    assert.deepEqual(out, [], await menu.getAttribute('aria-label'));
    await p.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
  }
});

test('Apps are moved with a finger, and stay where they were put', async t => {
  const p = await iphone(t), order = () => p.locator('[data-grid] [data-app]').evaluateAll(all => all.map(el => el.dataset.app));
  const first = await order(), [x, y] = await middle(icon(p, 'skills')), [a, b] = await middle(icon(p, 'photos'));
  await finger(p, [[x, y], [x, y + 2, 520], ...line(x, y, a, b, 12, 24)], 700);
  const now = await order();
  assert.equal(now.indexOf('skills'), first.indexOf('photos'));
  assert.deepEqual([...now].sort(), [...first].sort());

  // Being moved, an app does not open; the wallpaper ends it
  await icon(p, 'weather').tap();
  assert.equal(new URL(p.url()).hash, '');
  await p.getByRole('button', { name: 'Done' }).tap();
  await p.reload();
  await interactive(p);
  assert.deepEqual(await order(), now);
  await icon(p, 'skills').tap();
  await p.locator('#m-skills').waitFor();
});

test('An order that was kept badly, or before an app was added, shows every app once', async t => {
  const p = await iphone(t, { kept: { 'phone-apps': '["resume","nothing","resume",4]' } });
  const order = await p.locator('[data-grid] [data-app]').evaluateAll(all => all.map(el => el.dataset.app));
  assert.equal(order[0], 'resume');
  assert.equal(order.length, 11);
  assert.equal(new Set(order).size, 11);
});

test("The wallpaper that is held can be one of the Mac's, and its bubbles pop", async t => {
  const p = await iphone(t), sheet = p.getByRole('dialog', { name: 'Wallpaper' }), [x, y] = await middle(icon(p, 'classic'));
  // The color Safari's bars were last given, from what is put along the top edge
  await p.evaluate(() => new MutationObserver(all => all.forEach(m => m.addedNodes.forEach(n => {
    if (n.localName === 'i' && getComputedStyle(n).top === '0px') window.barColor = getComputedStyle(n).backgroundColor;
  }))).observe(document.body, { childList: true }));
  await finger(p, [[x + 92, y]], 560);
  await sheet.getByRole('button', { name: 'Bubbles' }).tap();
  // The water's own, while the sheet is still open. A browser that can't draw it has the one color.
  await p.locator('.wp-bubble').first().waitFor({ state: 'attached' });
  await p.waitForFunction(() => {
    if (!document.querySelector('div[data-paper] canvas')) return true;
    const top = document.querySelector('[data-front]').closest('[style*="--top"]')?.style.getPropertyValue('--top');
    return top && window.barColor.match(/\d+/g).join() === top.match(/\d+/g).join();
  });
  assert.equal(await sheet.isVisible(), true);
  assert.equal(await p.evaluate(() => localStorage.getItem('mac-wallpaper')), 'bubbles');
  await finger(p, line(W / 2, H - 200, W / 2, H - 20, 8, 14));
  await sheet.waitFor({ state: 'hidden' });

  // One that is between the apps, under a finger
  const popped = await p.waitForFunction(() => {
    const up = [...document.querySelectorAll('.wp-bubble')].find(b => {
      const r = b.getBoundingClientRect();
      return b.style.visibility === 'visible' && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    up?.click();
    return up && document.getAnimations().some(a => a.animationName === 'bubblePopRing');
  });
  assert(popped);

  // It rests while an app or the notifications cover it
  const paused = to => p.waitForFunction(to => !!document.querySelector('div[data-paper]').closest('[data-rest]') === to, to);
  const rests = () => p.locator('div[data-paper]').first().evaluate(el => !!el.closest('[data-rest]'));
  assert.equal(await rests(), false);
  await icon(p, 'skills').tap();
  await paused(true);
  await p.locator('[data-bar]').tap();
  await p.locator('#m-skills').waitFor({ state: 'hidden' });
  assert.equal(await rests(), false);
  await pullDown(p);
  await paused(true);
  await p.keyboard.press('Escape');
  await paused(false);

  // Mesh is drawn by the browser alone, and rests too
  await p.getByRole('button', { name: 'Change the wallpaper' }).evaluate(el => el.click());
  await sheet.getByRole('button', { name: 'Mesh' }).tap();
  await p.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  const moving = () => p.locator('div[data-paper]').first().evaluate(el => el.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length);
  assert(await moving() > 0);
  await icon(p, 'skills').tap();
  await paused(true);
  assert.equal(await moving(), 0);
});

test('Without fingers there is a button for each of it', async t => {
  const p = await iphone(t, { motion: false }), page = p.getByRole('group', { name: 'Widgets' });
  const press = async name => { await p.getByRole('button', { name }).focus(); await p.keyboard.press('Enter'); };
  await press('Show the widgets');
  await page.waitFor();
  await press('Show the apps');
  await page.waitFor({ state: 'hidden' });
  await press('Show notifications');
  await notes(p).waitFor();
  await p.keyboard.press('Escape');
  await notes(p).waitFor({ state: 'hidden' });
  await p.waitForFunction(() => document.activeElement?.textContent === 'Show notifications');
  await press('Change the wallpaper');
  await p.getByRole('dialog', { name: 'Wallpaper' }).getByRole('button', { name: 'Mesh' }).press('Enter');
  await p.keyboard.press('Escape');
  await p.getByRole('dialog', { name: 'Wallpaper' }).waitFor({ state: 'hidden' });
  await p.waitForFunction(() => document.activeElement?.textContent === 'Change the wallpaper');

  // Behind an open app there is none
  await icon(p, 'skills').press('Enter');
  await p.locator('#m-skills').waitFor();
  assert.equal(await p.getByRole('button', { name: 'Show notifications', includeHidden: true }).evaluate(el => !!el.closest('[inert]')), true);
  await p.keyboard.press('Escape');
  await p.goBack();
  await p.locator('#m-skills').waitFor({ state: 'hidden' });
});

for (const storage of [undefined, 'deny']) test(`Arrow keys move an app${storage ? ', with storage blocked' : ', and it stays there'}`, async t => {
  const p = await iphone(t, { motion: false, storage }), order = () => p.locator('[data-grid] [data-app]').evaluateAll(all => all.map(el => el.dataset.app));
  const first = await order(), from = first.indexOf('photos'), held = () => p.evaluate(() => document.activeElement.dataset.app);
  await icon(p, 'photos').focus();
  await icon(p, 'photos').dispatchEvent('contextmenu');
  await p.getByRole('button', { name: 'Move apps' }).press('Enter');
  await p.waitForFunction(() => document.activeElement.dataset.app === 'photos');
  await p.keyboard.press('ArrowLeft');
  assert.equal((await order()).indexOf('photos'), from - 1);
  assert.equal(await held(), 'photos');
  await p.keyboard.press('ArrowDown');
  const now = await order();
  assert.equal(now.indexOf('photos'), from + 3);
  assert.equal(await held(), 'photos');
  await p.getByRole('status').getByText(`Photos, ${from + 4} of ${first.length}`).waitFor();
  await p.keyboard.press('Escape');
  await p.keyboard.press('ArrowLeft');
  assert.deepEqual(await order(), now);
  if (storage) return;
  await p.reload();
  await interactive(p);
  assert.deepEqual(await order(), now);
});
