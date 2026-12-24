const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, openAbout, tab } = require('./browser.cjs');

test('About keeps traffic lights above scrolled content and keyboard focus', async t => {
  const p = await pageFor(t, { viewport: { width: 900, height: 516 } });
  await p.goto('/mac');
  const about = await openAbout(p);
  const bar = about.locator('[data-drag]').first();
  const scroller = about.locator('[data-drag] + div').first();
  const heading = about.locator('header h2');
  await heading.waitFor();
  const initial = await bar.boundingBox();
  const portrait = await heading.boundingBox();
  const edge = initial.y + initial.height;
  for (const y of [0, 1, 65, 215, 28, 1, 0]) {
    await scroller.evaluate((el, top) => { el.scrollTop = top; }, y);
    await p.waitForFunction(({ bar, y }) => {
      const style = getComputedStyle(bar, '::before');
      return style.backgroundColor === getComputedStyle(bar.parentElement).backgroundColor &&
        style.backgroundColor.startsWith('rgb(') && style.opacity === '1' &&
        (parseFloat(style.borderBottomWidth) > 0) === (y > 0);
    }, { bar: await bar.elementHandle(), y });
    assert.equal(await bar.innerText(), 'About Me');
    assert.deepEqual(await heading.boundingBox(), portrait);
    assert.deepEqual(await bar.boundingBox(), initial);
    assert.equal(await scroller.evaluate(el => el.scrollTop), y);
    assert(await about.locator('[data-tl] button').evaluateAll((items, edge) => items.length === 3 && items.every(b => {
      const r = b.getBoundingClientRect();
      return r.height >= 24 && r.width >= 24 && r.bottom < edge &&
        b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), edge));
  }

  await about.getByRole('link', { name: 'Resume', exact: true }).focus();
  await scroller.evaluate(el => { el.scrollTop = 215; });
  for (const name of ['Email', 'GitHub', 'LinkedIn', /All experience/]) {
    await p.keyboard.press(tab);
    const target = about.getByRole(name === 'GitHub' || name === 'LinkedIn' ? 'link' : 'button', { name });
    assert(await target.evaluate((el, top) => {
      const r = el.getBoundingClientRect();
      return el.matches(':focus-visible') && r.top >= top &&
        el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }, edge), String(name));
  }
  await bar.dblclick();
  await about.getByRole('button', { name: 'Restore window' }).waitFor();
});

for (const phone of [false, true]) {
  test(`The copy confirmation leaves the About Me title visible at ${phone ? 320 : 420}px`, async t => {
    const p = await pageFor(t, phone ? { phone, viewport: { width: 320, height: 568 } } : {});
    await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copied = text; } },
    }));
    await p.goto(phone ? '/mac#about' : '/mac');
    const about = phone ? p.locator('#m-about') : await openAbout(p);
    await about.waitFor();
    if (!phone) {
      const { x, y, width } = await about.boundingBox();
      await p.mouse.move(x + width - 2, y + 100);
      await p.mouse.down();
      await p.mouse.move(x + 410, y + 100);
      await p.mouse.up();
    }
    assert((await about.boundingBox()).width <= (phone ? 320 : 420));
    const copy = about.getByRole('button', { name: /Copy link/ });
    const icon = copy.locator('svg path');
    const before = await icon.getAttribute('d');
    await copy.click();
    const status = about.getByRole('status').filter({ hasText: 'Link copied' });
    await status.waitFor({ state: 'attached' });
    assert.notEqual(await icon.getAttribute('d'), before, 'Copy icon should change when the link is copied');
    assert.equal(await p.evaluate(() => window.copied), 'https://tomyromero.vercel.app');
    const title = await about.getByText('About Me', { exact: true }).boundingBox();
    const feedback = await status.boundingBox();
    assert(feedback.x > title.x + title.width);
    assert(feedback.x + feedback.width <= p.viewportSize().width);
  });
}

for (const phone of [false, true]) {
  test(`About Me leads with the job, then work and education above the photos on ${phone ? 'phone' : 'desktop'}`, async t => {
    const p = await pageFor(t, { phone });
    await p.goto(phone ? '/mac#about' : '/mac');
    const about = phone ? p.locator('#m-about') : await openAbout(p);
    const job = about.getByRole('region', { name: 'My job' });
    await job.getByText('Ask', { exact: true }).waitFor();
    assert.match(await job.innerText(), /Software Engineer I[\s\S]+since April 2025[\s\S]+Build[\s\S]+Query[\s\S]+Fix[\s\S]+Ask/);
    const work = about.getByRole('button', { name: /All experience/ });
    const school = about.getByRole('button', { name: /Computer Science/ });
    assert.match(await work.innerText(), /2024 - Present/);
    assert.match(await school.innerText(), /2018 - 2022/);
    const prints = about.getByRole('region', { name: 'Photos', exact: true }).getByRole('button', { name: /^Open photo/ });
    assert.deepEqual(await prints.allInnerTexts(), ['Hall of Fame', 'Autumn', 'Liberty']);
    assert.equal(await about.getByText(/^(Skills|C# \/ \.NET|React|SQL Server|Projects|All photos)$/).count(), 0);
    const first = await prints.first().boundingBox();
    for (const row of [job, work, school]) {
      const bounds = await row.boundingBox();
      assert(bounds.y + bounds.height < first.y);
    }
  });

  test(`About Me shortcuts open the matching experience on ${phone ? 'phone' : 'desktop'}`, async t => {
    const p = await pageFor(t, { phone });
    await p.goto(phone ? '/mac#about' : '/mac');
    const about = phone ? p.locator('#m-about') : await openAbout(p);
    const work = about.getByRole('button', { name: /All experience/ });
    const school = about.getByRole('button', { name: /Computer Science/ });
    await school.click();
    if (phone) {
      await p.locator('#m-education').waitFor();
      assert(await p.locator('#m-education').evaluate(el => {
        const rect = el.getBoundingClientRect();
        return rect.top >= 44 && rect.bottom <= innerHeight;
      }));
    } else {
      await p.getByRole('listbox', { name: 'Education' }).waitFor();
      await p.locator('#dock-about').click();
      await work.click();
      await p.getByRole('listbox', { name: 'Work' }).getByRole('option', { selected: true, name: /MEDsys/ }).waitFor();
    }
  });
}

test('The photos in About sit clear of the window\'s bottom edge', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  const about = await openAbout(p);
  await about.getByRole('button', { name: /Liberty/ }).waitFor();
  const gaps = await about.evaluate(w => [...w.querySelectorAll('button:has(> img)')].slice(-3).map(b => w.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom));
  for (const gap of gaps) assert(gap >= 14, String(gaps));
});
