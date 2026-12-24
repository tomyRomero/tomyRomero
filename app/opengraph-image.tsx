import { readFile } from 'node:fs/promises';

export const alt = 'Tomy F. Romero, full-stack engineer: a desk with a name badge, a keyboard and a basketball';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/jpeg';

export default async function Picture() {
  return new Response(await readFile('app/_link/picture.jpg'), { headers: { 'Content-Type': contentType } });
}
