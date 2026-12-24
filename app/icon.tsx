import { readFile } from 'node:fs/promises';

export const size = { width: 192, height: 192 };
export const contentType = 'image/png';

export default async function Icon() {
  return new Response(await readFile('app/_link/icon.png'), { headers: { 'Content-Type': contentType } });
}
