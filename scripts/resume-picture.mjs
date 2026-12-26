// Every picture of the resume, drawn from the first page of the PDF by macOS's
// Quick Look: npm run resume, after replacing the PDF. The Resume app's holds the
// PDF's fingerprint in its name, which a test compares, so they can't drift apart.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const pdf = join(root, 'public/Tomy_Romero_Resume_Public.pdf');
const drawn = mkdtempSync(join(tmpdir(), 'resume-'));
execFileSync('qlmanage', ['-t', '-s', '2200', '-o', drawn, pdf], { stdio: 'ignore' });
const page = await sharp(join(drawn, `${basename(pdf)}.png`)).flatten({ background: '#fff' }).toBuffer();

// The Resume app
const src = `/resume/${createHash('sha256').update(readFileSync(pdf)).digest('hex').slice(0, 12)}.webp`;
// Only this script writes there: the picture of an older resume doesn't stay public
rmSync(join(root, 'public/resume'), { recursive: true, force: true });
mkdirSync(join(root, 'public/resume'), { recursive: true });
const { width: w, height: h } = await sharp(page).resize({ width: 1400 }).webp({ quality: 82 }).toFile(join(root, 'public', src));
writeFileSync(join(root, 'constants/resumePicture.json'), JSON.stringify({ src, w, h }, null, 2) + '\n');

// The paper on the desk: the page printed on a blank sheet, a 3D render, where the
// paper clip doesn't cover it. Black ink on it is not quite black.
const SHEET = { left: 235, top: 253, width: 718, height: 928 }, INK = 0.08;
const blank = join(root, 'scripts/resume-paper/blank.webp'), clip = join(root, 'scripts/resume-paper/clip.webp');
const print = await sharp(page).resize({ width: SHEET.width, height: SHEET.height, fit: 'fill' }).linear(1 - INK, 255 * INK)
  .composite([{ input: await sharp(clip).extract(SHEET).toBuffer() }]).png().toBuffer();
await sharp(blank).composite([{ input: print, left: SHEET.left, top: SHEET.top, blend: 'multiply' }])
  .webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(join(root, 'public/desk/resume.webp'));
execFileSync('node', [join(root, 'scripts/desk-small.mjs'), 'resume'], { stdio: 'inherit' });
console.log(src);
