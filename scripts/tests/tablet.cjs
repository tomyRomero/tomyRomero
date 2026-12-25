const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive } = require('./browser.cjs');

for (const [way, viewport] of [['upright', { width: 820, height: 1100 }], ['on its side', { width: 1180, height: 740 }]]) {
  test(`A tablet ${way} opens the Mac's windows full screen, and their links open the app they name`, async t => {
    const p = await pageFor(t, { phone: true, viewport });
    await p.goto('/mac');
    await interactive(p);
    for (const id of ['about', 'work', 'experience', 'contact', 'skills', 'photos', 'weather']) {
      await p.locator(`button[data-app=${id}]`).tap();
      const app = p.locator(`#m-${id}`);
      await app.waitFor();
      assert.deepEqual(await app.boundingBox(), { x: 0, y: 0, ...viewport }, id);
      const wrong = await app.evaluate(el => {
        const home = el.querySelector('[data-home]').getBoundingClientRect();
        // The way home stands on nothing else to tap or read
        return [...el.querySelectorAll('button, a, h1, h2, h3, input')].filter(x => {
          const r = x.getBoundingClientRect();
          return !x.matches('[data-home]') && r.width && r.left < home.right - 4 && r.right > home.left && r.top < home.bottom - 4 && r.bottom > home.top + 4;
        }).map(x => x.getAttribute('aria-label') ?? x.textContent);
      });
      assert.deepEqual(wrong, [], id);
      await app.locator('[data-home]').tap();
      await app.waitFor({ state: 'hidden' });
    }

    await p.locator('button[data-app=about]').tap();
    await p.locator('#m-about').getByRole('button', { name: /All experience/ }).tap();
    await p.locator('#m-experience').waitFor();
    assert.equal(new URL(p.url()).hash, '#experience');
    await p.goBack({ waitUntil: 'commit' });
    await p.locator('#m-experience').waitFor({ state: 'hidden' });
    await p.waitForFunction(() => document.activeElement?.matches('button[data-app=experience]'));
  });
}

test("A link to one of the Mac's windows opens that app on a tablet and a phone", async t => {
  for (const viewport of [{ width: 820, height: 1100 }, { width: 390, height: 664 }]) {
    for (const [name, id] of [['projects', 'work'], ['contact', 'contact'], ['desk', 'desk'], ['photos', 'photos']]) {
      const p = await pageFor(t, { phone: true, viewport });
      await p.goto(`/mac?app=${name}`);
      await p.locator(`#m-${id}`).waitFor();
      await p.goBack({ waitUntil: 'commit' });
      await p.locator(`#m-${id}`).waitFor({ state: 'hidden' });
      assert.equal(new URL(p.url()).pathname + new URL(p.url()).search, '/mac');
      await p.close();
    }
  }
});

test('The page offers a tablet the iPhone, not the Mac', async t => {
  const p = await pageFor(t, { phone: true, viewport: { width: 820, height: 1100 } });
  await p.goto('/');
  await interactive(p);
  assert.equal(await p.getByText('Mac view').isVisible(), false);
  await p.getByText('My iPhone, with my work on it').waitFor();
  // The small screen on the page shows the whole home screen
  const [screen, dock] = [await p.locator('[class*="home_screen"]').first().boundingBox(), await p.locator('nav:has([data-app=work])').boundingBox()];
  assert(dock.y + dock.height <= screen.y + screen.height + 1, `${dock.y + dock.height} ${screen.y + screen.height}`);
});

test("On a tablet the first project's name and its phones stay clear of each other", async t => {
  for (const width of [768, 820, 1180]) {
    const p = await pageFor(t, { phone: true, viewport: { width, height: 1000 } });
    await p.goto('/mac#work');
    await interactive(p);
    const name = p.locator('#m-work h3').filter({ hasText: 'StoreOperations' }).first();
    await name.waitFor();
    const [gap, room] = await name.evaluate(el => {
      const range = document.createRange(), tile = el.parentElement.parentElement;
      range.selectNodeContents(el);
      const phones = [...tile.querySelectorAll('img')].map(x => x.getBoundingClientRect());
      return [Math.min(...phones.map(r => r.left)) - range.getBoundingClientRect().right, tile.getBoundingClientRect().right - Math.max(...phones.map(r => r.right))];
    });
    assert(gap > 4 && room > 4, `${width}: ${gap} from the name, ${room} from the edge`);
  }
});
