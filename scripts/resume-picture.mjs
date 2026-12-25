// The picture of the resume that the Resume app shows, drawn from the PDF by
// macOS's Quick Look: npm run resume, after replacing the PDF. Its name holds the
// PDF's fingerprint, which a test compares, so the two can't drift apart.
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

const src = `/resume/${createHash('sha256').update(readFileSync(pdf)).digest('hex').slice(0, 12)}.webp`;
// Only this script writes there: the picture of an older resume doesn't stay public
rmSync(join(root, 'public/resume'), { recursive: true, force: true });
mkdirSync(join(root, 'public/resume'), { recursive: true });
const { width: w, height: h } = await sharp(join(drawn, `${basename(pdf)}.png`))
  .flatten({ background: '#fff' }).resize({ width: 1400 }).webp({ quality: 82 }).toFile(join(root, 'public', src));
writeFileSync(join(root, 'constants/resumePicture.json'), JSON.stringify({ src, w, h }, null, 2) + '\n');
console.log(src);
