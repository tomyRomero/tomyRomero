'use client';
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { colorBars, useIsoLayoutEffect } from '@/components/effects';
import { onDemand, useAhead } from '@/components/onDemand';
import { readPreference, writePreference } from '@/components/preferences';
import { farEnough, watchHold, watchPull, type Way } from '@/components/pull';
import { Glide, clamp } from '@/components/spring';
import type { WallpaperVariant } from '@/components/mac/wallpaperList';
import type { Edges } from '@/components/mac/wallpapers/useScene';
import Home, { APP_ORDER, nameOf, type AppId, type IconId, type Open } from './Home';
import { Arrange } from './arrange';
import h from './home.module.css';
import f from './front.module.css';

const Live          = onDemand(() => import('@/components/mac/Wallpaper').then(m => m.default));
const BubbleField   = onDemand(() => import('@/components/mac/wallpapers/BubbleField').then(m => m.default));
const Notifications = onDemand(() => import('./Notifications').then(m => m.default));
const WidgetsPage   = onDemand(() => import('./WidgetsPage').then(m => m.default));
const Shortcuts     = onDemand(() => import('./Shortcuts').then(m => m.default));
const Papers        = onDemand(() => import('./Papers').then(m => m.default));
const LATER = [Shortcuts];

const HOLD = 430;    // ms a finger stays on something to hold it
const ORDER = 'phone-apps';

// What is over the home screen, or 'moving' while its apps are being moved
export type Over = 'notes' | 'menu' | 'papers' | 'moving' | null;
export type Front = {
  free: () => boolean;                          // nothing is over it
  close: () => boolean;                         // puts away what is; whether there was something
  turnTo: (icon: HTMLElement | null) => void;   // to the page this one is on, with no travel
};

// What a wallpaper lies on: it shows beside a notch, and in Safari's bars
const night = () => { const h = new Date().getHours(); return h < 6 || h >= 20; };
function groundOf(paper: WallpaperVariant, dark: boolean) {
  return ({
    paint: undefined, splash: dark ? '#141416' : '#f8f8f6', mesh: dark ? '#0a0e26' : '#e6eefa', bubbles: dark ? '#0c4562' : '#6b9dad',
    dynamic: night() ? '#0d1530' : '#2d6298',
  } as const)[paper];
}
// Over the sea and the sky, enough for white words on the lightest of either (front.module.css)
const veilOf = (paper: WallpaperVariant, dark: boolean) => (paper === 'dynamic' ? (night() ? 0.2 : 0.6) : dark ? 0.25 : 0.62);
const tinted = (color: Uint8Array, veil: number) => `rgb(${[4, 48, 76].map((v, i) => Math.round(color[i] + (v - color[i]) * veil)).join(' ')})`;

// The first page with the apps, the one with the widgets, the wallpaper behind
// them, and what can be pulled over them.
export default function HomeScreen({ active, app, idle, dark, setDark, paper, setPaper, open, root, wall, home, front }: {
  active: boolean; app: AppId | null; idle: () => boolean;   // idle: no app is open or on its way
  dark: boolean; setDark: (v: boolean) => void;
  paper: WallpaperVariant; setPaper: (p: WallpaperVariant) => void;
  open: Open;
  root: RefObject<HTMLDivElement>; wall: RefObject<HTMLDivElement>; home: RefObject<HTMLDivElement>;
  front: RefObject<Front>;
}) {
  const [over, setOver] = useState<Over>(null);
  const [page, setPage] = useState(0);
  const [held, setHeld] = useState<HTMLElement | null>(null);   // the icon whose menu shows
  const [order, setOrder] = useState<IconId[]>(APP_ORDER);
  const now = useRef({ over, page });
  const [said, setSaid] = useState('');   // for a screen reader, while apps are moved
  const put = useCallback((o: Over) => {
    now.current.over = o;
    setOver(o);
    setSaid(o === 'moving' ? 'Arrow keys move an app. Escape ends it.' : '');
  }, []);
  const free = useCallback(() => idle() && !now.current.over, [idle]);
  const live = paper !== 'paint', bright = paper === 'bubbles' || paper === 'dynamic';

  // What comes from the edges is here once the home screen has settled
  const [met, setMet] = useState(false);
  useEffect(() => {
    if (!active || met) return;
    const timer = setTimeout(() => setMet(true), 900);
    return () => clearTimeout(timer);
  }, [active, met]);
  useAhead(active, LATER);

  const slide = useMemo(() => new Glide(x => {
    if (!root.current) return;   // not on the page yet
    const W = root.current.clientWidth, there = x <= -W;
    home.current!.querySelectorAll<HTMLElement>('[data-page]').forEach(el => {
      el.style.translate = !x ? '' : there ? '-100cqw' : `${x}px`;
      if (el.dataset.page) el.style.visibility = x ? 'visible' : '';
    });
  }, 0.4, 0.96), [root, home]);
  const turn = useCallback((to: number, speed?: number, still = false) => {
    now.current.page = to;
    setPage(to);
    const x = to * -root.current!.clientWidth;
    if (still) slide.put(x); else slide.go(x, speed);
  }, [root, slide]);

  const redraw = useCallback(() => slide.redraw(), [slide]);

  const showMenu = useCallback((icon: HTMLElement) => {
    setHeld(icon);
    put('menu');
  }, [put]);
  const close = useCallback(() => {
    const was = now.current.over;
    put(null);
    return !!was;
  }, [put]);
  useImperativeHandle(front, () => ({
    free, close,
    turnTo: icon => {
      const to = icon?.closest('[data-page]')?.getAttribute('data-page');
      if (to != null && Number(to || 0) !== now.current.page) turn(Number(to || 0), 0, true);
    },
  }), [free, close, turn]);

  // The apps in the order this visitor left them. One added since goes last.
  useIsoLayoutEffect(() => {
    try {
      const saved: unknown = JSON.parse(readPreference(ORDER) || '[]');
      if (!Array.isArray(saved)) return;
      const known = saved.filter((id, i): id is IconId => APP_ORDER.includes(id) && saved.indexOf(id) === i);
      if (known.length) setOrder([...known, ...APP_ORDER.filter(id => !known.includes(id))]);
    } catch {}
  }, []);

  const listed = useRef(order);
  listed.current = order;
  const keep = useCallback((list: IconId[]) => {
    flushSync(() => setOrder(list));
    writePreference(ORDER, JSON.stringify(list));
  }, []);

  useEffect(() => {
    const el = root.current!, hand = '[data-front]';
    let from = 0, y0 = 0, way: Way = 1;
    // Across: x and y trade places (pull.ts)
    const unturn = watchPull(el, hand, {
      ready: () => free() && (now.current.page ? 'down' : 'up'),
      take: (_, x, w) => { setMet(true); [from, y0, way] = [slide.at, x, w]; },
      drag: (_, x, dt) => slide.carry(clamp(from + x - y0, -el.clientWidth, 0), dt),
      letGo: speed => {
        const far = farEnough((slide.at - from) * way, speed, el.clientWidth), { page } = now.current;
        turn(far ? 1 - page : page, speed * way);
      },
    }, true);

    const apps = new Arrange<IconId>(() => home.current!.querySelector<HTMLElement>('[data-grid]')!, h.carried, keep);
    let icon: HTMLElement | null = null, at = [0, 0];
    const unhold = watchHold(el, hand, {
      ready: on => {
        icon = home.current!.contains(on) ? on.closest<HTMLElement>('[data-app]') : null;
        if (now.current.over === 'moving' && idle()) return icon?.closest('[data-grid]') ? 0 : false;
        return free() && (icon || !on.closest('button:not([aria-hidden] *), a')) ? HOLD : false;
      },
      held: (_, x, y) => {
        at = [x, y];
        if (!icon) put('papers');
        else if (now.current.over === 'moving') apps.lift(icon, x, y);
        else showMenu(icon);
      },
      // Held and then carried off, it goes with the finger
      drag: (x, y) => {
        if (!apps.busy) {
          if (!icon?.closest('[data-grid]') || Math.hypot(x - at[0], y - at[1]) < 12) return;
          put('moving');
          apps.lift(icon, at[0], at[1]);
        }
        apps.drag(x, y);
      },
      letGo: () => apps.drop(),
    });

    // A mouse's other button, a keyboard's menu key, and Android's own hold
    const onMenu = (e: MouseEvent) => {
      const on = home.current!.contains(e.target as Node) && (e.target as Element).closest<HTMLElement>('[data-app]');
      if (!on && now.current.over !== 'menu') return;
      e.preventDefault();
      if (on && free()) showMenu(on);
    };
    const onResize = () => {
      slide.put(now.current.page * -el.clientWidth);
      if (now.current.over === 'menu') put(null);   // it was placed by its icon
    };
    el.addEventListener('contextmenu', onMenu);
    addEventListener('resize', onResize);
    return () => {
      unturn(); unhold(); slide.stop();
      el.removeEventListener('contextmenu', onMenu);
      removeEventListener('resize', onResize);
    };
  }, [root, home, free, idle, keep, put, showMenu, slide, turn]);

  // Left, it is as it was at first the next time
  useEffect(() => {
    if (active) return;
    put(null);
    turn(0, 0, true);
  }, [active, put, turn]);

  useEffect(() => {
    if (!active || !over) return;
    const onKey = (e: KeyboardEvent) => {
      if (!idle()) return;
      if (e.key === 'Escape') { put(null); return; }
      const icon = over === 'moving' && document.activeElement?.closest<HTMLElement>('[data-grid] [data-app]');
      if (!icon) return;
      const across = getComputedStyle(icon.parentElement!).gridTemplateColumns.split(' ').length;
      const by = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across } as Record<string, number>)[e.key];
      if (!by) return;
      e.preventDefault();
      const id = icon.dataset.app as IconId, list = listed.current.filter(o => o !== id);
      const to = clamp(listed.current.indexOf(id) + by, 0, list.length);
      list.splice(to, 0, id);
      keep(list);
      setSaid(`${nameOf.get(id)}, ${to + 1} of ${list.length}`);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [active, over, idle, keep, put]);

  const veil = veilOf(paper, dark), ground = groundOf(paper, dark), was = useRef(ground);
  useEffect(() => {
    const el = root.current!;
    el.style.background = ground ?? '';
    if (active && was.current !== ground) colorBars(el);
    was.current = ground;
    if (!active || !bright) return;
    // The sea and the sky are lighter at the top, and the sky's color is the weather's
    // once that has come. Turned, the phone shows another part of either.
    let left = 0, last: number[] = [], timer = 0;
    const look = () => {
      if (--left) timer = window.setTimeout(look, 900);
      const seen: Edges = {};
      wall.current!.querySelector('canvas')?.dispatchEvent(new CustomEvent('edges', { detail: seen }));
      if (!seen.top || !seen.bottom) return;
      const both = [...seen.top, ...seen.bottom];
      if (last.length && both.every((v, i) => Math.abs(v - last[i]) < 4)) return;
      last = both;
      const top = tinted(seen.top, veil), bottom = tinted(seen.bottom, veil / 2);
      el.style.setProperty('--top', top);
      el.style.setProperty('--bottom', bottom);
      el.style.background = `color-mix(in srgb, ${top}, ${bottom})`;   // beside a notch
      if (idle() && now.current.over !== 'notes') colorBars(el);   // those color their own
    };
    const start = () => { clearTimeout(timer); [left, last] = [8, []]; timer = window.setTimeout(look, 900); };
    const turned = matchMedia('(orientation: landscape)');
    start();
    turned.addEventListener('change', start);
    return () => {
      clearTimeout(timer);
      turned.removeEventListener('change', start);
      el.style.removeProperty('--top');
      el.style.removeProperty('--bottom');
    };
  }, [active, ground, bright, veil, root, wall, idle]);

  const covered = over === 'notes' || over === 'menu' || over === 'papers', rest = over === 'notes' ? '' : undefined;
  return (
    <>
      <div ref={wall} className={h.wall} data-paper={live ? paper : undefined} data-rest={rest} style={{ background: ground }}>
        {live && <div key={paper} className={h.live}><Live dark={dark} variant={paper} /></div>}
      </div>
      <div className={f.front} data-front="" data-rest={rest} data-bright={bright || undefined} data-paper={paper} style={bright ? { ['--veil' as string]: veil } : undefined}>
        {/* Splash's paint lands where data-desktop is (SplashPaint) */}
        <div className={f.empty} data-desktop="" onClick={() => { if (now.current.over === 'moving') put(null); }} />
        {paper === 'bubbles' && <div className={`${h.live} ${f.field}`}><div><BubbleField dark={dark} /></div></div>}
        <div ref={el => { if (el) el.inert = covered; }}>
          <Home dark={dark} setDark={setDark} open={open} homeRef={home} order={order} page={page} moving={over === 'moving'}>
            {(met || page === 1) && <WidgetsPage dark={dark} open={open} shown={page === 1} ready={redraw} />}
          </Home>
          {over === 'moving' && <button type="button" className={`${h.points} ${f.done}`} onClick={() => put(null)}>Done</button>}
          {/* What fingers do, for a keyboard and a screen reader */}
          <div className={f.keys} ref={el => { if (el) el.inert = !!app; }}>
            <p role="status">{said}</p>
            <button type="button" onClick={() => turn(1 - page)}>{page ? 'Show the apps' : 'Show the widgets'}</button>
            <button type="button" onClick={() => put('notes')}>Show notifications</button>
            <button type="button" onClick={() => put('papers')}>Change the wallpaper</button>
          </div>
        </div>
        {(met || over === 'notes') && <Notifications root={root} on={over === 'notes'} put={put} free={free} resting={active && !app && !over} open={open} />}
        {over === 'menu' && held && <Shortcuts root={root} icon={held} open={open} put={put} />}
        {(met || over === 'papers') && <Papers on={over === 'papers'} put={put} paper={paper} setPaper={setPaper} dark={dark} />}
      </div>
    </>
  );
}
