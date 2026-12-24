import { readFile } from 'node:fs/promises';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default async function AppleIcon() {
  return new Response(await readFile('app/_link/apple-icon.png'), { headers: { 'Content-Type': contentType } });
}
