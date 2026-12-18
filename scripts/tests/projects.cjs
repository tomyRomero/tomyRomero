const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor } = require('./browser.cjs');

async function spotlightProject(p, title) {
  await p.keyboard.press('Control+k');
  const search = p.getByPlaceholder(/Search projects, skills, windows/);
  await search.fill(title);
  await search.press('Enter');
}

test('Switching windows in the Dock preserves the Spotlight project and search query', async t => {
  const p = await pageFor(t);
  await p.goto('/');
  const about = p.locator('.mac-window[aria-label="About Me"]');
  const projects = p.locator('.mac-window[aria-label="Projects"]');
  const focusAbout = p.locator('[data-dock-id="about"]');
  await about.waitFor();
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
  await projects.getByRole('button', { name: /^All Projects/ }).click();
  await projects.getByRole('heading', { name: 'All Projects', exact: true }).waitFor();
  assert.equal(await search.inputValue(), '');
  await projects.getByText('3 projects').waitFor();
});

test('Desktop Spotlight opens each project and Back returns to the project list', async t => {
  const p = await pageFor(t);
  await p.goto('/');
  await p.locator('.mac-window[aria-label="About Me"]').waitFor();
  const projects = p.locator('.mac-window[aria-label="Projects"]');
  for (const title of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    await spotlightProject(p, title);
    await projects.getByRole('heading', { name: title, exact: true }).first().waitFor();
    await projects.getByRole('button', { name: 'Back', exact: true }).click();
    await projects.getByRole('heading', { name: 'All Projects', exact: true }).waitFor();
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
