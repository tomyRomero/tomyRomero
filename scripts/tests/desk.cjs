const { test } = require('node:test');
const { readdirSync } = require('node:fs');
const assert = require('node:assert/strict');
const { MAC, DESK, pageFor, interactive, finger, line } = require('./browser.cjs');

async function openDesk(p) {
  await p.goto('/desk');
  const desk = p.locator(DESK);
  await desk.locator('[data-thing=ball]').waitFor();
  return desk;
}
const focused = item => item.evaluate(el => document.activeElement === el);
// Until everything has landed, straightened itself and stopped
const atRest = async p => {
  await p.waitForFunction(() => {
    const now = [...document.querySelectorAll('[data-thing]')].map(el => el.style.transform).join();
    const root = document.querySelector('[data-shape]');
    if (window.lastSeen !== now || 'messy' in root.dataset) { window.lastSeen = now; window.since = performance.now(); }
    return performance.now() - window.since > 250;
  });
};

for (const phone of [false, true]) {
  test(`Everything on the desk opens, and Back and Escape put it away on ${phone ? 'phone' : 'desktop'}`, async t => {
    const p = await pageFor(t, { phone });
    const desk = await openDesk(p);
    const back = desk.getByRole('button', { name: 'Back to My Desk' });
    for (const [name, heading] of [['My job', 'Software Engineer I'], ['Skills', 'Skills'], ['Shoot hoops', 'Shoot hoops'], ['Contact', 'Write to me']]) {
      const thing = desk.getByRole('button', { name, exact: true });
      const panel = desk.getByRole('region', { name, exact: true, includeHidden: true });
      for (const away of [() => p.goBack(), () => p.keyboard.press('Escape'), () => back.click()]) {
        await thing.press('Enter');
        await panel.getByRole('heading', { name: heading, exact: true }).waitFor();
        // The game takes the keys, and the rest open at the way back
        assert(await focused(name === 'Shoot hoops' ? panel.locator('canvas') : back));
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
    // Safari shows a card's turned back if its box is shut and the back is not hidden itself
    const backs = await desk.locator('[class*="table_reverse"]').all();
    assert.equal(backs.length, 3);
    for (const reverse of backs) assert(!await reverse.isVisible(), 'The cards stay in the box');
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
  const tile = p.getByRole('link', { name: 'Open My Desk' });
  await tile.click();
  await p.waitForURL('/desk');
  const desk = p.locator(DESK);
  await desk.locator('[data-thing=lid]').press('Enter');
  await p.waitForURL('/mac');
  await p.locator('.mac-window[aria-label="Skills"]').waitFor();
  await p.goBack();
  await p.waitForURL('/desk');
  await desk.getByRole('button', { name: 'Back to Classic' }).click();
  await p.waitForURL(url => url.pathname === '/');
  assert(await focused(tile));

  await tile.click();
  await p.waitForURL('/desk');
  await desk.locator('[data-thing=lid]').press('Enter');
  await p.waitForURL('/mac');
  await p.locator(MAC).getByRole('button', { name: 'Classic' }).click();
  await p.waitForURL(url => url.pathname === '/');
  // The Mac shrinks into its own tile, which has to be on screen
  const mac = p.getByRole('link', { name: /^Open My (Mac|iPhone|iPad)$/ }).first();
  assert(await focused(mac));
  const box = await mac.boundingBox();
  assert(box.y >= 0 && box.y < 900, `the tile is at ${box.y}`);
});

test('Going back shrinks the desk into its tile, and it is never full size again', async t => {
  const p = await pageFor(t, { motion: true });
  await p.goto('/');
  await interactive(p);
  await p.getByRole('link', { name: 'Open My Desk' }).click();
  await p.waitForURL('/desk');
  const desk = p.locator(DESK);
  await desk.locator('[data-thing=ball]').waitFor();
  await p.waitForTimeout(900);
  const frames = await desk.evaluate(el => new Promise(done => {
    const seen = [];
    const look = () => {
      if (getComputedStyle(el).display === 'none') return done(seen);
      seen.push([el.getBoundingClientRect().width, Number(getComputedStyle(el).opacity)]);
      requestAnimationFrame(look);
    };
    [...el.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Back to Classic').click();
    requestAnimationFrame(look);
  }));
  const shrinking = frames.findIndex(([width]) => width < 1400);
  assert(shrinking > -1, 'it shrinks');
  for (let i = shrinking + 1; i < frames.length; i++) assert(frames[i][0] <= frames[i - 1][0] + 1, `${frames[i - 1]} then ${frames[i]}`);
  assert(frames.at(-1)[1] < .1, 'it has faded into the tile before it goes');
});

for (const phone of [false, true]) test(`Leaving while the ${phone ? 'phone' : 'laptop'} opens or closes still leads to the page`, async t => {
  const p = await pageFor(t, { phone, motion: true });
  const desk = p.locator(DESK);
  const thing = desk.locator(`[data-thing=${phone ? 'iphone' : 'lid'}]`);
  // The page shows again, with the Mac back in its tile
  const settled = () => p.waitForFunction(() => {
    const mac = document.querySelector('[class*="home_mac__"]');
    return location.pathname === '/' && getComputedStyle(document.querySelector('#top')).visibility === 'visible'
      && getComputedStyle(mac).position === 'absolute' && mac.getBoundingClientRect().width < innerWidth * 0.8 && !mac.getAnimations().length
      && getComputedStyle(document.querySelector('[class*="home_desk__"]')).display === 'none';
  });
  const toDesk = async () => {
    await p.getByRole('link', { name: 'Open My Desk' }).click();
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
    // Once it is open that leads to the desk, and the next one to the page
    await p.waitForTimeout(600);
    if (new URL(p.url()).pathname !== '/') await p.evaluate(() => history.back());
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
  const box = await p.locator(MAC).boundingBox();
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

// 731 by 285 is an iPhone on its side in Safari with its tabs showing
const SMALL = [[320, 568], [390, 664], [430, 932], [667, 375], [731, 285], [844, 390], [600, 912], [820, 1100], [1180, 740]];

// What the ball and its shadow cover, in parts of the shadow's picture (the rest of it is clear)
const covers = desk => desk.evaluate(el => {
  const box = (x, l = 0, t = 0, r = 1, b = 1) => {
    const a = x.getBoundingClientRect();
    return { left: a.left + l * a.width, top: a.top + t * a.height, right: a.left + r * a.width, bottom: a.top + b * a.height };
  };
  const ball = box(el.querySelector('[data-thing=ball] [data-grip]')), shadow = box(el.querySelector('[data-shadow=ball]'), .4, .4, .89, .95);
  const words = [...el.querySelectorAll('h1, h2, h3, p, button:not([data-thing]):not([data-grab])')].filter(x => {
    for (let up = x; up && up !== el; up = up.parentElement) if (up.inert || Number(getComputedStyle(up).opacity) < .1) return false;
    return x.getClientRects().length;
  });
  const range = document.createRange();
  return words.filter(x => {
    range.selectNodeContents(x);
    const w = x.matches('button') ? box(x) : range.getBoundingClientRect();
    return [ball, shadow].some(b => w.left < b.right && w.right > b.left && w.top < b.bottom && w.bottom > b.top);
  }).map(x => x.textContent);
});

test('The whole desk shows on one screen, and the ball never covers its words', async t => {
  for (const path of ['/desk', '/mac#desk']) for (const [width, height] of SMALL) {
    const at = `${path} at ${width} by ${height}`;
    const p = await pageFor(t, { phone: true, viewport: { width, height } });
    await p.goto(path);
    const desk = p.locator('[data-shape]');
    await desk.locator('[data-thing=ball]').waitFor();
    await p.evaluate(() => document.fonts.ready);
    const wrong = await desk.evaluate(el => {
      const out = [], inside = (x, name) => {
        const r = x.getBoundingClientRect();
        // The badge hangs from above the desk
        if (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < -1) out.push(`${name} is cut off`);
      };
      el.querySelectorAll('[data-grip]').forEach(x => inside(x, x.parentElement.dataset.thing));
      el.querySelectorAll('[data-label]').forEach(x => inside(x, `${x.textContent}'s label`));
      const paper = el.querySelector('[data-thing=resume] [data-grip]').getBoundingClientRect();
      const buttons = [...el.querySelectorAll('h1 ~ div button')];
      // Room at both ends of a button's words, and between the last one and the box
      const box = el.querySelector('[data-thing=box] [data-grip]').getBoundingClientRect(), range = document.createRange();
      buttons.forEach(x => {
        const r = x.getBoundingClientRect();
        range.selectNodeContents(x);
        if (r.right - range.getBoundingClientRect().right < 8) out.push(`${x.textContent} is squeezed`);
        if (r.bottom > paper.top - 2 && r.top < paper.bottom && r.left < paper.right && r.right > paper.left) out.push(`${x.textContent} touches the resume`);
        if (r.right > box.left - 6 && r.left < box.right && r.bottom > box.top && r.top < box.bottom) out.push(`${x.textContent} touches the box`);
      });
      const light = el.querySelector('[aria-label^="Switch to"]');
      inside(light, 'the light switch');
      const l = light.getBoundingClientRect();
      el.querySelectorAll('[data-grip], [data-label]').forEach(x => {
        const r = x.getBoundingClientRect();
        if (r.right > l.left && r.left < l.right && r.bottom > l.top && r.top < l.bottom) out.push(`the light switch is on ${x.textContent || x.parentElement.dataset.thing}`);
      });
      buttons.forEach(x => { inside(x, x.textContent); if (x.getBoundingClientRect().height < 44) out.push(`${x.textContent} is small`); });
      if (new Set(buttons.map(x => Math.round(x.getBoundingClientRect().top))).size !== 1) out.push('the buttons are on more than one row');
      return out;
    });
    assert.deepEqual(wrong, [], at);
    assert.deepEqual(await covers(desk), [], at);
    // Nothing that is held stands under the way back
    for (const name of ['ball', 'keyboard', 'envelope']) {
      await desk.locator(`[data-thing=${name}]`).press('Enter');
      await p.waitForTimeout(350);
      assert(await desk.evaluate((el, name) => {
        const back = el.querySelector('[aria-label="Back to My Desk"]').getBoundingClientRect(), thing = el.querySelector(`[data-thing=${name}] [data-grip]`).getBoundingClientRect();
        return thing.left > back.right - 1 || thing.top > back.bottom - 1;
      }, name), `${at}: ${name}`);
      await desk.getByRole('button', { name: 'Back to My Desk' }).tap();
      await p.locator('[data-shape]:not([data-held])').waitFor();
    }
    await p.close();
  }
});

for (const path of ['/desk', '/mac#desk']) {
  test(`On a phone a held thing is pulled down to put it back, at ${path}`, async t => {
    const p = await pageFor(t, { phone: true, motion: true, viewport: { width: 390, height: 664 } });
    await p.goto(path);
    const desk = p.locator('[data-shape]'), address = p.url();
    await desk.locator('[data-thing=ball]').waitFor();
    await atRest(p);
    const isHeld = name => p.waitForFunction(name => (document.querySelector('[data-shape]').dataset.held ?? '') === name, name);
    const lift = async name => { await desk.locator(`[data-thing=${name}] [data-grip]`).tap(); await isHeld(name); await atRest(p); };

    await lift('badge');
    // A short pull stays, and its words come back
    await finger(p, line(195, 150, 200, 200, 5, 16), 150);
    await p.waitForTimeout(500);
    await isHeld('badge');
    assert.equal(await desk.locator('section:not([inert])').evaluate(el => getComputedStyle(el).opacity), '1');
    // Words that are scrolled scroll
    const words = desk.locator('section:not([inert])');
    await words.evaluate(el => { el.style.paddingBottom = '500px'; el.scrollTop = 60; });
    assert.equal(await words.evaluate(el => el.scrollTop), 60);
    assert(await finger(p, line(195, 500, 195, 620, 6, 16), 120), 'the words keep the drag');
    await isHeld('badge');
    await words.evaluate(el => { el.style.paddingBottom = ''; el.scrollTop = 0; });
    await finger(p, line(195, 150, 205, 380, 9, 16));
    await isHeld('');
    await p.waitForFunction(() => document.activeElement?.dataset.thing === 'badge');

    // The box takes its cards back, and one card goes back to the others
    await lift('box');
    await p.waitForTimeout(700);
    await desk.getByRole('button', { name: /^ArtifyMe/ }).tap();
    const card = p.getByRole('dialog', { name: 'ArtifyMe' });
    await card.waitFor();
    await p.waitForTimeout(500);
    await finger(p, line(195, 300, 195, 520, 9, 16));
    await card.waitFor({ state: 'hidden' });
    await isHeld('box');
    await p.waitForTimeout(400);
    // Its cards may be scrolled: the bar on top always pulls
    await finger(p, line(195, 20, 195, 300, 9, 16));
    await isHeld('');
    assert.equal(p.url(), address);

    // Nothing held, the same pull on the bare desk takes the app home; the page's own desk stays
    await atRest(p);
    await finger(p, line(195, 8, 195, 330, 9, 14));
    if (path === '/desk') { await p.waitForTimeout(400); assert.equal(p.url(), address); }
    else await p.locator('#m-desk').waitFor({ state: 'hidden' });
  });
}

test('On a phone things can be thrown about, and tidied up', async t => {
  const p = await pageFor(t, { phone: true, motion: true, viewport: { width: 390, height: 664 } });
  const desk = await openDesk(p);
  await atRest(p);
  const grip = desk.locator('[data-thing=ball] [data-grip]');
  const from = await grip.boundingBox(), x = from.x + from.width / 2, y = from.y + from.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  for (let i = 1; i <= 8; i++) { await p.mouse.move(x - i * 14, y + i * 16); await p.waitForTimeout(12); }
  await p.mouse.up();
  await p.waitForTimeout(700);
  const to = await grip.boundingBox();
  assert(Math.hypot(to.x - from.x, to.y - from.y) > 90, JSON.stringify([from, to]));
  assert.equal(await desk.locator('[data-shape]').getAttribute('data-held'), null);
  await desk.getByRole('button', { name: 'Tidy up' }).tap();
  await p.mouse.move(2, 200);   // a thing under the mouse is raised a little
  await atRest(p);
  const back = await grip.boundingBox();
  assert(Math.hypot(back.x - from.x, back.y - from.y) < 2, JSON.stringify([from, back]));
});

test('A second flick, as a card goes back, does not leave it stuck', async t => {
  const p = await pageFor(t, { phone: true, motion: true, viewport: { width: 390, height: 664 } });
  const desk = await openDesk(p);
  await atRest(p);
  await desk.locator('[data-thing=box] [data-grip]').tap();
  await atRest(p);
  await p.waitForTimeout(500);
  await desk.getByRole('button', { name: /^ArtifyMe/ }).tap();
  const card = p.getByRole('dialog', { name: 'ArtifyMe' });
  await card.waitFor();
  await p.waitForTimeout(500);
  await finger(p, line(195, 300, 195, 420, 5, 9));
  await finger(p, line(195, 300, 195, 420, 5, 9));
  await card.waitFor({ state: 'hidden' });
});

test('A phone that is turned still holds what was picked up', async t => {
  for (const path of ['/desk', '/mac#desk']) {
    const p = await pageFor(t, { phone: true, viewport: { width: 390, height: 664 } });
    await p.goto(path);
    const desk = p.locator('[data-shape]');
    await desk.locator('[data-thing=keyboard]').press('Enter');
    await p.setViewportSize({ width: 844, height: 390 });
    await p.locator('[data-shape=side][data-held=keyboard]').waitFor();
    await desk.getByRole('button', { name: 'Back to My Desk' }).tap();
    await p.locator('[data-shape=side]:not([data-held])').waitFor();
  }
});

test('A phone gets the small pictures of the desk, a computer the large ones, and neither gets both', async t => {
  const small = readdirSync('public/desk/small');
  for (const phone of [false, true]) {
    const p = await pageFor(t, { phone });
    const asked = [];
    p.on('request', r => { const { pathname } = new URL(r.url()); if (/^\/desk\/.+\.webp$/.test(pathname)) asked.push(pathname.slice(6)); });
    await openDesk(p);
    await p.waitForFunction(() => [...document.querySelectorAll('[data-shape] [data-thing] img')].every(img => img.complete && img.naturalWidth) && performance.getEntriesByName(new URL('/desk/hoop-ball.webp', location).href).length);
    assert.deepEqual(asked.filter((a, i) => asked.indexOf(a) !== i), [], 'nothing twice');
    // The iPhone is dark, as the page is, and only a phone has it on its desk
    for (const name of small.filter(n => !n.startsWith('iphone'))) assert.deepEqual([asked.includes(`small/${name}`), asked.includes(name)], [phone, !phone], name);
    assert.equal(asked.includes('small/iphone-dark.webp'), phone);
    assert(!asked.some(a => a.endsWith('iphone.webp')));
  }
});

test("On a computer the desk's light switch, last in its row, is on nothing else", async t => {
  for (const [width, height] of [[1024, 768], [1100, 760], [1180, 720], [1340, 800], [1440, 900], [1920, 1080]]) {
    const p = await pageFor(t, { viewport: { width, height } });
    const desk = await openDesk(p);
    await p.evaluate(() => document.fonts.ready);
    const on = await desk.evaluate(el => {
      const l = el.querySelector('[aria-label^="Switch to"]').getBoundingClientRect();
      return [...el.querySelectorAll('[data-grip], [data-label]')].filter(x => {
        const r = x.getBoundingClientRect();
        return r.right > l.left && r.left < l.right && r.bottom > l.top && r.top < l.bottom;
      }).map(x => x.textContent || x.parentElement.dataset.thing);
    });
    assert.deepEqual(on, [], `${width} by ${height}`);
    await p.close();
  }
});

test('The desk goes dark with the rest, and so does the iPhone on it', async t => {
  const p = await pageFor(t, { phone: true });
  const desk = await openDesk(p);
  const look = () => desk.evaluate(el => [getComputedStyle(el.querySelector('[data-shape]')).backgroundColor, el.querySelector('[data-thing=iphone] img').src.split('/').pop()]);
  await p.waitForFunction(() => /dark/.test(document.querySelector('[data-thing=iphone] img').src));
  assert.deepEqual(await look(), ['rgb(7, 52, 61)', 'iphone-dark.webp']);
  await desk.getByRole('button', { name: 'Switch to light mode' }).tap();
  await p.waitForFunction(() => /iphone\.webp/.test(document.querySelector('[data-thing=iphone] img').src));
  assert.deepEqual(await look(), ['rgb(34, 193, 198)', 'iphone.webp']);
});
