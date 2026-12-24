const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, openAbout, tab } = require('./browser.cjs');

test('With less motion the Dock is in place from its first frame', async t => {
  const p = await pageFor(t);
  await p.addInitScript(() => {
    window.dockTops = new Set();
    const look = () => {
      const dock = document.querySelector('.mac-dock');
      if (dock) window.dockTops.add(Math.round(dock.getBoundingClientRect().top));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => window.dockTops.size), 1);
});

test('Dock artwork loads on separate clickable targets', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  const dock = p.getByRole('navigation', { name: 'Application dock' });
  const buttons = dock.locator('[data-dock-id]');
  // Terminal is running on arrival, beside the eight that are always there
  assert.equal(await buttons.count(), 9);
  await waitForDockToSettle(p);
  await assertDockFits(buttons);
  const art = buttons.locator('img[alt=""]');
  assert.equal(await art.count(), 8, 'Terminal draws its own icon');
  await art.evaluateAll(images => Promise.all(images.map(img => img.decode())));
  assert(await art.evaluateAll(images => images.every(img => {
    const r = img.getBoundingClientRect();
    return img.naturalWidth > 0 && r.width >= 44 && r.height >= 44;
  })));
  const shelf = await dock.boundingBox();
  assert(shelf.x >= 0 && shelf.x + shelf.width <= p.viewportSize().width);
  assert(shelf.y + shelf.height <= p.viewportSize().height);
});

test('Hover and keyboard focus show one label with reduced motion', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  const dock = p.getByRole('navigation', { name: 'Application dock' });
  assert.equal((await dock.innerText()).trim(), '');
  await p.setViewportSize({ width: 768, height: 690 });
  const last = dock.locator('[data-dock-trash]');
  await dock.locator('#dock-apps').focus();
  await p.keyboard.press(tab);
  assert(await last.evaluate(el => el.matches(':focus-visible')));
  const trashTip = dock.getByText(/^Trash/);
  await trashTip.waitFor();
  // The Dock takes a frame to fit the smaller window
  await p.waitForFunction(el => el.getBoundingClientRect().right <= innerWidth, await trashTip.elementHandle());
  await waitForDockToSettle(p);
  const atRest = await dock.locator('#dock-projects').boundingBox();
  await dock.locator('#dock-projects').hover();
  await dock.getByText('Projects', { exact: true }).waitFor();
  assert.deepEqual(await dock.locator('#dock-projects').boundingBox(), atRest);
  await trashTip.waitFor({ state: 'hidden' });
  await dock.locator('#dock-projects').focus();
  for (const label of ['Experience', 'Skills']) {
    await p.keyboard.press(tab);
    await dock.getByText(label, { exact: true }).waitFor();
    assert.equal((await dock.innerText()).trim(), label);
  }
  await dock.locator('#dock-contact').hover();
  await dock.getByText('Contact', { exact: true }).waitFor();
  await dock.getByText('Skills', { exact: true }).waitFor({ state: 'hidden' });
});

test('Dock options reflect a window after minimizing and restoring it', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  const win = await openAbout(p);
  const icon = p.getByRole('button', { name: 'Open About Me', exact: true });
  const options = p.getByRole('menu', { name: 'Dock options' });
  await icon.click({ button: 'right' });
  await options.getByRole('menuitem', { name: 'Minimize' }).click();
  await win.waitFor({ state: 'hidden' });
  await icon.click({ button: 'right' });
  await options.getByRole('menuitem', { name: 'Show' }).click();
  await win.waitFor();
  await icon.click({ button: 'right' });
  await options.getByRole('menuitem', { name: 'Bring to Front' }).waitFor();
  await p.keyboard.press('Escape');
  await options.waitFor({ state: 'hidden' });
});

async function waitForDockToSettle(p, ...ids) {
  await p.waitForFunction(ids => {
    const dock = document.querySelector('.mac-dock');
    const widths = ids.map(id => {
      const b = dock.querySelector(`#dock-${id}`);
      return { width: b.getBoundingClientRect().width, rest: b.offsetWidth };
    });
    // The Dock can look idle until the browser draws the next hover effect.
    if (widths.length === 1 && widths[0].width <= widths[0].rest * 1.15) return false;
    if (widths.length === 2 && (widths.some(b => b.width <= b.rest + 1) ||
      Math.abs(widths[0].width - widths[1].width) >= 1)) return false;
    return !dock.getAnimations({ subtree: true }).some(a =>
      a.playState !== 'finished' && (a.transitionProperty === 'transform' || a.animationName?.startsWith('dock'))
    );
  }, ids);
}

test('The desktop Dock lifts Projects and its neighbors while keeping the label clear', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  const projects = p.locator('#dock-projects');
  await waitForDockToSettle(p);
  const rest = await projects.boundingBox();
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await projects.hover();
  await waitForDockToSettle(p, 'projects');
  const tile = await projects.locator('span').boundingBox();
  assert(tile.width > rest.width && tile.y < rest.y);
  for (const id of ['about', 'experience']) {
    const neighbor = await p.locator(`#dock-${id}`).boundingBox();
    assert(neighbor.width > rest.width && neighbor.width < tile.width);
  }
  const label = await p.locator('.mac-dock').getByText('Projects', { exact: true }).boundingBox();
  assert(label.y + label.height < tile.y);
});

async function openExtraApps(dock) {
  const apps = dock.locator('#dock-apps');
  const dialog = dock.getByRole('dialog', { name: 'Applications' });
  for (const [id, name] of [['sketch', 'Sketch'], ['terminal', 'Terminal'], ['photos', 'Photos'], ['weather', 'Weather'], ['desk', 'My Desk']]) {
    await apps.click();
    if (name === 'Sketch') {
      await dialog.waitFor();
      const buttons = dialog.locator('button:has(img, svg)');
      assert.equal(await buttons.count(), 11);
      await buttons.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
      assert(await buttons.evaluateAll(items => items.every(button => {
        const art = button.querySelector('img, svg');
        const bounds = art.getBoundingClientRect();
        const loaded = art instanceof HTMLImageElement ? art.naturalWidth > 0 : art.getBBox().width > 0;
        return loaded && bounds.width > 0 && bounds.height > 0 && button.offsetWidth >= 44 && button.offsetHeight >= 44;
      })));
    }
    await dialog.getByText(name, { exact: true }).first().click();
    await dock.locator(`#dock-${id}`).waitFor();
  }
}

function dockFits(buttons, watchShake) {
  function fits() {
    const bounds = buttons.map(b => b.getBoundingClientRect());
    return bounds.every((r, j) => r.left >= 0 && r.right <= innerWidth && r.width >= 44 && r.height >= 44 &&
      r.top >= 0 && r.bottom <= innerHeight && (!j || r.left >= bounds[j - 1].right) &&
      buttons[j].contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)));
  }
  if (!watchShake) return fits();

  // Measure in the same turn React applies the animation, before its cleanup timer can run.
  const img = document.querySelector('#dock-trash img');
  window.trashMeasurement = null;
  const observer = new MutationObserver(() => {
    const shake = img.getAnimations().find(a => a.animationName === 'trashShake');
    if (!shake) return;
    observer.disconnect();
    shake.pause();
    shake.currentTime = shake.effect.getTiming().duration * .2;
    window.trashMeasurement = {
      fits: fits(),
      leansLeft: new DOMMatrix(getComputedStyle(img).transform).b < 0,
      inside: img.getBoundingClientRect().right <= innerWidth,
    };
    shake.play();
  });
  observer.observe(img, { attributes: true, attributeFilter: ['style'] });
}

async function assertDockFits(items) {
  assert(await items.evaluateAll(dockFits));
}

async function checkTrashShake(p, items, trigger) {
  await items.evaluateAll(dockFits, true);
  await trigger();
  const measurement = await p.waitForFunction(() => window.trashMeasurement);
  assert.deepEqual(await measurement.jsonValue(), { fits: true, leansLeft: true, inside: true });
  await p.waitForFunction(() => getComputedStyle(document.querySelector('#dock-trash img')).animationName === 'none');
}

for (const count of [8, 13]) {
  test(`Dock magnification and Trash fit at 768px with ${count} apps`, async t => {
    const p = await pageFor(t, { viewport: { width: 768, height: 700 } });
    await p.goto('/mac');
    const about = await openAbout(p);
    const dock = p.getByRole('navigation', { name: 'Application dock' });
    if (count === 13) await openExtraApps(dock);
    const items = dock.locator('[data-dock-id]');
    assert.equal(await items.count(), count);
    assert.equal(await items.locator('img, svg').count(), count);
    await p.mouse.move(0, 0);
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await waitForDockToSettle(p);
    await assertDockFits(items);
    const positions = await items.evaluateAll(buttons => buttons.map(b => {
      const slot = b.parentElement.getBoundingClientRect();
      return { id: b.dataset.dockId, x: slot.left + slot.width / 2, y: slot.top + b.offsetHeight / 2, width: slot.width };
    }));
    assert(positions.every(pos => pos.width >= 44 && pos.width === positions[0].width));
    const apps = positions.at(-2);
    const trash = positions.at(-1);
    for (const i of count === 13 ? [0, 3, 6, 11, 12] : [0, 3, 5, 7]) {
      const { id, x, y, width } = positions[i];
      await p.mouse.move(x, y);
      await waitForDockToSettle(p, id);
      assert((await items.nth(i).boundingBox()).width > width * 1.15);
      await assertDockFits(items);
    }

    await p.mouse.move((apps.x + trash.x) / 2, trash.y);
    await waitForDockToSettle(p, 'apps', 'trash');
    await assertDockFits(items);
    const left = await dock.locator('#dock-apps').boundingBox();
    const right = await dock.locator('#dock-trash').boundingBox();
    assert(Math.abs(left.width - right.width) < 1);
    await checkTrashShake(p, items, () => p.mouse.click(trash.x, trash.y));

    await dock.locator('#dock-about').click();
    await about.locator('[data-drag]').first().hover();
    await p.mouse.down();
    await p.mouse.move(trash.x, trash.y);
    await dock.getByText('Release to Close').waitFor();
    await waitForDockToSettle(p, 'trash');
    await assertDockFits(items);
    const trashBounds = await dock.locator('#dock-trash').boundingBox();
    assert(trashBounds.width > trash.width && trashBounds.x + trashBounds.width <= p.viewportSize().width);
    await checkTrashShake(p, items, () => p.mouse.up());
    await about.waitFor({ state: 'hidden' });
    await assertDockFits(items);
  });
}
