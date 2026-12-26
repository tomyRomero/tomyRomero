'use client';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { colorBars, still, useIsoLayoutEffect } from '@/components/effects';
import { isTraversal, openedFrom, useLeave } from '@/components/nav';
import { Grip, farEnough, type Way } from '@/components/pull';
import type { DeskHandle } from '@/components/table/Table';
import { useDevice } from './Device';
import { reveal, settle } from './reveal';
import { DESK_TILE, KEEP_SCROLL, MAC_SCREEN, RATIO, SCROLL_KEY, SECTIONS } from './shared';
import s from './home.module.css';

// Going between the page and the desk leaves the Mac as it is
const Desktop = memo(dynamic(() => import('@/components/Desktop')));
const Table = dynamic(() => import('@/components/table/Table'), { ssr: false });

const timing = (): KeyframeAnimationOptions => ({ duration: still() ? 0 : 640, easing: 'cubic-bezier(.32,.06,.1,1)' });

// The iPhone's home screen, swiped up by its bar, shrinks back to what it was opened from
export type Out = { take: (x: number, y: number, way: Way) => void; drag: (x: number, y: number, dt: number) => void; letGo: (speed: number) => void; leave: () => void };

type View = 'home' | 'mac' | 'desk';
const VIEWS: Record<string, View> = { '/mac': 'mac', '/desk': 'desk' };

// Apps the phone view used to open from /#name; the page has its own sections
const OLD_APP_LINK = /^#(about|work|photos|weather)$/;

const OPEN: Keyframe = { transform: 'translate(0px, 0px) scale(1)', clipPath: 'inset(0px 0px 0px 0px round 0px)' };
const FILL = { position: 'fixed', inset: '0', width: 'auto', height: 'auto', transform: 'none', clipPath: 'none' };

// Where the small Mac sits. The layer is laid out at the size of the window and
// scaled down, so opening it is the same Mac growing, not a second one.
function macInTile() {
  const screen = document.getElementById(MAC_SCREEN)!;
  const box = screen.getBoundingClientRect();
  const look = getComputedStyle(screen);
  const scale = box.width / innerWidth;
  const cut = Math.max(0, innerHeight - box.height / scale);
  const top = parseFloat(look.borderTopLeftRadius) / scale;
  const bottom = parseFloat(look.borderBottomLeftRadius) / scale;
  return { box, scale, corner: top, clipPath: `inset(0px 0px ${cut}px 0px round ${top}px ${top}px ${bottom}px ${bottom}px)` };
}
function macKeyframe(): Keyframe {
  const { box, scale, clipPath } = macInTile();
  return { transform: `translate(${box.left}px, ${box.top}px) scale(${scale})`, clipPath };
}
// Two animations: the browser scales a drawing of the Mac for the move alone,
// but draws it again at every size when the clip is animated with it
function moveMac(el: HTMLElement, from: Keyframe, to: Keyframe, fill: FillMode = 'none') {
  const [move, clip] = (['transform', 'clipPath'] as const).map(p => el.animate([{ [p]: from[p] }, { [p]: to[p] }], { ...timing(), fill }));
  return { move, stop: () => { move.cancel(); clip.cancel(); } };
}
function deskReveal(desk: HTMLElement, open: boolean) {
  const tile = document.getElementById(DESK_TILE)!;
  return reveal(desk, tile.getBoundingClientRect(), parseFloat(getComputedStyle(tile).borderTopLeftRadius), open);
}

const savedScroll = (): number | null => {
  try { return JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}')['/'] ?? null; } catch { return null; }
};

// React 18 has no inert prop
const inert = (el: HTMLElement | null, on: boolean) => { if (el) el.inert = on; };
// The menu bar keeps its ends clear of the layer's rounded corners
const setCorner = (el: HTMLElement, px: number) => el.style.setProperty('--corner', `${px}px`);
const fill = (el: HTMLElement) => { Object.assign(el.style, FILL); setCorner(el, 0); };

// The page, the Mac and the desk stay mounted across /, /mac and /desk: each has
// its own address, and windows, scroll and theme carry over.
export default function Stage({ page, children }: { page: ReactNode; children: ReactNode }) {
  const view = VIEWS[usePathname()] ?? 'home';
  const router = useRouter();
  const leave = useLeave();
  const device = useDevice();
  const scroller = useRef<HTMLDivElement>(null);
  const mac = useRef<HTMLDivElement | null>(null);
  const boot = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLDivElement | null>(null);
  const table = useRef<DeskHandle | null>(null);
  const shown = useRef(view);
  const opener = useRef<HTMLElement | null>(null);
  const macFrom = useRef<View>(view);
  const [first] = useState(view);
  const [alone, setAlone] = useState(view !== 'home');   // the page's pictures wait for the Mac or the desk it opened on
  // Each loads when it is first needed, or once the page has gone quiet
  const [macLive, setMacLive] = useState(view === 'mac');
  const [deskLive, setDeskLive] = useState(view === 'desk');
  const [deskOn, setDeskOn] = useState(view === 'desk');

  if (view === 'home' && alone) setAlone(false);
  if (view === 'mac' && !macLive) setMacLive(true);
  if (view === 'desk' && !deskLive) setDeskLive(true);
  if (view === 'desk' && !deskOn) setDeskOn(true);

  const seatMac = () => {
    const el = mac.current, outer = scroller.current;
    // On its way back it is moved by its animation, which seats it at the end
    if (!el || !outer || shown.current === 'mac' || outer.dataset.over || el.classList.contains(s.leaving)) return;
    const { box, scale, corner, clipPath } = macInTile();
    const origin = outer.getBoundingClientRect();
    Object.assign(el.style, {
      position: 'absolute', inset: 'auto', left: `${box.left - origin.left}px`, top: `${box.top - origin.top + outer.scrollTop}px`,
      width: `${innerWidth}px`, height: `${innerHeight}px`, transform: `scale(${scale})`, clipPath,
    });
    setCorner(el, corner);
  };

  // The laptop or the iPhone on the desk borrows the Mac's layer to draw its screen
  const lend = (to: 'laptop' | 'iphone') => {
    fill(mac.current!);
    scroller.current!.dataset.over = to;
    setMacLive(true);
    return mac.current!;
  };
  const takeBack = () => {
    delete scroller.current!.dataset.over;
    Object.assign(mac.current!.style, { opacity: '', visibility: '' });
    if (shown.current === 'mac') fill(mac.current!); else seatMac();
  };

  // By the desk, or by itself over the page
  const held = useRef<{ grip: Grip; at?: Keyframe } | 'desk' | null>(null);
  const out = useRef<Out>(null!);
  out.current = {
    take: (x, y, way) => {
      if (still()) held.current = { grip: new Grip(x, y, way) };
      else if (openedFrom() === '/desk' && table.current?.take(x, y, way)) held.current = 'desk';
      else { mac.current!.getAnimations().forEach(a => a.cancel()); held.current = { grip: new Grip(x, y, way) }; }
    },
    drag: (x, y, dt) => {
      const on = held.current;
      if (on === 'desk') { table.current!.drag(x, y, dt); return; }
      if (!on) return;
      const { left, top, s: scale } = on.grip.move(x, y, innerHeight);
      if (still()) return;
      on.at = { transform: `translate(${left}px, ${top}px) scale(${scale})`, clipPath: `inset(0px 0px 0px 0px round ${Math.min(44, (1 - scale) * 900)}px)` };
      Object.assign(mac.current!.style, on.at);
    },
    letGo: speed => {
      const on = held.current, el = mac.current!;
      if (on === 'desk') { held.current = null; if (table.current!.letGo(speed)) router.back(); return; }
      if (!on) return;
      if (farEnough(on.grip.far, speed, innerHeight)) { out.current.leave(); return; }   // the page takes it from there
      held.current = null;
      if (on.at) moveMac(el, on.at, OPEN);
      fill(el);
    },
    leave: () => { if (openedFrom() === '/desk') router.back(); else leave(); },
  };

  // First paint, then again whenever the tile moves or changes size
  useIsoLayoutEffect(() => {
    if (shown.current === 'mac') fill(mac.current!); else seatMac();
    const resize = () => {
      document.documentElement.style.setProperty('--ratio', String(innerWidth / innerHeight));
      seatMac();
    };
    resize();
    const watch = new ResizeObserver(seatMac);
    watch.observe(document.getElementById(MAC_SCREEN)!);
    watch.observe(scroller.current!.querySelector(`.${s.page}`)!);
    addEventListener('resize', resize);
    return () => { watch.disconnect(); removeEventListener('resize', resize); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useIsoLayoutEffect(() => {
    const from = shown.current;
    if (from === view) return;
    shown.current = view;
    const el = mac.current!, at = held.current !== 'desk' && held.current?.at;
    held.current = null;
    el.getAnimations().forEach(a => a.cancel());
    el.classList.remove(s.leaving);
    if (from === 'desk') table.current?.halt(view === 'home');

    if (view === 'mac') {
      macFrom.current = from;
      const small = from === 'home' && macKeyframe();
      takeBack();
      if (small) moveMac(el, small, OPEN);
      const phone = el.querySelector('[data-bar]')?.parentElement;
      if (from === 'desk' && phone) colorBars(phone);
      el.focus({ preventScroll: true });
    }
    if (from === 'mac') {
      if (view === 'desk' && table.current) table.current.shut();
      else if (view === 'desk') seatMac();
      else {
        table.current?.reset();
        setDeskOn(false);
        // From the desk, the page is still where the desk's tile is
        if (macFrom.current === 'desk') {
          document.getElementById(MAC_SCREEN)!.scrollIntoView({ block: 'center', behavior: 'instant' });
          opener.current = scroller.current!.querySelector<HTMLElement>(`.${s.cover}[href="/mac"]`);
        }
        el.classList.add(s.leaving);
        setCorner(el, macInTile().corner);
        // It stays small until its own size takes over, or it would fill the window for a frame
        const { move, stop } = moveMac(el, at || OPEN, macKeyframe(), 'forwards');
        move.onfinish = () => { el.classList.remove(s.leaving); seatMac(); stop(); };
      }
    }
    if (view === 'desk') {
      settle(desk.current!);
      // Once the iPhone is clear of them
      if (from === 'mac') setTimeout(() => { if (shown.current === 'desk') colorBars(desk.current!); }, still() ? 0 : 260);
      if (from === 'home') {
        seatMac();   // it may have been on its way back to its tile
        deskReveal(desk.current!, true);
      }
      desk.current!.focus({ preventScroll: true });
    }
    if (from === 'desk' && view === 'home') {
      deskReveal(desk.current!, false).onfinish = () => {
        if (shown.current !== 'home') return;
        table.current?.reset();
        // Hidden before the next frame, which would show it at full size again
        flushSync(() => setDeskOn(false));
        settle(desk.current!);
      };
    }
    if (view === 'home') opener.current?.focus({ preventScroll: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  // The page scrolls inside this element, so nothing else restores it on Back
  useIsoLayoutEffect(() => {
    const el = scroller.current!;
    const y = savedScroll();
    if (location.pathname === '/') {
      if (OLD_APP_LINK.test(location.hash)) {
        // The page goes underneath, for Back to lead to
        const app = location.hash;
        history.replaceState(history.state, '', '/');
        router.push(`/mac${app}`);
      }
      else if (isTraversal() && y !== null) el.scrollTo({ top: y, behavior: 'instant' });
      else if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });
    } else if (y !== null) el.scrollTo({ top: y, behavior: 'instant' });
    const save = () => { try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ '/': el.scrollTop })); } catch {} };
    addEventListener('pagehide', save);
    return () => { save(); removeEventListener('pagehide', save); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!alone) return;
    let timer = 0;
    const soon = () => { timer = window.setTimeout(() => setAlone(false), 1500); };
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
    return () => { clearTimeout(timer); removeEventListener('load', soon); };
  }, [alone]);

  useEffect(() => {
    if (macLive) return;
    let idle = 0, late = 0;
    const wake = () => setMacLive(true);
    const soon = () => { if ('requestIdleCallback' in window) idle = requestIdleCallback(wake, { timeout: 1500 }); else idle = setTimeout(wake, 300) as unknown as number; };
    if (document.readyState === 'complete') soon();
    else {
      addEventListener('load', soon, { once: true });
      late = window.setTimeout(soon, 4000);   // pictures can be slow
    }
    return () => {
      clearTimeout(late);
      removeEventListener('load', soon);
      if ('cancelIdleCallback' in window) cancelIdleCallback(idle); else clearTimeout(idle);
    };
  }, [macLive]);

  // In its tile the Mac stays behind the wallpaper there until its own pictures
  // are in, so that it never shows with holes
  useEffect(() => {
    const el = boot.current;
    if (!macLive || !el || first === 'mac') return;
    const tile = mac.current!, last = performance.now() + 5000;
    let timer = 0;
    const look = () => {
      const edge = tile.getBoundingClientRect();
      const drawn = Array.from(el.querySelectorAll('img')).filter(img => {
        const r = img.getBoundingClientRect();
        return r.width && r.right > edge.left && r.left < edge.right && r.bottom > edge.top && r.top < edge.bottom;
      });
      if ((drawn.length && drawn.every(img => img.complete)) || performance.now() > last) el.dataset.whole = '';
      else timer = window.setTimeout(look, 120);
    };
    look();
    return () => clearTimeout(timer);
  }, [macLive, first]);

  // The browser fetches a lazy picture in here only as it comes into view, so
  // they are asked for a screen ahead, once the page itself is in
  useEffect(() => {
    if (alone) return;
    const near = new IntersectionObserver(seen => {
      for (const { isIntersecting, target } of seen) if (isIntersecting) { (target as HTMLImageElement).loading = 'eager'; near.unobserve(target); }
    }, { root: scroller.current, rootMargin: '100%' });
    const start = () => scroller.current!.querySelectorAll(`.${s.page} img[loading='lazy']`).forEach(img => near.observe(img));
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
    return () => { near.disconnect(); removeEventListener('load', start); };
  }, [alone]);

  useEffect(() => {
    if (deskLive) return;
    const near = new IntersectionObserver(([tile]) => { if (tile.isIntersecting) setDeskLive(true); }, { root: scroller.current, rootMargin: '500px' });
    near.observe(document.getElementById(DESK_TILE)!);
    return () => near.disconnect();
  }, [deskLive]);

  // Marks the section in view in the bar, and brings in its name and Resume
  // once the introduction, which has both, is out of view
  useEffect(() => {
    const el = scroller.current!;
    const bar = el.querySelector('header')!, intro = el.querySelector(`.${s.intro}`)!;
    const links = Array.from(bar.querySelectorAll('a')).filter(a => a.closest('nav'));
    let frame = 0;
    const mark = () => {
      frame = 0;
      bar.toggleAttribute('data-past', intro.getBoundingClientRect().bottom <= bar.clientHeight);
      const end = el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
      const now = end ? SECTIONS[SECTIONS.length - 1].id
        : SECTIONS.filter(x => (document.getElementById(x.id)?.getBoundingClientRect().top ?? Infinity) <= innerHeight * .4).pop()?.id;
      links.forEach(a => (now && a.hash === `#${now}` ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
    };
    const soon = () => { frame ||= requestAnimationFrame(mark); };
    mark();
    el.addEventListener('scroll', soon, { passive: true });
    return () => { el.removeEventListener('scroll', soon); cancelAnimationFrame(frame); };
  }, []);

  return (
    <>
      <div ref={scroller} className={s.scroller} data-view={view} data-alone={alone || undefined}>
        <script dangerouslySetInnerHTML={{ __html: RATIO }} />
        <div
          ref={el => inert(el, view !== 'home')} className={s.page}
          onClickCapture={e => { opener.current = (e.target as Element).closest<HTMLElement>('a, button'); }}
        >
          {page}
        </div>
        <div
          ref={el => { mac.current = el; inert(el, view !== 'mac'); }} tabIndex={-1}
          className={`${s.mac} ${view === 'mac' ? s.on : ''}`} role="region" aria-label={device}
        >
          {macLive && <div ref={boot} className={first === 'mac' ? undefined : s.boot}><Desktop active={view === 'mac'} out={out} /></div>}
        </div>
        <script dangerouslySetInnerHTML={{ __html: KEEP_SCROLL }} />
      </div>
      <div
        ref={el => { desk.current = el; inert(el, view !== 'desk'); }} tabIndex={-1}
        className={s.desk} hidden={!deskOn} role="region" aria-label="My Desk"
      >
        <div className={s.deskIn}>
          {deskLive && <Table active={view === 'desk'} stage={{ handle: table, lend, takeBack }} />}
        </div>
      </div>
      {children}
    </>
  );
}
