'use client';
import { prefersDark, writePreference } from '@/components/preferences';
import { useEffect, useState } from 'react';
import { MoonIcon, SunIcon } from '@/components/mac/Icons';
import s from './classic.module.css';

export default function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === 'dark');
    document.documentElement.dataset.theme = prefersDark() ? 'dark' : 'light';
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const flip = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    writePreference('dark', String(next));
  };

  return (
    <button type="button" className={s.round} onClick={flip} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <SunIcon s={16} /> : <MoonIcon s={16} />}
    </button>
  );
}
