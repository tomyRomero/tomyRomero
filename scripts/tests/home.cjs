const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MAC, DESK, pageFor, interactive, tab } = require('./browser.cjs');

const macOf = p => p.locator(MAC);
const openMac = p => p.getByRole('link', { name: /^Open My (Mac|iPhone|iPad)$/ }).first();
const atHome = url => url.pathname === '/';

test('The page reads without JavaScript, the job before the projects', async t => {
  const p = await pageFor(t);
  const html = await (await p.request.get('/')).text();
  const at = ['Software Engineer I', 'Reporting tools, data entry forms', 'Revature', 'StoreOperations', 'Write to me'].map(x => html.indexOf(x));
  assert(at.every(i => i > 0), String(at));
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
});

for (const [name, options] of [
  ['My Mac', {}], ['My iPad', { viewport: { width: 720, height: 900 } }], ['My iPhone', { viewport: { width: 720, height: 560 } }],
  ['My iPhone', { phone: true }], ['My iPad', { phone: true, viewport: { width: 820, height: 1100 } }], ['My iPad', { phone: true, viewport: { width: 1180, height: 740 } }],
]) {
  const { width, height } = options.viewport ?? {};
  test(`It is ${name} everywhere${options.phone ? ' for a finger' : ''}${width ? ` at ${width} by ${height}` : ''}`, async t => {
    const p = await pageFor(t, options);
    await p.goto('/');
    await interactive(p);
    const links = p.locator('a[href="/mac"]:visible');
    const said = await links.evaluateAll(all => all.map(a => (a.getAttribute('aria-label') ?? a.innerText).trim()));
    assert(said.length > 1 && said.every(x => x.includes(name)), String(said));
    await p.getByRole('link', { name: `Open ${name}` }).first().click();
    await p.waitForURL('/mac');
    await p.getByRole('region', { name, exact: true }).waitFor();
    await p.waitForFunction(name => document.title.startsWith(`${name} · `), name);
    assert.equal(await p.locator('[data-bar]').count(), name === 'My Mac' ? 0 : 1);
  });
}

test('What the Mac or the desk opened over waits with its pictures', async t => {
  for (const path of ['/mac', '/desk', '/']) {
    const p = await pageFor(t);
    await p.goto(path, { waitUntil: 'commit' });
    const shown = () => p.locator('#projects img[loading=lazy]').first().evaluate(el => getComputedStyle(el).display !== 'none');
    assert.equal(await shown(), path === '/', path);
    await p.waitForFunction(() => !document.querySelector('[data-alone]'));
    assert(await shown(), path);
  }
});

test('The Mac in the tile is the one that opens, and it keeps its windows', async t => {
  const p = await pageFor(t);
  await p.goto('/');
  await interactive(p);
  const mac = p.locator('[class*="home_mac__"]');
  await mac.locator('.mac-window').first().waitFor();
  assert(await mac.evaluate(el => el.inert), 'The small Mac takes no focus or clicks');
  const small = await mac.boundingBox();
  assert(small.width < 900);

  await openMac(p).click();
  await p.waitForURL('/mac');
  await p.waitForTimeout(700);   // nothing else comes up once it has grown
  const open = () => mac.locator('.mac-window').evaluateAll(all => all.map(w => w.getAttribute('aria-label')).sort());
  assert.deepEqual(await open(), ['Skills', 'Terminal']);
  assert.deepEqual(await mac.boundingBox(), { x: 0, y: 0, width: 1440, height: 900 });
  await p.locator('[data-dock-id="contact"]').click();
  await p.locator('.mac-window[aria-label="Contact"] textarea').fill('A draft');

  await macOf(p).getByRole('button', { name: 'Classic' }).click();
  await p.waitForURL(atHome);
  assert(await openMac(p).evaluate(el => document.activeElement === el));
  await openMac(p).press('Enter');
  await p.waitForURL('/mac');
  assert.equal(await p.locator('.mac-window[aria-label="Contact"] textarea').inputValue(), 'A draft');
  await p.goBack();
  await p.waitForURL(atHome);
});

for (const phone of [false, true]) {
  test(`A project opens in place and Back steps out of it on ${phone ? 'phone' : 'desktop'}`, async t => {
    const p = await pageFor(t, { phone });
    await p.goto('/');
    await interactive(p);
    const opener = p.getByRole('link', { name: 'How I built it: ArtifyMe' });
    const sheet = p.getByRole('dialog', { name: 'ArtifyMe' });
    await opener.click();
    await sheet.waitFor();
    assert.equal(new URL(p.url()).pathname, '/');
    await p.goBack();
    await sheet.waitFor({ state: 'hidden' });
    assert(await opener.evaluate(el => document.activeElement === el));

    await opener.click();
    await sheet.getByRole('link', { name: 'See the whole project' }).click();
    await p.waitForURL('/project/ArtifyMe');
    await p.getByRole('button', { name: 'Back to Classic' }).click();
    await p.waitForURL(atHome);
    await sheet.waitFor();
    await sheet.getByRole('button', { name: 'Close' }).click();
    await sheet.waitFor({ state: 'hidden' });
    assert(await opener.evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'The page is where it was left');
  });
}

test('The Mac in its tile leads with the skills, not the projects', async t => {
  const p = await pageFor(t, { motion: true });
  await p.goto('/');
  await interactive(p);
  const mac = p.locator('[class*="home_mac__"]');
  await mac.locator('.mac-window').first().waitFor();
  const open = await mac.locator('.mac-window').evaluateAll(all => all.map(w => w.getAttribute('aria-label')));
  assert.equal(open[0], 'Skills');
  assert(!open.includes('Projects'));
  // Its demo types a query, and used to open a project after it
  await mac.getByText('SELECT name, issuer FROM certifications;').first().waitFor();
  await p.waitForTimeout(5500);
  assert.equal(await mac.locator('.mac-window[aria-label="Projects"]').count(), 0);
});

test('In its tile the Mac shows its whole menu bar, and Skills leaves the widgets clear', async t => {
  for (const [width, height] of [[1000, 760], [1180, 760], [1259, 800], [1440, 900], [1920, 1080]]) {
    const p = await pageFor(t, { viewport: { width, height } });
    await p.goto('/');
    await interactive(p);
    const mac = p.locator('[class*="home_mac__"]');
    await mac.getByText('My core stack, database to screen').waitFor();
    await mac.getByLabel('Clock. Open Calendar').waitFor();
    const seen = await mac.evaluate(layer => {
      const box = layer.getBoundingClientRect(), scale = box.width / innerWidth;
      const radius = parseFloat(layer.style.clipPath.split('round')[1]) * scale;
      // How far inside the rounded corners the top of the first and last menu text is
      const texts = [...layer.querySelectorAll('.mac-menubar button')].map(b => {
        const range = document.createRange(); range.selectNodeContents(b);
        const r = range.getBoundingClientRect();   // a line of text is a fifth taller than its letters
        return { left: r.left, right: r.right, top: r.top + r.height * .2, width: r.width };
      }).filter(r => r.width);
      const inside = (dx, dy) => dx >= radius || dy >= radius || Math.hypot(radius - dx, radius - dy) <= radius;
      const first = texts[0], last = texts[texts.length - 1];
      const skills = layer.querySelector('.mac-window[aria-label="Skills"]').getBoundingClientRect();
      const clock = layer.querySelector('[aria-label="Clock. Open Calendar"]').getBoundingClientRect();
      const line = layer.querySelector('[class*="hero"] p'), icon = [...layer.querySelectorAll('[class*="hero"] button')].find(b => b.offsetWidth);
      const text = document.createRange(); text.selectNodeContents(line);
      return {
        left: inside(first.left - box.left, first.top - box.top), right: inside(box.right - last.right, last.top - box.top),
        widgets: skills.right <= clock.left, banner: text.getBoundingClientRect().right <= icon.getBoundingClientRect().left,
      };
    });
    assert.deepEqual(seen, { left: true, right: true, widgets: true, banner: true }, `${width}x${height}`);
  }
});

test('The bar brings in the name and Resume once the introduction has scrolled away', async t => {
  for (const phone of [false, true]) {
    const p = await pageFor(t, { phone });
    await p.goto('/');
    await interactive(p);
    const bar = p.locator('header').first();
    const own = [bar.getByRole('link', { name: 'Tomy F. Romero' }), bar.getByRole('link', { name: 'Resume', exact: true })];
    const edge = async () => { const r = await bar.locator('a[href="/mac"]').boundingBox(); return Math.round(r.x + r.width); };
    const wrap = await p.locator('#top').boundingBox();
    for (const x of own) assert.equal(await x.count(), 0, 'Not twice on the first screen');
    assert(Math.abs(await edge() - (wrap.x + wrap.width)) <= 1, 'What is left ends where the page does');
    await p.locator('#experience').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    for (const x of own) await x.waitFor();
    const resume = await own[1].boundingBox();
    assert(await edge() < resume.x && resume.x + resume.width <= wrap.x + wrap.width + 1);
    await p.locator('#top').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await own[1].waitFor({ state: 'hidden' });
  }
});

test('On a phone the job comes right after the introduction', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/');
  const top = async sel => (await p.locator(sel).first().boundingBox()).y;
  const [intro, job, mac] = [await top('[aria-label="Introduction"]'), await top('section[aria-label="My job"]'), await top('[class*="home_macTile"]')];
  assert(intro < job && job < mac, `${intro} ${job} ${mac}`);
});

test('Whatever covers the Mac goes when Back leaves it', async t => {
  const p = await pageFor(t);
  await p.goto('/');
  await interactive(p);
  const covers = [
    ['Spotlight search', () => p.keyboard.press('Control+k')],
    [/^Screenshot viewer/, async () => {
      await p.locator('[data-dock-id="projects"]').click();
      const projects = p.locator('.mac-window[aria-label="Projects"]');
      await projects.getByRole('button', { name: /Sparks/ }).first().click();
      await projects.getByRole('button', { name: /full size/ }).click();
    }],
    ['Download resume?', () => p.evaluate(() => dispatchEvent(new Event('resume:request')))],
  ];
  for (const [name, open] of covers) {
    await openMac(p).click();
    await p.waitForURL('/mac');
    await macOf(p).locator('.mac-window').first().waitFor();
    await open();
    const cover = p.getByRole(name === 'Download resume?' ? 'alertdialog' : 'dialog', { name });
    await cover.waitFor();
    await p.goBack();
    await p.waitForURL(atHome);
    await cover.waitFor({ state: 'detached' });
    const was = await p.evaluateHandle(() => document.activeElement);
    await p.keyboard.press(tab);
    assert(await was.evaluate(el => el !== document.activeElement), `Tab moves on after ${name}`);
  }
});

test('Light or dark is one choice for the page, the Mac and the project pages', async t => {
  const p = await pageFor(t);
  const theme = () => p.locator('html').getAttribute('data-theme');
  await p.goto('/');
  await interactive(p);
  assert.equal(await theme(), 'dark');
  await p.getByRole('button', { name: 'Switch to light mode' }).first().click();
  assert.equal(await theme(), 'light');
  await openMac(p).click();
  await p.waitForURL('/mac');
  await macOf(p).getByRole('button', { name: 'Switch to dark mode' }).first().click();
  assert.equal(await theme(), 'dark');
  await p.goto('/project/Sparks');
  await p.getByRole('button', { name: 'Switch to light mode' }).click();
  await p.getByRole('button', { name: 'Back to Classic' }).click();
  await p.waitForURL(atHome);
  assert.equal(await theme(), 'light');
  await p.reload();
  assert.equal(await theme(), 'light');
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`Nothing is cut off sideways at ${width}px`, async t => {
    const p = await pageFor(t, { phone: width < 700, viewport: { width, height: 800 } });
    await p.goto('/');
    await interactive(p);
    const wide = () => p.locator('#top').evaluate(top => {
      const page = top.parentElement;
      page.scrollLeft = 200;
      const slides = page.scrollLeft;
      page.scrollLeft = 0;
      return [...page.querySelectorAll('h1, h2, h3, p, a, button, dt, dd, li')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width && !el.closest('.sr-only') && getComputedStyle(el).visibility === 'visible' && (r.left < -1 || r.right > innerWidth + 1);
      }).map(el => el.textContent.slice(0, 40)).concat(slides ? `The page slides ${slides}px` : []);
    });
    assert.deepEqual(await wide(), []);
    // Once more with the name and Resume in the bar
    await p.locator('#experience').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await p.locator('header').getByRole('link', { name: /Resume/ }).waitFor();
    await p.waitForFunction(() => !document.getAnimations().some(a => a.constructor.name === 'CSSTransition' && a.playState === 'running'));
    assert.deepEqual(await wide(), []);
  });
}

test('The band under the small Mac stays slim at every window size', async t => {
  const p = await pageFor(t);
  await p.goto('/');
  for (const [width, height] of [[1280, 720], [1440, 900], [1512, 860], [1728, 1000], [1920, 1080]]) {
    await p.setViewportSize({ width, height });
    const band = p.locator('[class*="home_caption"]').first();
    await p.waitForFunction(() => document.querySelector('[class*="home_caption"]').getBoundingClientRect().height <= 82, null, { timeout: 3000 })
      .catch(async () => assert.fail(`${(await band.boundingBox()).height} high at ${width}`));
  }
});

test('Every view prints as the whole page, in light colors', async t => {
  const p = await pageFor(t);
  for (const view of ['/', '/mac', '/desk']) {
    await p.goto(view);
    await p.locator('#experience').waitFor({ state: 'attached' });
    await p.waitForTimeout(500);
    await p.emulateMedia({ media: 'print' });
    for (const id of ['experience', 'projects', 'skills', 'contact']) assert(await p.locator(`#${id}`).isVisible(), `${id} from ${view}`);
    for (const place of [MAC, DESK]) assert.equal(await p.locator(place).isVisible(), false, `${place} from ${view}`);
    assert.equal(await p.getByText('Skip to content').isVisible(), false);
    const [color, cut] = await p.locator('#experience').evaluate(el => {
      const outer = el.closest('[data-view]');
      return [getComputedStyle(el).color, outer.scrollHeight - outer.clientHeight];
    });
    assert.equal(color, 'rgb(23, 24, 28)');
    assert(cut <= 1, `nothing is cut off from ${view}: ${cut}`);
    await p.emulateMedia({ media: null });
  }
});

test('Leaving the Mac, it shrinks into its tile and never fills the window again', async t => {
  const p = await pageFor(t, { motion: true });
  await p.goto('/');
  await interactive(p);
  await p.locator('[class*=macTile] a[href="/mac"]').click();
  await p.waitForURL('/mac');
  await p.locator('.mac-window').first().waitFor();
  await p.waitForTimeout(900);
  const boxes = await p.locator(MAC).evaluate(el => new Promise(done => {
    const seen = [];
    // The page changes size on the way, as it does when its scroll bar comes back
    setTimeout(() => { el.previousElementSibling.style.paddingBottom = '9px'; }, 200);
    const start = performance.now();
    const look = () => {
      const r = el.getBoundingClientRect();
      seen.push([r.width, r.x]);
      if (performance.now() - start > 1500) done(seen); else requestAnimationFrame(look);
    };
    [...el.querySelectorAll('button')].find(b => /^Classic$/.test(b.textContent)).click();
    requestAnimationFrame(look);
  }));
  const at = boxes.at(-1)[1];
  for (let i = 1; i < boxes.length; i++) {
    assert(boxes[i][0] <= boxes[i - 1][0] + 1, `${boxes[i - 1][0]} wide, then ${boxes[i][0]}`);
    assert(boxes[i][1] <= at + 1, `slid past its tile: ${boxes[i][1]}, not ${at}`);
  }
  assert(boxes.at(-1)[0] < 1000);
});
