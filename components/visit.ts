import { readPreference, writePreference } from './preferences';

// What this visitor did here, for the iPhone to speak of. The browser keeps the
// best streak; the rest goes when the page is closed.
export const visit = {
  messy: false,                  // the desk was left that way
  draft: '',                     // a message begun in Contact and not sent
  cleared: new Set<string>(),    // notifications pushed away
};

const BEST = 'hoop-best';
export const bestStreak = () => Number(readPreference(BEST)) || 0;
// Whether it is a new best
export function keepStreak(row: number) {
  if (row <= bestStreak()) return false;
  writePreference(BEST, String(row));
  return true;
}

// One notification drops in by itself, once a visit
const TOLD = 'notified';
let told = false;
export const wasTold = () => {
  try { return told || !!sessionStorage.getItem(TOLD); } catch { return told; }
};
export function setTold() {
  told = true;
  try { sessionStorage.setItem(TOLD, '1'); } catch {}
}
