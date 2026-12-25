const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive, openAbout } = require('./browser.cjs');
const { createHash } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

async function checkResume(download) {
  assert.equal(await download.failure(), null);
  assert.match(download.suggestedFilename(), /\.pdf$/i);
  const bytes = await readFile(await download.path());
  const pdf = bytes.toString('latin1');
  assert.match(pdf, /^%PDF-\d\.\d/);
  assert.match(pdf, /startxref\s+\d+\s+%%EOF\s*$/);
  const expected = await readFile(join(__dirname, '../../public/Tomy_Romero_Resume_Public.pdf'));
  assert(bytes.equals(expected), 'Download must match the full public resume');
}

for (const phone of [false, true]) {
  const device = phone ? 'phone' : 'desktop';
  test(`Cancel leaves About Me open on ${device}`, async t => {
    const p = await pageFor(t, { phone });
    await p.goto(phone ? '/mac#about' : '/mac');
    const about = phone ? p.locator('#m-about') : await openAbout(p);
    await about.getByRole('link', { name: 'Resume', exact: true }).click();
    const resume = p.getByRole('alertdialog');
    await resume.getByRole('button', { name: /Download/ }).waitFor();
    await resume.getByRole('button', { name: 'Cancel' }).click();
    await resume.waitFor({ state: 'hidden' });
    await about.waitFor();
  });
}

test('Confirm downloads the public resume on desktop', async t => {
  const p = await pageFor(t);
  await p.goto('/mac');
  await p.locator('.mac-window').first().waitFor();
  const confirm = p.getByRole('alertdialog').getByRole('button', { name: 'Download', exact: true });
  await p.getByRole('button', { name: 'Download Resume', exact: true }).first().click();
  const [download] = await Promise.all([p.waitForEvent('download'), confirm.click()]);
  await confirm.waitFor({ state: 'hidden' });
  await checkResume(download);
});

test('Resume on the phone shows its page and downloads it', async t => {
  const p = await pageFor(t, { phone: true });
  await p.goto('/mac');
  await interactive(p);
  const app = p.locator('#m-resume');
  for (const opener of await p.getByRole('button', { name: 'Resume', exact: true }).all()) {
    await opener.tap();
    await app.getByRole('img').waitFor();
    await app.locator('[data-home]').tap();
    await app.waitFor({ state: 'hidden' });
    await p.waitForFunction(el => document.activeElement === el, await opener.elementHandle());
  }
  await p.getByRole('button', { name: 'Resume', exact: true }).first().tap();
  const [download] = await Promise.all([p.waitForEvent('download'), app.getByRole('link', { name: /^Download/ }).tap()]);
  await checkResume(download);
});

test('The picture of the resume is of the resume that downloads', async () => {
  const site = join(__dirname, '../..');
  const pdf = await readFile(join(site, 'public/Tomy_Romero_Resume_Public.pdf'));
  const { src } = JSON.parse(await readFile(join(site, 'constants/resumePicture.json')));
  assert.equal(src, `/resume/${createHash('sha256').update(pdf).digest('hex').slice(0, 12)}.webp`, 'Run npm run resume');
  await readFile(join(site, 'public', src));
});
