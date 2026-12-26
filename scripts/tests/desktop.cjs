const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive } = require('./browser.cjs');

test('The welcome note greets a first visit, stays away once closed and returns from Help', async t => {
  const p = await pageFor(t);
  await p.addInitScript(() => {
    if (sessionStorage.getItem('seen')) return;
    sessionStorage.setItem('seen', '1');
    localStorage.removeItem('welcomed');
  });
  await p.goto('/mac');
  const note = p.getByRole('region', { name: 'Welcome note' });
  await note.waitFor();
  // Nothing lies over it
  assert(await note.evaluate(el => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return [.2, .5, .8].every(x => [.2, .5, .8].every(y =>
      el.contains(document.elementFromPoint(left + width * x, top + height * y))));
  }));
  // It has landed
  await note.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const from = await note.boundingBox();
  await p.mouse.move(from.x + 60, from.y + 100);
  await p.mouse.down();
  await p.mouse.move(from.x + 160, from.y + 40, { steps: 4 });
  await p.mouse.up();
  const to = await note.boundingBox();
  assert(Math.abs(to.x - from.x - 100) < 2 && Math.abs(to.y - from.y + 60) < 2);
  await note.getByRole('button', { name: 'Close note' }).click();
  await note.waitFor({ state: 'detached' });

  await p.reload();
  await interactive(p);
  await p.waitForTimeout(2000);
  assert.equal(await note.count(), 0);
  await p.getByRole('button', { name: 'Help', exact: true }).click();
  await p.getByText('Show Welcome Note').click();
  await note.waitFor();
});

test('My Desk opens in its own window from Applications and search, and is in the Dock only once it has been open', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await interactive(p);
  await p.locator('.mac-window[aria-label="Terminal"]').waitFor();
  const win = p.locator('.mac-window[aria-label="My Desk"]');
  const others = await p.locator('.mac-window').count();
  assert.equal(await p.locator('#dock-desk').count(), 0);
  const ways = [
    async () => {
      await p.locator('#dock-apps').click();
      await p.getByRole('dialog', { name: 'Applications' }).getByRole('button', { name: /My Desk/ }).click();
    },
    async () => {
      await p.keyboard.press('Control+k');
      await p.getByPlaceholder(/Search projects, skills, windows/).fill('My Desk');
      await p.keyboard.press('Enter');
    },
    () => p.locator('#dock-desk').click(),
  ];
  for (const open of ways) {
    await open();
    await win.locator('[data-thing=ball]').waitFor();
    assert.equal(new URL(p.url()).pathname, '/mac');
    assert.equal(await p.locator('.mac-window').count(), others + 1);
    // The laptop on it puts the window away: this already is the Mac
    await win.locator('[data-thing=lid]').press('Enter');
    await win.waitFor({ state: 'detached' });
    assert.equal(new URL(p.url()).pathname, '/mac');
  }
});

test('Everything on the desk stays inside its window on the Mac', async t => {
  const p = await pageFor(t);
  await p.goto('/mac?app=desk');
  await interactive(p);
  const win = p.locator('.mac-window[aria-label="My Desk"]');
  const back = win.getByRole('button', { name: 'Back to My Desk' });
  const inside = async item => {
    const [w, i] = [await win.boundingBox(), await item.boundingBox()];
    assert(i.x >= w.x && i.y >= w.y && i.x + i.width <= w.x + w.width && i.y + i.height <= w.y + w.height, JSON.stringify({ w, i }));
  };
  const trips = await p.evaluate(() => history.length);
  for (const [thing, heading] of [['badge', 'Software Engineer I'], ['keyboard', 'Skills'], ['ball', 'Shoot hoops'], ['envelope', 'Write to me']]) {
    await win.locator(`[data-thing=${thing}]`).press('Enter');
    const title = win.getByRole('heading', { name: heading, exact: true });
    await title.waitFor();
    await inside(title);
    await inside(back);
    await p.keyboard.press('Escape');
    await p.waitForFunction(el => document.activeElement === el, await win.locator(`[data-thing=${thing}]`).elementHandle());
  }
  await win.locator('[data-thing=box]').press('Enter');
  await win.getByRole('button', { name: /^ArtifyMe/ }).click();
  const card = win.getByRole('dialog', { name: 'ArtifyMe' });
  await card.waitFor();
  await inside(card);
  await p.keyboard.press('Escape');
  await card.waitFor({ state: 'hidden' });
  await win.getByRole('button', { name: /^Sparks/ }).waitFor();
  await p.keyboard.press('Escape');
  await p.waitForFunction(el => document.activeElement === el, await win.locator('[data-thing=box]').elementHandle());
  // Escape with nothing open leaves the window where it is, and none of this is a trip for Back
  await p.keyboard.press('Escape');
  assert.equal(await win.count(), 1);
  assert.equal(await p.evaluate(() => history.length), trips);
  // Another window in front takes the keys
  await win.locator('[data-thing=badge]').press('Enter');
  await win.getByRole('heading', { name: 'Software Engineer I' }).waitFor();
  await p.locator('#dock-about').click();
  await p.locator('.mac-window[aria-label="About Me"]').waitFor();
  await p.keyboard.press('Escape');
  await win.getByRole('heading', { name: 'Software Engineer I' }).waitFor();
});

test('The File menu opens every app, and Escape closes any menu', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await interactive(p);
  const bar = p.locator('.mac-menubar');
  const file = bar.getByRole('button', { name: 'File', exact: true });
  for (const [item, name] of [['Photos', 'Photos'], ['Weather', 'Weather'], ['Sketch', 'Sketch'], ['My Desk', 'My Desk']]) {
    await file.click();
    await bar.getByRole('button', { name: `Open ${item}…` }).click();
    await p.locator(`.mac-window[aria-label="${name}"]`).waitFor();
  }
  await p.locator('.mac-window[aria-label="My Desk"] [data-thing=badge]').press('Enter');
  const job = p.locator('.mac-window[aria-label="My Desk"]').getByRole('heading', { name: 'Software Engineer I' });
  await job.waitFor();
  for (const name of ['File', 'Wi-Fi', 'Battery']) {
    const button = bar.getByRole('button', { name, exact: true });
    await button.click();
    await p.waitForFunction(el => el.getAttribute('aria-expanded') === 'true', await button.elementHandle());
    await p.keyboard.press('Escape');
    await p.waitForFunction(el => el.getAttribute('aria-expanded') === 'false' && document.activeElement === el, await button.elementHandle());
  }
  await job.waitFor();   // the window underneath did not hear it
});

test('The arrow keys keep the chosen search result in view', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await interactive(p);
  await p.keyboard.press('Control+k');
  const search = p.getByRole('dialog', { name: 'Spotlight search' });
  await p.getByPlaceholder(/Search projects, skills, windows/).fill('s');
  const chosen = search.locator('[data-sel]');
  await chosen.waitFor();
  for (let i = 0; i < 16; i++) await p.keyboard.press('ArrowDown');
  await p.waitForFunction(el => {
    const row = el.querySelector('[data-sel]').getBoundingClientRect(), box = el.getBoundingClientRect();
    return row.top >= box.top && row.bottom <= box.bottom && [...el.querySelectorAll('button')].indexOf(el.querySelector('[data-sel]')) > 10;
  }, await search.elementHandle());
});

test('Search leads back to the classic view', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await interactive(p);
  await p.keyboard.press('Control+k');
  await p.getByPlaceholder(/Search projects, skills, windows/).fill('classic');
  await p.keyboard.press('Enter');
  await p.waitForURL(url => url.pathname === '/', { waitUntil: 'commit' });
});

test('Photos opens the personal album without a project link', async t => {
  const p = await pageFor(t);
  await p.goto('/mac?app=photos');
  await interactive(p);
  const win = p.locator('.mac-window[aria-label="Photos"]');
  await win.getByRole('button', { name: /^My Photos/ }).first().click();
  const tiles = win.locator('button[data-src]');
  assert.equal(await tiles.count(), 9);
  assert.equal(await win.getByRole('button', { name: 'How I built it' }).count(), 0);
  await tiles.first().click();
  await win.getByRole('heading', { name: 'Statue of Liberty' }).waitFor();
  await win.getByText('1 of 9', { exact: true }).waitFor();
  assert.equal(await win.getByRole('button', { name: 'How I built it' }).count(), 0);
});

test('Terminal opens with its summary and still takes commands', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await interactive(p);
  await p.locator('#dock-terminal').click();
  const win = p.locator('.mac-window[aria-label="Terminal"]');
  await win.getByText('tomy@portfolio').waitFor();
  const input = win.getByLabel('Terminal command input');
  await input.fill('SHOW T');
  await p.keyboard.press('Tab');
  assert.match(await input.inputValue(), /^show tables/i);
  await input.fill('');
  await p.keyboard.press('Shift+Tab');
  assert(!(await input.evaluate(el => el === document.activeElement)), 'The keyboard can leave it');
  await input.fill('SHOW TABLES;');
  await p.keyboard.press('Enter');
  await win.getByText(/rows? in /).waitFor();
});

test('A bubble can be popped', async t => {
  const p = await pageFor(t);
  await p.addInitScript(() => localStorage.setItem('mac-wallpaper', 'bubbles'));
  await p.goto('/mac');
  await interactive(p);
  const popped = await p.waitForFunction(() => {
    const up = [...document.querySelectorAll('.wp-bubble')].find(b => b.style.visibility === 'visible' && b.getBoundingClientRect().top > 60);
    if (!up) return null;
    const from = up.getBoundingClientRect().top;
    up.click();
    return { up, from };
  });
  // Motion is held here, so it turns up somewhere else at once
  await p.waitForFunction(({ up, from }) => up.style.visibility === 'visible' && Math.abs(up.getBoundingClientRect().top - from) > 20, popped);
});

test('Skills shows where each one was used, and links to the job or project', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await interactive(p);
  await p.locator('#dock-skills').click();
  const win = p.locator('.mac-window[aria-label="Skills"]');
  const side = win.getByRole('navigation', { name: 'Skills' });
  const back = win.getByRole('button', { name: 'Back', exact: true });

  // Every skill is on the first page, and every place in the sidebar opens
  await win.getByRole('heading', { name: 'Skills', exact: true }).waitFor();
  assert.equal(await win.locator('section button[data-name]').count(), 28);
  for (const place of ['MEDsys', 'Revature', 'StoreOperations', 'ArtifyMe', 'Sparks', 'Local Chef']) {
    await side.getByRole('button', { name: place }).click();
    await win.getByRole('heading', { name: place, exact: true }).waitFor();
    assert(await win.getByRole('button', { name: /Open$/ }).count() > 3);
  }
  await win.getByRole('button', { name: 'See the job' }).click();
  await p.locator('.mac-window[aria-label="Experience"]').getByRole('heading', { name: /Local Chef|Intern/ }).first().waitFor();

  // A skill opened from Spotlight lands on its own page. Back returns to the row it came from.
  await p.keyboard.press('ControlOrMeta+k');
  await p.getByPlaceholder(/Search projects, skills, windows/).fill('SignalR');
  await p.keyboard.press('Enter');
  await win.getByRole('heading', { name: 'SignalR', exact: true }).waitFor();
  await win.getByRole('button', { name: /^LINQ/ }).click();
  await win.getByRole('heading', { name: 'LINQ', exact: true }).waitFor();
  await back.click();
  await win.getByRole('heading', { name: 'SignalR', exact: true }).waitFor();
  assert.equal(await p.evaluate(() => document.activeElement.dataset.name), 'LINQ');

  await win.getByRole('searchbox').fill('docker');
  assert.equal(await win.locator('button[data-name]').count(), 1);
  await win.getByRole('searchbox').fill('nothing like it');
  await win.getByText('No skills match').waitFor();
});

test('Experience never cuts off an employer, a school or a certificate', async t => {
  const p = await pageFor(t);
  await p.goto('/mac?app=experience');
  const win = p.locator('.mac-window[aria-label="Experience"]');
  for (const [section, first] of [['Work', 'MEDsys Software Solutions'], ['Education', 'University of the Virgin Islands'], ['Certificates', 'AWS Cloud Quest: Cloud Practitioner']]) {
    await win.getByRole('button', { name: new RegExp(`^${section}`) }).first().click();
    const name = win.getByRole('option').first().getByText(first, { exact: true });
    await name.waitFor();
    assert(await name.evaluate(el => el.scrollWidth <= el.clientWidth), first);
  }
});

test('A search field is ringed on its own box, not around its text', async t => {
  const p = await pageFor(t);
  for (const [app, label] of [['skills', 'Search skills'], ['projects', 'Search projects']]) {
    await p.goto(`/mac?app=${app}`);
    const field = p.getByLabel(label);
    await field.focus();
    const ring = await field.evaluate(el => [getComputedStyle(el).outlineStyle, getComputedStyle(el.closest('label')).outlineStyle]);
    assert.deepEqual(ring, ['none', 'solid'], label);
  }
});

for (const phone of [false, true]) {
  test(`A ${phone ? 'phone app' : 'Mac window'} has its content the first time it opens`, async t => {
    const p = await pageFor(t, { phone });
    await p.goto('/mac');
    await interactive(p);
    // Its code is fetched a moment after the view opens
    await p.waitForTimeout(2200);
    await p.waitForFunction(() => {
      const scripts = performance.getEntriesByType('resource').filter(r => r.name.endsWith('.js'));
      return performance.now() - Math.max(...scripts.map(r => r.responseEnd)) > 900;
    });
    for (const [id, name] of phone ? [['desk', 'My Desk'], ['photos', 'Photos']] : [['projects', 'Projects'], ['contact', 'Contact']]) {
      const parts = await p.evaluate(async ([id, name, phone]) => {
        document.querySelector(phone ? `button[data-app=${id}]` : `[data-dock-id=${id}]`).click();
        await new Promise(requestAnimationFrame);
        return document.querySelector(phone ? `#m-${id}` : `.mac-window[aria-label="${name}"]`).querySelectorAll('*').length;
      }, [id, name, phone]);
      assert(parts > 25, `${name}: ${parts}`);
      if (phone) await p.locator(`#m-${id} [data-home]`).tap();
      if (phone) await p.locator(`#m-${id}`).waitFor({ state: 'hidden' });
    }
  });
}
