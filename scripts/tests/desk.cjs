const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive } = require('./browser.cjs');

async function openDesk(p) {
  await p.goto('/desk');
  const desk = p.getByRole('region', { name: "Tomy's desk" });
  await desk.locator('[data-thing=ball]').waitFor();
  return desk;
}
const focused = item => item.evaluate(el => document.activeElement === el);

for (const phone of [false, true]) {
  test(`Everything on the desk opens, and Back and Escape put it away on ${phone ? 'phone' : 'desktop'}`, async t => {
    const p = await pageFor(t, { phone });
    const desk = await openDesk(p);
    const back = desk.getByRole('button', { name: 'Back to my desk' });
    for (const [name, heading] of [['My job', 'Software Engineer I'], ['Skills', 'Skills'], ['How I think', 'How I think'], ['Contact', 'Write to me']]) {
      const thing = desk.getByRole('button', { name, exact: true });
      const panel = desk.getByRole('region', { name, exact: true });
      for (const away of [() => p.goBack(), () => p.keyboard.press('Escape'), () => back.click()]) {
        await thing.press('Enter');
        await panel.getByRole('heading', { name: heading, exact: true }).waitFor();
        assert(await focused(back));
        await away();
        await p.waitForFunction(el => document.activeElement === el, await thing.elementHandle());
        assert(await panel.evaluate(el => el.inert));
      }
    }
    assert.equal(new URL(p.url()).pathname, '/desk');
  });

  test(`The box deals a card for every project on ${phone ? 'phone' : 'desktop'}`, async t => {
    const p = await pageFor(t, { phone });
    const desk = await openDesk(p);
    await desk.locator('[data-thing=box]').press('Enter');
    for (const name of ['StoreOperations', 'ArtifyMe', 'Sparks']) await desk.getByRole('button', { name: new RegExp(`^${name}`) }).waitFor();
    await desk.getByRole('button', { name: /^ArtifyMe/ }).click();
    const card = p.getByRole('dialog', { name: 'ArtifyMe' });
    await card.waitFor();
    await p.goBack();
    await card.waitFor({ state: 'hidden' });
    await desk.getByRole('button', { name: /^Sparks/ }).waitFor();
    await p.goBack();
    await p.waitForFunction(el => document.activeElement === el, await desk.locator('[data-thing=box]').elementHandle());
  });
}

test("On a phone, the close button keeps clear of every project's pictures", async t => {
  const p = await pageFor(t, { phone: true });
  const desk = await openDesk(p);
  await desk.locator('[data-thing=box]').press('Enter');
  await desk.getByRole('button', { name: /^StoreOperations/ }).last().click();
  for (const name of ['StoreOperations', 'ArtifyMe', 'Sparks']) {
    const card = p.getByRole('dialog', { name });
    await card.waitFor();
    const covered = await card.evaluate(el => {
      const x = el.querySelector('[aria-label="Put the card back"]').getBoundingClientRect();
      return [...el.querySelectorAll('img')].filter(img => {
        const r = img.getBoundingClientRect();
        return r.top < x.bottom && r.bottom > x.top && r.left < x.right && r.right > x.left;
      }).length;
    });
    assert.equal(covered, 0, name);
    await card.getByRole('button', { name: 'Next card' }).click();
  }
});

test('A project card scrolls inside its round corners, with its close button always there', async t => {
  for (const [from, dialog, close] of [['/', 'Sparks', 'Close'], ['/desk', 'Sparks', 'Put the card back']]) {
    const p = await pageFor(t, { viewport: { width: 1280, height: 620 } });
    await p.goto(from);
    await interactive(p);
    if (from === '/') await p.getByRole('link', { name: 'How I built it: Sparks' }).click();
    else {
      const desk = await openDesk(p);
      await desk.locator('[data-thing=box]').press('Enter');
      await desk.getByRole('button', { name: /^Sparks/ }).last().click();
    }
    const card = p.getByRole('dialog', { name: dialog });
    await card.waitFor();
    const shut = card.getByRole('button', { name: close });
    const before = await shut.boundingBox();
    const box = await card.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.wheel(0, 2000);
    const state = await p.waitForFunction(el => {
      const pane = [...el.querySelectorAll('div')].find(x => x.scrollTop > 20);
      return pane && { bar: getComputedStyle(pane).scrollbarWidth, card: getComputedStyle(el).overflowY, square: pane.offsetWidth - pane.clientWidth };
    }, await card.elementHandle());
    assert.deepEqual(await state.jsonValue(), { bar: 'none', card: 'hidden', square: 0 });
    assert.deepEqual(await shut.boundingBox(), before);
  }
});

test('Reloading with something open keeps it open and the rest out of its way', async t => {
  const p = await pageFor(t);
  const desk = await openDesk(p);
  await desk.locator('[data-thing=badge]').press('Enter');
  await p.reload();
  await desk.getByRole('heading', { name: 'Software Engineer I' }).waitFor();
  await p.waitForFunction(() => ['lid', 'ball', 'envelope'].every(name => {
    const r = document.querySelector(`[data-thing=${name}] [data-grip]`).getBoundingClientRect();
    return r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight;
  }));
});

test('The laptop opens the Mac, which leads to the page and, with Back, to the desk', async t => {
  const p = await pageFor(t);
  await p.goto('/');
  await interactive(p);
  const tile = p.getByRole('link', { name: 'Open my desk' });
  await tile.click();
  await p.waitForURL('/desk');
  const desk = p.getByRole('region', { name: "Tomy's desk" });
  await desk.locator('[data-thing=lid]').press('Enter');
  await p.waitForURL('/mac');
  await p.locator('.mac-window[aria-label="Skills"]').waitFor();
  await p.goBack();
  await p.waitForURL('/desk');
  await desk.getByRole('button', { name: 'Back to the page' }).click();
  await p.waitForURL(url => url.pathname === '/');
  assert(await focused(tile));

  await tile.click();
  await p.waitForURL('/desk');
  await desk.locator('[data-thing=lid]').press('Enter');
  await p.waitForURL('/mac');
  await p.getByRole('region', { name: "Tomy's Mac" }).getByRole('button', { name: 'Classic view' }).click();
  await p.waitForURL(url => url.pathname === '/');
  // The Mac shrinks into its own tile, which has to be on screen
  const mac = p.getByRole('link', { name: 'Open the Mac' }).first();
  assert(await focused(mac));
  const box = await mac.boundingBox();
  assert(box.y >= 0 && box.y < 900, `the tile is at ${box.y}`);
});

test('Going back shrinks the desk into its tile, and it is never full size again', async t => {
  const p = await pageFor(t, { motion: true });
  await p.goto('/');
  await interactive(p);
  await p.getByRole('link', { name: 'Open my desk' }).click();
  await p.waitForURL('/desk');
  const desk = p.getByRole('region', { name: "Tomy's desk" });
  await desk.locator('[data-thing=ball]').waitFor();
  await p.waitForTimeout(900);
  const frames = await desk.evaluate(el => new Promise(done => {
    const seen = [];
    const look = () => {
      if (getComputedStyle(el).display === 'none') return done(seen);
      seen.push([el.getBoundingClientRect().width, Number(getComputedStyle(el).opacity)]);
      requestAnimationFrame(look);
    };
    [...el.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Back to the page').click();
    requestAnimationFrame(look);
  }));
  const shrinking = frames.findIndex(([width]) => width < 1400);
  assert(shrinking > -1, 'it shrinks');
  for (let i = shrinking + 1; i < frames.length; i++) assert(frames[i][0] <= frames[i - 1][0] + 1, `${frames[i - 1]} then ${frames[i]}`);
  assert(frames.at(-1)[1] < .1, 'it has faded into the tile before it goes');
});

for (const phone of [false, true]) test(`Leaving while the ${phone ? 'phone' : 'laptop'} opens or closes still leads to the page`, async t => {
  const p = await pageFor(t, { phone, motion: true });
  const desk = p.getByRole('region', { name: "Tomy's desk" });
  const thing = desk.locator(`[data-thing=${phone ? 'myphone' : 'lid'}]`);
  // The page shows again, with the Mac back in its tile
  const settled = () => p.waitForFunction(() => {
    const mac = document.querySelector('[aria-label="Tomy\'s Mac"]');
    return location.pathname === '/' && getComputedStyle(document.querySelector('#top')).visibility === 'visible'
      && getComputedStyle(mac).position === 'absolute' && mac.getBoundingClientRect().width < innerWidth * 0.8 && !mac.getAnimations().length
      && getComputedStyle(document.querySelector('[aria-label="Tomy\'s desk"]')).display === 'none';
  });
  const toDesk = async () => {
    await p.getByRole('link', { name: 'Open my desk' }).click();
    await p.waitForURL('/desk');
    await thing.waitFor();
    await p.waitForTimeout(700);
  };
  await p.goto('/');
  await interactive(p);
  for (const wait of [100, 500, 900]) {
    await toDesk();
    await thing.press('Enter');
    await p.waitForTimeout(wait);
    await p.evaluate(() => history.back());
    await settled();
  }
  for (const wait of [80, 400]) {
    await toDesk();
    await thing.press('Enter');
    await p.waitForURL('/mac');
    await p.evaluate(() => history.back());
    await p.waitForTimeout(wait);
    await p.evaluate(() => history.back());
    await settled();
  }
  // Forward, back into the Mac while the laptop closes
  await toDesk();
  await thing.press('Enter');
  await p.waitForURL('/mac');
  await p.evaluate(() => history.back());
  await p.waitForTimeout(300);
  await p.evaluate(() => history.forward());
  await p.waitForURL('/mac');
  await p.waitForTimeout(1200);
  const box = await p.getByRole('region', { name: "Tomy's Mac" }).boundingBox();
  assert.deepEqual([box.x, box.y, box.width], [0, 0, phone ? 390 : 1440]);
});

for (const phone of [false, true]) test(`A messed up desk tidies itself on request on ${phone ? 'phone' : 'desktop'}`, async t => {
  const p = await pageFor(t, { phone });
  const desk = await openDesk(p);
  const ball = desk.locator('[data-thing=ball]');
  const rest = await ball.evaluate(el => el.style.transform);
  await desk.getByRole('button', { name: 'Mess it up' }).click();
  await p.waitForFunction(([el, was]) => el.style.transform !== was, [await ball.elementHandle(), rest]);
  const tidy = desk.getByRole('button', { name: 'Tidy up' });
  // Not even the box, dropped right on it
  await desk.locator('[data-thing=box]').evaluate((box, button) => {
    const from = box.querySelector('[data-grip]').getBoundingClientRect(), to = button.getBoundingClientRect();
    box.style.zIndex = 700;
    box.style.translate = `${to.x - from.x}px ${to.y - from.y}px`;
  }, await tidy.elementHandle());
  await tidy.click();
  await p.waitForFunction(([el, was]) => el.style.transform === was, [await ball.elementHandle(), rest]);
});

test('Dragging moves a thing without opening it', async t => {
  const p = await pageFor(t);
  const desk = await openDesk(p);
  const grip = desk.locator('[data-thing=ball] [data-grip]');
  const from = await grip.boundingBox();
  const [x, y] = [from.x + from.width / 2, from.y + from.height / 2];
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 160, y - 60, { steps: 6 });
  await p.mouse.up();
  const to = await grip.boundingBox();
  assert(to.x > from.x + 80, `${from.x} to ${to.x}`);
  assert.equal(await p.evaluate(() => history.state.desk), undefined);
});
