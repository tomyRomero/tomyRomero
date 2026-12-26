// The desk's pictures for a phone (table/things.ts), which shows them at a third
// of their size. Run it after a picture in public/desk changes: node scripts/desk-small.mjs
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const WIDTHS = { badge: 860, keyboard: 1000, iphone: 700, 'iphone-dark': 700, resume: 460, box: 780, ball: 760, envelope: 1000 };

const desk = new URL('../public/desk/', import.meta.url).pathname;
await mkdir(`${desk}small`, { recursive: true });
for (const [name, width] of Object.entries(WIDTHS)) {
  const { size } = await sharp(`${desk}${name}.webp`).resize(width).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(`${desk}small/${name}.webp`);
  console.log(name, `${Math.round(size / 1024)} KB`);
}
