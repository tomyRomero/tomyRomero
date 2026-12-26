'use client';
import { useSyncExternalStore } from 'react';
import s from './home.module.css';

// What /mac is on this device, and so what it is called. home.module.css has the
// same two lines.
const TOUCH = '(max-width: 767px), (pointer: coarse)';
export const TABLET = '(min-width: 600px) and (min-height: 600px)';

export const watchMedia = (...queries: string[]) => (changed: () => void) => {
  const all = queries.map(q => window.matchMedia(q));
  all.forEach(q => q.addEventListener('change', changed));
  return () => all.forEach(q => q.removeEventListener('change', changed));
};
const watch = watchMedia(TOUCH, TABLET);
export const deviceName = () => (!window.matchMedia(TOUCH).matches ? 'My Mac' : window.matchMedia(TABLET).matches ? 'My iPad' : 'My iPhone');
export const useDevice = () => useSyncExternalStore(watch, deviceName, () => 'My Mac');

// On the page, where CSS picks it before anything has run
export default function Device() {
  return <><span className={s.onMac}>My Mac</span><span className={s.onPhone}>My iPhone</span><span className={s.onTablet}>My iPad</span></>;
}
