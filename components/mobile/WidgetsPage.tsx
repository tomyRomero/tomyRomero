import Image from 'next/image';
import { useRef, useState } from 'react';
import { useIsoLayoutEffect } from '@/components/effects';
import { bestStreak } from '@/components/visit';
import CalendarWidget from '@/components/mac/widgets/CalendarWidget';
import PhotosWidget from '@/components/mac/widgets/PhotosWidget';
import WeatherWidget from '@/components/mac/widgets/WeatherWidget';
import { WidgetFrame } from '@/components/mac/widgets/WidgetFrame';
import { S } from '@/components/mac/winTypes';
import type { AppId, Open, Part } from './Home';
import f from './front.module.css';

function Streak({ dark, onPress }: { dark: boolean; onPress: () => void }) {
  const best = bestStreak();
  return (
    <WidgetFrame dark={dark} w="100%" h="100%" bg="linear-gradient(150deg, #2ccfd2, #14a3a8)" onPress={onPress} label={best ? `Shots in a row: ${best}, your best so far. Shoot hoops` : 'The hoop on my desk. Take a shot'}>
      <div className={f.streak} data-first={best ? undefined : ''}>
        <span>
          <Image src="/desk/hoop-back.webp" alt="" fill sizes="320px" />
          <Image src="/desk/ball.webp" alt="" width={240} height={240} />
          <Image src="/desk/hoop-front.webp" alt="" fill sizes="320px" />
        </span>
        <b>{best ? 'Shots in a row' : 'My desk'}</b>
        <strong>{best || 'Take a shot'}</strong>
        {!!best && <small>Your best so far</small>}
      </div>
    </WidgetFrame>
  );
}

// The Mac's widgets, drawn at the Mac's size and scaled to their cells. An app
// opened from one grows out of it.
export default function WidgetsPage({ dark, open, shown, ready }: { dark: boolean; open: Open; shown: boolean; ready: () => void }) {
  const grid = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);   // too small for a month to be read
  useIsoLayoutEffect(ready, [ready]);   // it may have been turned to before it was here
  useIsoLayoutEffect(() => {
    const el = grid.current!, one = el.querySelector<HTMLElement>('[data-one]')!;
    const fit = () => {
      const k = one.clientWidth / S;
      setSmall(k < 0.9);
      el.querySelectorAll<HTMLElement>('[data-cell]').forEach(c => c.style.setProperty('--k', String(k)));
    };
    const watch = new ResizeObserver(fit);
    fit();
    watch.observe(one);
    return () => watch.disconnect();
  }, []);

  const go = (id: AppId, part?: Part) => () => open(id, grid.current!.querySelector<HTMLElement>(`[data-cell="${id}"]`)!, part);
  return (
    <div ref={el => { if (el) el.inert = !shown; }} className={f.widgets} data-page="1" role="group" aria-label="Widgets">
      <div ref={grid}>
        <div data-cell="photos" className={`${f.cell} ${f.big}`}><div><PhotosWidget dark={dark} onOpen={go('photos')} fluid scale={2} /></div></div>
        <div data-cell="weather" data-one="" className={f.cell}><div><WeatherWidget dark={dark} onOpen={go('weather')} fluid /></div></div>
        <div data-cell="calendar" className={f.cell}><div><CalendarWidget dark={dark} day={small} /></div></div>
        <div data-cell="desk" className={`${f.cell} ${f.wide}`}><div><Streak dark={dark} onPress={go('desk', 'ball')} /></div></div>
      </div>
    </div>
  );
}
