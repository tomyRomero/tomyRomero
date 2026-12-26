const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive, openAbout } = require('./browser.cjs');

async function spotlightProject(p, title) {
  await p.keyboard.press('Control+k');
  const search = p.getByPlaceholder(/Search projects, skills, windows/);
  await search.fill(title);
  await search.press('Enter');
}

test('Switching windows in the Dock preserves the Spotlight project and search query', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  const projects = p.locator('.mac-window[aria-label="Projects"]');
  const focusAbout = p.locator('[data-dock-id="about"]');
  await openAbout(p);
  const search = projects.getByRole('searchbox');
  await p.locator('[data-dock-id="projects"]').click();
  await projects.getByRole('button', { name: /^Mobile apps/ }).click();
  await projects.getByRole('heading', { name: 'Mobile apps', exact: true }).waitFor();
  await search.fill('Sparks');
  await focusAbout.click();
  await spotlightProject(p, 'StoreOperations');
  const detail = projects.getByRole('heading', { name: 'StoreOperations', exact: true }).first();
  await detail.waitFor();
  await focusAbout.click();
  await p.locator('[data-dock-id="projects"]').click();
  await detail.waitFor();
  await projects.getByRole('button', { name: 'Back', exact: true }).click();
  await projects.getByRole('heading', { name: 'Mobile apps', exact: true }).waitFor();
  assert.equal(await search.inputValue(), 'Sparks');
  await search.clear();
  await projects.getByRole('button', { name: /^All projects/ }).click();
  await projects.getByRole('heading', { name: 'All projects', exact: true }).waitFor();
  assert.equal(await search.inputValue(), '');
  await projects.getByText('3 projects').waitFor();
});

test('Desktop Spotlight opens each project and Back returns to the project list', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  const projects = p.locator('.mac-window[aria-label="Projects"]');
  for (const title of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    await spotlightProject(p, title);
    await projects.getByRole('heading', { name: title, exact: true }).first().waitFor();
    await projects.getByRole('button', { name: 'Back', exact: true }).click();
    await projects.getByRole('heading', { name: 'All projects', exact: true }).waitFor();
  }
});

test('StoreOperations offers the demo on demand with a text equivalent', async t => {
  const p = await pageFor(t, { phone: true });
  const requests = [];
  p.on('request', request => requests.push(request.url()));
  await p.goto('/project/StoreOperations');
  const video = p.getByRole('link', { name: /Watch a demo order/ });
  const transcriptLink = p.getByRole('link', { name: 'Transcript' });
  for (const link of [video, transcriptLink]) {
    await link.tap({ trial: true });
    const { width, height } = await link.boundingBox();
    assert(width >= 44 && height >= 44, 'Walkthrough links need a 44px touch target');
  }
  const url = await video.evaluate(link => link.href);
  assert.equal(new URL(url).origin, new URL(p.url()).origin);
  assert(!requests.includes(url), 'The walkthrough should load only on request');
  const response = await p.request.get(url);
  assert.equal(response.status(), 200);
  assert.match(response.headers()['content-type'], /^video\/mp4/);
  assert.equal((await response.body()).toString('ascii', 4, 8), 'ftyp');

  const [transcript] = await Promise.all([
    p.waitForEvent('popup'),
    transcriptLink.tap(),
  ]);
  await transcript.waitForLoadState();
  assert.match(await transcript.locator('body').innerText(), /checkout[\s\S]+confirmation[\s\S]+orders console/i);
  await transcript.close();
});

test("Everything to tap on a project's page has room for a finger", async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/project/StoreOperations');
  await interactive(p);
  const roomy = async item => {
    await item.scrollIntoViewIfNeeded();
    return item.evaluate(el => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      return [[-21, 0], [21, 0], [0, -21], [0, 21]].every(([dx, dy]) => el.contains(document.elementFromPoint(x + dx, y + dy)));
    });
  };
  const page = p.locator('.showcase');
  for (const button of await p.locator('header').locator('button, a:visible').all()) if (!await button.evaluate(el => el.matches('[href="/"]'))) assert(await roomy(button), await button.innerText());
  for (const button of await page.getByRole('button').all()) assert(await roomy(button), await button.getAttribute('aria-label'));
  for (const link of await page.getByRole('link').all()) assert(await roomy(link), await link.innerText());
  await page.getByRole('button', { name: /full size$/ }).tap();
  for (const button of await p.getByRole('dialog').getByRole('button').all()) assert(await roomy(button), await button.getAttribute('aria-label'));
});

test("A project's name and its bar fit the smallest phone", async t => {
  const p = await pageFor(t, { phone: true, viewport: { width: 320, height: 568 } });
  for (const title of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    await p.goto(`/project/${title}`);
    const name = p.getByRole('heading', { name: title, exact: true, level: 1 });
    assert(await name.evaluate(el => el.scrollWidth <= el.clientWidth), title);
    const resume = await p.getByRole('link', { name: 'Resume' }).boundingBox();
    assert(resume.x + resume.width <= 320 - 12, `Resume ends at ${resume.x + resume.width}`);
  }
});

test('A phone in a picture shows the whole width of its screen', async t => {
  for (const [path, viewport] of [['/project/StoreOperations', { width: 390, height: 844 }], ['/mac#work', { width: 390, height: 844 }], ['/mac#work', { width: 820, height: 1100 }], ['/project/Sparks', { width: 1180, height: 740 }]]) {
    const p = await pageFor(t, { phone: true, viewport });
    await p.goto(path);
    await interactive(p);
    const phones = p.locator('img[src*="-phone-"]:visible');
    await phones.first().waitFor();
    const cut = await phones.evaluateAll(all => all.filter(img => img.offsetHeight > img.offsetWidth).map(img => {
      // The pictures of a phone's screen are all 1170 by 2532
      const scale = Math.max(img.offsetWidth / 1170, img.offsetHeight / 2532);
      return +(1170 * scale - img.offsetWidth).toFixed(1);
    }));
    assert(cut.length, path);
    assert(cut.every(px => px < 1.5), `${path}: ${cut}`);
  }
});
