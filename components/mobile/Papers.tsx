import { useEffect, useMemo, useRef } from 'react';
import { focusOn, useIsoLayoutEffect } from '@/components/effects';
import { farEnough, watchPull } from '@/components/pull';
import { Glide } from '@/components/spring';
import { WALLPAPERS, type WallpaperVariant } from '@/components/mac/wallpaperList';
import type { Over } from './HomeScreen';
import h from './home.module.css';
import f from './front.module.css';

// The Mac's wallpapers, in a sheet along the bottom. The one picked moves behind it.
export default function Papers({ on, put, paper, setPaper, dark }: {
  on: boolean; put: (o: Over) => void; paper: WallpaperVariant; setPaper: (p: WallpaperVariant) => void; dark: boolean;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(null);
  const tall = () => sheet.current!.offsetHeight + 24;
  const glide = useMemo(() => new Glide(y => {
    const el = sheet.current!, away = y >= tall();
    el.style.visibility = away ? '' : 'visible';
    el.style.transform = away ? '' : `translateY(${y}px)`;
  }, 0.4, 0.92), []);

  useIsoLayoutEffect(() => {
    const el = sheet.current!;
    let y0 = 0;
    const unwatch = watchPull(el, '*', {
      ready: () => 'down',
      take: (_, y) => { y0 = y; },
      drag: (_, y, dt) => glide.carry(Math.max(0, y - y0), dt),
      letGo: speed => { if (farEnough(glide.at, speed, el.offsetHeight * 2)) put(null); else glide.go(0, speed); },
    });
    return () => { unwatch(); glide.stop(); };
  }, [glide, put]);

  const seen = useRef(false);
  useEffect(() => {
    if (on) {
      if (!seen.current) glide.put(tall());
      seen.current = true;
      back.current = document.activeElement;
      glide.go(0);
      focusOn(sheet.current);
    } else if (seen.current) {
      glide.go(tall());
      if (sheet.current!.contains(document.activeElement)) focusOn(back.current as HTMLElement | null);
    }
  }, [on, glide]);

  return (
    <>
      {on && <button type="button" className={f.away} aria-label="Close" tabIndex={-1} onClick={() => put(null)} />}
      <div ref={sheet} role="dialog" aria-label="Wallpaper" tabIndex={-1} className={`${h.points} ${f.papers}`}>
        <p>Wallpaper</p>
        <div>
          {WALLPAPERS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={id === paper} onClick={() => setPaper(id)}>
              <i style={on || seen.current ? { backgroundImage: `url(/paint/pick-${id}${dark ? '-dark' : ''}.webp)` } : undefined} /><span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
