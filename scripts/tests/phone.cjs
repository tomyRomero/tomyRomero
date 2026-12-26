const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MAC, pageFor, interactive } = require('./browser.cjs');

test('An app on the phone runs to the bottom edge, under the home bar', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  for (const app of ['about', 'experience']) {
    await p.locator(`nav [data-app=${app}]`).tap();
    const screen = p.locator(`#m-${app}`);
    await screen.waitFor();
    assert(await screen.evaluate(el => el.contains(document.elementFromPoint(30, innerHeight - 6))), app);
    await screen.locator('[data-home]').tap();
    await screen.waitFor({ state: 'hidden' });
  }
});

const SCREENS = [[320, 568], [390, 664], [430, 932], [667, 375], [731, 285], [844, 390], [744, 1040], [820, 1100], [1180, 740]];

test('The whole home screen shows at once on every phone and tablet, each way up', async t => {
  for (const [width, height] of SCREENS) {
    const p = await pageFor(t, { phone: true, viewport: { width, height } });
    await p.goto('/mac');
    await interactive(p);
    await p.evaluate(() => document.fonts.ready);
    const found = await p.locator('nav:has([data-app=work])').evaluate(nav => {
      const home = nav.closest('[class*="home_home"]'), wrong = [];
      const all = [...home.querySelectorAll('button, a')].filter(el => !el.closest('[inert]'));
      for (const el of all) {
        const r = el.getBoundingClientRect(), name = el.getAttribute('aria-label') ?? el.textContent.trim();
        if (r.width < 44 || r.height < 44) wrong.push(`${name} is ${r.width} by ${r.height}`);
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) wrong.push(`${name} is cut off`);
        if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) wrong.push(`${name} is covered`);
      }
      for (const el of home.querySelectorAll('h1, p')) if (el.scrollWidth > el.clientWidth) wrong.push(`${el.textContent} is cut off`);
      return { wrong, names: all.map(el => el.getAttribute('aria-label') ?? el.textContent.trim()), dock: [...nav.querySelectorAll('button')].map(b => b.textContent.trim()) };
    });
    assert.deepEqual(found.wrong, [], `At ${width} by ${height}`);
    assert.deepEqual(found.dock, ['About Me', 'Projects', 'Experience', 'Contact']);
    for (const name of ['Resume', 'Email', 'StoreOperations', 'ArtifyMe', 'Sparks', 'Skills', 'My Desk', 'Photos', 'Weather', 'GitHub', 'LinkedIn', 'Classic']) assert(found.names.includes(name), name);
    await p.close();
  }
});

test('Short phones can reach Projects after returning from a project', async t => {
  const p = await pageFor(t, { phone: true, viewport: { width: 320, height: 568 } });
  await p.goto('/mac');
  await interactive(p);
  await p.locator('nav [data-app=work]').click();
  const project = p.locator('#m-work a[href="/project/StoreOperations"]').first();
  await project.click();
  await p.getByRole('region', { name: 'StoreOperations', exact: true }).getByRole('button', { name: 'Projects' }).click();
  await p.locator('#m-work').waitFor();
  await project.scrollIntoViewIfNeeded();
  await p.waitForFunction(el => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
  }, await project.elementHandle());
  const scrollBottom = await project.evaluate(el => {
    while (el && getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
    return el.getBoundingClientRect().bottom;
  });
  assert.equal(scrollBottom, 568);
});

test('Each project is an app with its own address, and Home leads back to its icon', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  for (const name of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    const icon = p.getByRole('button', { name, exact: true });
    await icon.tap();
    const app = p.getByRole('region', { name, exact: true });
    await app.getByRole('heading', { name, exact: true }).waitFor();
    assert.equal(new URL(p.url()).hash, `#${name}`);
    await app.locator('[data-home]').tap();
    await app.waitFor({ state: 'hidden' });
    assert.equal(new URL(p.url()).hash, '');
    await p.waitForFunction(el => document.activeElement === el, await icon.elementHandle());
  }
  await p.goto('/mac#Sparks');
  await p.reload();
  await p.getByRole('region', { name: 'Sparks', exact: true }).getByRole('heading', { name: 'Sparks', exact: true }).waitFor();
});

test('Projects on the phone keeps its filter and its place', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  const dockProjects = p.locator('[data-app=work]');
  const projects = p.locator('#m-work');
  const goHome = async () => {
    await projects.locator('[data-home]').tap();
    await projects.waitFor({ state: 'hidden' });
  };
  const links = projects.getByRole('link', { name: /^How I built it/ });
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
  await projects.getByRole('button', { name: 'All', exact: true }).tap();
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
  const widths = await p.locator('button[data-app=skills]').evaluate(b => [...b.parentElement.children].map(icon => {
    const shown = icon.querySelector('[class*="tile"]') ?? icon.querySelector('img');
    // The drawn icons' files keep a margin of a sixteenth on each side, all but the desk's
    return shown.getBoundingClientRect().width * (shown.matches('img') && icon.dataset.app !== 'desk' ? .875 : 1);
  }));
  assert.equal(widths.length, 11);
  for (const width of widths) assert(Math.abs(width - widths[0]) < 1, String(widths));
});

test('My Desk, Photos and Weather open from their own icons', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  const mac = p.locator(MAC);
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
  await desk.getByRole('button', { name: 'Back to My Desk' }).tap();
  // The phone on it puts the app away: this already is the phone
  await desk.locator('[data-thing=iphone]').press('Enter');
  await desk.waitFor({ state: 'hidden' });
  assert.equal(new URL(p.url()).pathname, '/mac');
});

test('Whatever an app ends with can be scrolled clear of the home bar', async t => {
  for (const [width, height] of [[320, 568], [402, 714], [844, 390], [820, 1100]]) {
    const p = await pageFor(t, { phone: true, viewport: { width, height } });
    await p.goto('/mac');
    await interactive(p);
    // All but the desk, which shows whole, and Classic, which is the page
    const ids = await p.locator('button[data-app]').evaluateAll(all => [...new Set(all.map(el => el.dataset.app))].filter(id => id !== 'desk' && id !== 'classic'));
    for (const id of ids) {
      await p.locator(`button[data-app="${id}"]`).first().tap();
      const app = p.locator(`[id="m-${id}"]`);
      await app.waitFor();
      const covered = await app.evaluate(el => {
        for (const x of el.querySelectorAll('*')) if (x.scrollHeight > x.clientHeight) x.scrollTop = x.scrollHeight;
        const bar = document.querySelector('[data-bar] i').getBoundingClientRect();
        return [...el.querySelectorAll('button, a')].filter(x => {
          const r = x.getBoundingClientRect();
          return r.width && r.left < bar.right && r.right > bar.left && r.top < bar.bottom && r.bottom > bar.top && getComputedStyle(x).visibility === 'visible';
        }).map(x => x.getAttribute('aria-label') ?? x.textContent);
      });
      assert.deepEqual(covered, [], `${id} at ${width}`);
      await p.keyboard.press('Escape');
      if (await app.isVisible()) await p.goBack();
      await app.waitFor({ state: 'hidden' });
    }
  }
});

test("The moon on a project's app changes the theme and leaves the app open", async t => {
  for (const width of [320, 390]) {
    const p = await pageFor(t, { phone: true, viewport: { width, height: 664 } });
    await p.goto('/mac#StoreOperations');
    await interactive(p);
    const moon = p.getByRole('region', { name: 'StoreOperations' }).getByRole('button', { name: /^Switch to/ });
    const before = await p.evaluate(() => document.documentElement.dataset.theme);
    await moon.tap();
    await p.waitForFunction(was => document.documentElement.dataset.theme !== was, before);
    assert.equal(new URL(p.url()).hash, '#StoreOperations');
    assert(await moon.isVisible());
  }
});

test('Every app on the phone has the same dark behind it, and Home and the light switch in the same bar', async t => {
  const p = await pageFor(t, { phone: true });
  for (const id of ['about', 'work', 'experience', 'contact', 'skills', 'photos']) {
    await p.goto(`/mac?app=${id}`);
    const app = p.locator(`#m-${id}`);
    await app.locator('[data-home]').waitFor();
    const behind = await p.evaluate(() => document.elementsFromPoint(4, innerHeight - 60).map(x => getComputedStyle(x).backgroundColor).find(c => c !== 'rgba(0, 0, 0, 0)'));
    assert.equal(behind, 'rgb(20, 20, 22)', id);
    const { x, y } = await app.locator('[data-home]').boundingBox();
    assert.deepEqual([x, y], [2, 0], id);
    await app.getByRole('button', { name: /^Switch to/ }).waitFor();
  }
});

test('The hint about swiping up waits for an app without buttons under it', async t => {
  const p = await pageFor(t, { phone: true, motion: true });
  await p.goto('/mac');
  await interactive(p);
  const shown = () => p.getByText('Swipe up to go home').evaluate(el => getComputedStyle(el.parentElement).opacity === '1');
  for (const [id, seen] of [['contact', false], ['resume', false], ['experience', true]]) {
    await p.locator(`button[data-app=${id}]`).first().tap();
    await p.locator(`#m-${id}`).waitFor();
    await p.waitForTimeout(1400);
    assert.equal(await shown(), seen, id);
    if (!seen) { await p.locator(`#m-${id} [data-home]`).tap(); await p.locator(`#m-${id}`).waitFor({ state: 'hidden' }); }
  }
});

test('The albums in Photos are a finger tall on the phone', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac#photos');
  await interactive(p);
  const heights = await p.locator('#m-photos').getByRole('group', { name: 'Albums' }).getByRole('button').evaluateAll(all => all.map(x => x.getBoundingClientRect().height));
  assert(heights.length > 3 && heights.every(h => h >= 44), String(heights));
});

test('On the smallest phone no name or address runs into another', async t => {
  const small = { phone: true, viewport: { width: 320, height: 568 } };
  let p = await pageFor(t, small);
  await p.goto('/mac#experience');
  await interactive(p);
  await p.waitForFunction(() => document.querySelector('#m-experience')?.innerText.includes('Now'));
  const names = await p.locator('#m-experience').evaluate(el => {
    const line = [...el.querySelectorAll('div')].filter(d => ['Local Chef', 'Revature', 'Now'].every(n => [...d.children].some(c => c.textContent === n))).pop();
    return [...line.children].filter(c => /^[A-Z]/.test(c.textContent)).map(c => { const range = document.createRange(); range.selectNodeContents(c); const r = range.getBoundingClientRect(); return [c.textContent, r.left, r.right, r.bottom - line.parentElement.getBoundingClientRect().bottom]; }).sort((a, b) => a[1] - b[1]);
  });
  assert(names.length >= 4, JSON.stringify(names));
  names.forEach(([name, left, , below], i) => {
    assert(!i || left - names[i - 1][2] > 4, `${names[i - 1]?.[0]} runs into ${name}`);
    assert(below < -6, `${name} runs out of its box`);
  });

  p = await pageFor(t, small);
  await p.goto('/mac#contact');
  await interactive(p);
  const lines = await p.locator('#m-contact').getByText(/@hotmail/).last().evaluate(el => {
    const range = document.createRange(), out = {};
    for (const node of [...el.childNodes].filter(n => n.nodeType === 3)) for (let i = 0; i < node.length; i++) {
      range.setStart(node, i); range.setEnd(node, i + 1);
      const top = Math.round(range.getBoundingClientRect().top);
      out[top] = (out[top] ?? '') + node.data[i];
    }
    return Object.values(out);
  });
  assert(lines.length === 1 || (lines.length === 2 && lines[1].startsWith('@')), JSON.stringify(lines));
});
