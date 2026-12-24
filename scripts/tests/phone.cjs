const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive } = require('./browser.cjs');

test('An app on the phone runs to the bottom edge, with no home bar drawn on it', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  for (const app of ['about', 'experience']) {
    await p.locator(`nav [data-app=${app}]`).tap();
    const screen = p.locator(`#m-${app}`);
    await screen.waitFor();
    assert(await screen.evaluate(el => {
      const at = document.elementFromPoint(innerWidth / 2, innerHeight - 6);
      return el.contains(at) && ![...document.querySelectorAll('div, span')].some(x => {
        const r = x.getBoundingClientRect();
        return r.width > 100 && r.width < 200 && r.height > 3 && r.height < 7 && r.top > innerHeight - 30;
      });
    }), app);
    await screen.locator('[data-home]').tap();
    await screen.waitFor({ state: 'hidden' });
  }
});

async function shortPhone(t) {
  const p = await pageFor(t, { phone: true, viewport: { width: 320, height: 568 } });
  await p.goto('/mac');
  await interactive(p);
  const home = p.locator('.m-grid');
  await home.waitFor();
  await p.evaluate(() => document.fonts.ready);
  return { p, home };
}

function hit(el) {
  const b = el.getBoundingClientRect();
  return b.width >= 44 && b.height >= 44 && el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
}

test('Resume and Email show first on short phones, and the rest scrolls into reach', async t => {
  const { p, home } = await shortPhone(t);
  const sections = p.getByRole('navigation', { name: 'Sections' }).getByRole('button');
  assert.deepEqual(await sections.allInnerTexts(), ['About Me', 'Projects', 'Experience', 'Contact']);
  for (const button of await sections.all()) {
    assert(await button.evaluate(hit));
    assert(await button.evaluate(b => {
      const art = b.querySelector('img[alt=""]').getBoundingClientRect();
      const label = b.lastElementChild;
      const r = label.getBoundingClientRect();
      return art.width >= 44 && art.left >= 0 && art.right <= innerWidth &&
        r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth &&
        r.top >= art.bottom && r.bottom <= innerHeight && getComputedStyle(label).opacity === '1' &&
        label.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }));
  }
  for (const name of ['Classic view', 'Resume', 'Email']) {
    assert(await home.getByRole('button', { name, exact: true }).first().evaluate(hit), name);
  }
  const reach = async item => { await item.scrollIntoViewIfNeeded(); return item.evaluate(hit); };
  const gallery = home.getByRole('region', { name: 'Selected work' });
  assert(await reach(gallery.getByRole('button', { name: /All projects/ })));
  for (const name of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    const card = gallery.getByRole('link', { name, exact: true });
    assert(await reach(card));
    assert(await card.evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  assert(await reach(home.getByRole('link', { name: 'GitHub' })));
});

test('Short phones can reach Projects after returning from a card', async t => {
  const { p, home } = await shortPhone(t);
  await home.getByRole('link', { name: 'StoreOperations', exact: true }).click();
  await p.getByRole('button', { name: 'Portfolio' }).click();
  await home.waitFor();
  await interactive(p);
  await p.locator('[data-app=work]').click();
  const project = p.locator('#m-work a[href="/project/StoreOperations"]').first();
  await project.scrollIntoViewIfNeeded();
  await p.waitForFunction(hit, await project.elementHandle());
  const scrollBottom = await project.evaluate(el => {
    while (el && getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
    return el.getBoundingClientRect().bottom;
  });
  assert.equal(scrollBottom, 568);
});

test('Phone gallery opens each project directly and All projects opens the list', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  const gallery = p.getByRole('region', { name: 'Selected work' });
  for (const name of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    await interactive(p);
    await gallery.getByRole('link', { name, exact: true }).tap();
    await p.waitForURL(`/project/${name}`);
    await p.getByRole('button', { name: 'Portfolio' }).tap();
    await gallery.waitFor();
    assert.equal(new URL(p.url()).hash, '');
  }
  await gallery.getByRole('button', { name: /All projects/ }).tap();
  await p.locator('#m-work').waitFor();
  assert.equal(new URL(p.url()).hash, '#work');
});

test('Phone Dock resumes Projects but All projects restores every card from the top', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  const dockProjects = p.locator('[data-app=work]');
  const projects = p.locator('#m-work');
  const goHome = async () => {
    await projects.locator('[data-home]').tap();
    await projects.waitFor({ state: 'hidden' });
  };
  const all = p.getByRole('region', { name: 'Selected work' }).getByRole('button', { name: /All projects/ });
  const links = projects.getByRole('link');
  const mobile = projects.getByRole('button', { name: 'Mobile', exact: true });
  const scroller = projects.locator('div').filter({ has: p.getByRole('heading', { name: 'Projects' }) }).first();
  await dockProjects.tap();
  await mobile.tap();
  await goHome();
  await dockProjects.tap();
  await projects.waitFor();
  assert.equal(await mobile.getAttribute('aria-pressed'), 'true');
  await links.first().waitFor();
  assert.equal(await links.count(), 1);
  await goHome();
  await all.tap();
  await projects.getByRole('button', { name: 'All', exact: true, pressed: true }).waitFor();
  await links.nth(2).waitFor();
  assert.equal(await links.count(), 3);
  assert.equal(await mobile.getAttribute('aria-pressed'), 'false');
  const compactTitle = projects.locator('div[aria-hidden=true]').filter({ hasText: /^Projects$/ });
  const waitForTitle = async opacity => {
    const title = await compactTitle.elementHandle();
    await p.waitForFunction(([el, opacity]) => getComputedStyle(el).opacity === opacity, [title, opacity]);
  };
  await scroller.evaluate(el => { el.scrollTop = 160; });
  await waitForTitle('1');
  await goHome();
  await dockProjects.tap();
  await projects.waitFor();
  assert.equal(await scroller.evaluate(el => el.scrollTop), 160);
  await waitForTitle('1');
  await goHome();
  await all.tap();
  await projects.waitFor();
  assert.equal(await scroller.evaluate(el => el.scrollTop), 0);
  await waitForTitle('0');
});

for (const widget of ['Weather', 'Photos']) {
  test(`Home and Back from ${widget}, opened in About Me, lead to its own icon`, async t => {
    const p = await pageFor(t, { phone: true });
    await p.goto('/mac');
    await interactive(p);
    const about = p.locator('nav button[data-app=about]');
    const icon = p.locator(`button[data-app=${widget.toLowerCase()}]`);
    const screen = p.locator(`#m-${widget.toLowerCase()}`);
    for (const exit of ['Home', 'Back']) {
      await about.tap();
      await p.locator('#m-about').getByRole('button', { name: new RegExp(`^${widget}`) }).tap();
      await screen.waitFor();
      assert.equal(new URL(p.url()).hash, `#${widget.toLowerCase()}`);
      if (widget === 'Photos') {
        // The widget opens its current picture. Home lives one level up.
        const library = screen.getByRole('button', { name: 'Back to photos' });
        await library.waitFor();
        if (exit === 'Home') await library.tap();
      }
      if (exit === 'Home') await screen.locator('[data-home]').tap();
      else await p.goBack({ waitUntil: 'commit' });
      await screen.waitFor({ state: 'hidden' });
      assert(await icon.evaluate(button => document.activeElement === button));
      assert.equal(new URL(p.url()).hash, '');
    }
  });
}

test('Every project card on the phone shows its whole line', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  await p.locator('nav [data-app=work]').tap();
  for (const line of ['An online store, and the console that runs it', 'AI paintings from your own sketches', 'A social network for creative ideas']) {
    const text = p.locator('#m-work').getByText(line, { exact: true });
    await text.waitFor();
    assert(await text.evaluate(el => el.scrollWidth <= Math.max(el.clientWidth, el.offsetWidth)), line);
  }
});

test('A date or a name like SQL Server never splits over two lines', async t => {
  for (const width of [360, 390, 430]) {
    const p = await pageFor(t, { phone: true, viewport: { width, height: 844 } });
    await p.goto('/');
    const split = await p.evaluate(() => {
      const found = [];
      const texts = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
      for (let n = texts.nextNode(); n; n = texts.nextNode()) {
        if (!n.parentElement.checkVisibility()) continue;
        for (const m of n.data.matchAll(/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s\d{4}|SQL\sServer/g)) {
          const range = document.createRange();
          range.setStart(n, m.index);
          range.setEnd(n, m.index + m[0].length);
          const tops = [...range.getClientRects()].filter(r => r.width > 1).map(r => r.top);
          if (Math.max(...tops) - Math.min(...tops) > 8) found.push(n.data.trim().slice(0, 50));
        }
      }
      return found;
    });
    assert.deepEqual(split, [], `At ${width}`);
  }
});

test('The apps on the phone are drawn at one size', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  const [skills, , desk, ...tiles] = await p.locator('button[data-app=skills]').evaluate(b => [...b.parentElement.children].map(c => (c.querySelector('img') ?? c.firstElementChild).getBoundingClientRect().width));
  assert.equal(tiles.length, 4);
  // The drawn icons' files keep a margin of a sixteenth on each side
  for (const width of [desk, ...tiles]) assert(Math.abs(width - skills * .875) < 1, `${width} beside ${skills * .875}`);
});

test('My Desk, Photos and Weather open from their own icons', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  const mac = p.getByRole('region', { name: "Tomy's Mac" });
  for (const [id, name] of [['desk', 'My Desk'], ['photos', 'Photos'], ['weather', 'Weather']]) {
    const icon = mac.locator(`button[data-app=${id}]`);
    assert.equal((await icon.innerText()).trim(), name);
    await icon.tap();
    const app = p.locator(`#m-${id}`);
    await app.waitFor();
    await p.waitForFunction(id => document.activeElement === document.querySelector(`#m-${id} [data-home]`), id);
    assert.equal(new URL(p.url()).pathname, '/mac');
    await app.locator('[data-home]').tap();
    await app.waitFor({ state: 'hidden' });
    await p.waitForFunction(el => document.activeElement === el, await icon.elementHandle());
  }
  await mac.locator('button[data-app=desk]').tap();
  const desk = p.locator('#m-desk');
  await desk.locator('[data-thing=badge]').press('Enter');
  await desk.getByRole('heading', { name: 'Software Engineer I' }).waitFor();
  await desk.getByRole('button', { name: 'Back to my desk' }).tap();
  // The phone on it puts the app away: this already is the phone
  await desk.locator('[data-thing=myphone]').press('Enter');
  await desk.waitFor({ state: 'hidden' });
  assert.equal(new URL(p.url()).pathname, '/mac');
});
