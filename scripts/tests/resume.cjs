const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pageFor, interactive, openAbout } = require('./browser.cjs');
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

  test(`Confirm downloads the public resume on ${device}`, async t => {
    const p = await pageFor(t, { phone });
    await p.goto('/mac');
    if (phone) await interactive(p);
    else await p.locator('.mac-window').first().waitFor();
    const opener = p.getByRole('button', { name: phone ? 'Resume' : 'Download Resume', exact: true }).first();
    const confirm = p.getByRole('alertdialog').getByRole('button', { name: 'Download', exact: true });
    const action = phone ? 'tap' : 'click';
    await opener[action]();
    const [download] = await Promise.all([p.waitForEvent('download'), confirm[action]()]);
    await confirm.waitFor({ state: 'hidden' });
    await checkResume(download);
  });
}
