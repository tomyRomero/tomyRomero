import Image from 'next/image';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { colorBars, focusOn, still } from '@/components/effects';
import { farEnough, watchPull } from '@/components/pull';
import { Glide, SMOOTH, clamp } from '@/components/spring';
import { condition, useUnits, useWeather } from '@/components/mac/weather';
import { setTold, visit, wasTold } from '@/components/visit';
import type { Over } from './HomeScreen';
import { AppArt, type Open } from './Home';
import { notes, type Note } from './notes';
import h from './home.module.css';
import f from './front.module.css';

const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s[AP]M/i, '');
const today = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

const Words = ({ note }: { note: Note }) => <><AppArt id={note.app} /><span><b>{note.title}</b><span>{note.text}</span></span></>;

// The lock screen, pulled down over the home screen with what there is to say on
// it, and the first of that, which drops in by itself once a visit.
// resting: the home screen shows, with nothing over it.
export default function Notifications({ root, on, put, free, resting, open }: {
  root: RefObject<HTMLDivElement>; on: boolean; put: (o: Over) => void; free: () => boolean; resting: boolean; open: Open;
}) {
  const cover = useRef<HTMLDivElement>(null);
  const [list, setList] = useState<Note[]>([]);
  const [banner, setBanner] = useState<Note | null>(null);
  const [time, setTime] = useState('');
  const { wx } = useWeather();
  const { deg } = useUnits();
  const read = () => notes(wx && {
    now: deg(wx.now.temp), feels: deg(wx.now.feels), hi: deg(wx.days[0].hi), temp: wx.now.temp, sky: condition(wx.now.code, wx.now.isDay).name,
  });
  const fresh = useRef(read);
  fresh.current = read;

  const height = () => root.current!.clientHeight;
  const glide = useMemo(() => new Glide(y => {
    const el = cover.current!, p = clamp(1 + y / height());
    el.style.visibility = p ? 'visible' : '';
    el.style.transform = p ? `translateY(${y}px)` : '';
    el.style.setProperty('--p', String(p));
    root.current!.toggleAttribute('data-covered', p > 0.5);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, 0.46, 0.92), []);
  // Before it comes down it says what is true now
  const ready = () => { setBanner(null); setTime(clock()); setList(fresh.current()); };
  const start = useRef(ready);
  start.current = ready;

  const onNow = useRef(on);
  onNow.current = on;
  useEffect(() => {
    const el = root.current!;
    let from = 0, y0 = 0;
    glide.put(-el.clientHeight);
    const unpull = watchPull(el, '[data-front], [data-bar]', {
      ready: () => (onNow.current ? 'up' : free() && 'down'),
      take: (_, y) => {
        if (!onNow.current) { start.current(); glide.put(-el.clientHeight); }
        [from, y0] = [glide.at, y];
      },
      drag: (_, y, dt) => { const to = from + y - y0; glide.carry(to > 0 ? to * 0.12 : Math.max(to, -el.clientHeight), dt); },
      letGo: speed => {
        const H = el.clientHeight, down = onNow.current, far = farEnough(down ? -glide.at : glide.at + H, speed, H), to = down !== far;
        glide.go(to ? 0 : -H, down ? -speed : speed);
        if (to !== down) put(to ? 'notes' : null);
      },
    });
    const onResize = () => glide.put(onNow.current ? 0 : -el.clientHeight);
    addEventListener('resize', onResize);
    return () => { unpull(); glide.stop(); removeEventListener('resize', onResize); };
  }, [root, free, put, glide]);

  const back = useRef<Element | null>(null);
  useEffect(() => {
    if (on) {
      if (!cover.current!.style.visibility) {   // not by a finger
        start.current();
        glide.put(-height());
        glide.go(0);
      }
      back.current = document.activeElement;
      focusOn(cover.current);
      colorBars(cover.current!);
      const timer = setInterval(() => setTime(clock()), 5000);
      return () => clearInterval(timer);
    }
    if (!back.current) return;
    if (root.current!.hasAttribute('data-rest')) glide.put(-height());   // an app is over it
    else if (glide.to === 0) glide.go(-height());
    if (cover.current!.contains(document.activeElement)) focusOn(back.current as HTMLElement);
    back.current = null;
    colorBars(root.current!);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, glide]);

  // The ones under a cleared one close the gap
  const spots = useRef(new Map<string, number>());
  const cards = () => Array.from(cover.current!.querySelectorAll<HTMLElement>('[data-note]'));
  const clear = (id: string) => {
    visit.cleared.add(id);
    spots.current = new Map(cards().map(c => [c.dataset.note!, c.offsetTop]));
    setList(l => l.filter(n => n.id !== id));
  };
  const clearNow = useRef(clear);
  clearNow.current = clear;
  useLayoutEffect(() => {
    const was = spots.current;
    if (!was.size) return;
    spots.current = new Map();
    if (cover.current!.contains(document.activeElement) || document.activeElement === document.body) focusOn(cover.current);
    if (still()) return;
    cards().forEach(c => {
      const by = was.get(c.dataset.note!)! - c.offsetTop;
      if (by) c.animate({ transform: [`translateY(${by}px)`, 'none'] }, { duration: 340, easing: SMOOTH });
    });
  }, [list]);

  // One is pushed to the left to clear it
  useEffect(() => {
    let card: HTMLElement | null = null, x0 = 0, x = 0;
    return watchPull(cover.current!, '*', {
      ready: (_, __, el) => { card = el.closest<HTMLElement>('[data-note]'); return !!card && 'up'; },
      take: (_, at) => { [x0, x] = [at, 0]; },
      drag: (_, at) => { x = Math.min(0, at - x0); card!.style.transform = `translateX(${x}px)`; },
      letGo: speed => {
        const el = card!, far = farEnough(-x, speed, el.offsetWidth), to = far ? 'translateX(-115%)' : 'none';
        const done = () => { if (far) clearNow.current(el.dataset.note!); };
        el.style.transform = far ? to : '';
        if (still()) { done(); return; }
        el.animate({ transform: [`translateX(${x}px)`, to] }, { duration: far ? 200 : 280, easing: far ? 'ease-out' : SMOOTH }).onfinish = done;
      },
    }, true);
  }, []);

  useEffect(() => {
    if (!resting) { setBanner(null); return; }
    if (wasTold()) return;
    const timer = setTimeout(() => {
      if (!free()) return;
      setTold();
      setBanner(fresh.current()[0] ?? null);
    }, 1400);
    return () => clearTimeout(timer);
  }, [resting, free]);
  const drop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!banner) return;
    const timer = setInterval(() => { if (!drop.current?.contains(document.activeElement)) setBanner(null); }, 6500);
    return () => clearInterval(timer);
  }, [banner]);
  useEffect(() => watchPull(drop.current!, '*', { ready: () => 'up', take: () => {}, drag: () => {}, letGo: () => setBanner(null) }), []);
  const last = useRef<Note | null>(null);   // what it says while it goes back up
  if (banner) last.current = banner;

  return (
    <>
      <div ref={drop} role="status" className={`${h.points} ${f.banner}`} data-on={banner ? '' : undefined}>
        {last.current && (
          <button type="button" className={f.note} tabIndex={banner ? undefined : -1} onClick={e => { const n = last.current!; open(n.app, e.currentTarget, n.part); }}>
            <Words note={last.current} />
          </button>
        )}
      </div>
      <div ref={cover} role="dialog" aria-modal="true" aria-label="Notifications" tabIndex={-1} className={`${h.points} ${f.cover}`}>
        <Image src="/paint/paint-tall-dark.webp" alt="" width={900} height={1964} sizes="118vw" draggable={false} />
        <Image src="/paint/paint-dark.webp" alt="" width={2880} height={1795} sizes="100vw" draggable={false} className={f.wide} />
        <div className={f.face}><p>{today()}</p><b>{time.split(':').map((part, i) => <Fragment key={i}>{!!i && <i>:</i>}{part}</Fragment>)}</b></div>
        <ul>
          {list.map(n => (
            <li key={n.id} data-note={n.id}>
              <button type="button" className={f.note} onClick={e => open(n.app, e.currentTarget, n.part)}><Words note={n} /></button>
              <button type="button" className={f.clear} onClick={() => clear(n.id)} aria-label={`Clear: ${n.title}`}>Clear</button>
            </li>
          ))}
          {!list.length && <li>That was all of them.</li>}
        </ul>
        <p className={f.up} aria-hidden="true">Swipe up to go back</p>
      </div>
    </>
  );
}
