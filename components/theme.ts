'use client';
import { useSyncExternalStore } from 'react';
import { writePreference } from '@/components/preferences';

// <html data-theme> is the one source of truth. A script sets it before paint
// (home/shared.ts), so the page, the Mac and the desk always agree.
export const isDark = () => document.documentElement.dataset.theme === 'dark';

let fading = 0;
export function setTheme(dark: boolean) {
  const root = document.documentElement;
  clearTimeout(fading);
  root.classList.add('theme-transition');
  root.dataset.theme = dark ? 'dark' : 'light';
  writePreference('dark', String(dark));
  fading = window.setTimeout(() => root.classList.remove('theme-transition'), 350);
}

// Calls back whenever it changes, until what it returns is called
export const watchTheme = (update: () => void) => {
  const watcher = new MutationObserver(update);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => watcher.disconnect();
};

export const useDark = () => useSyncExternalStore(watchTheme, isDark, () => false);
