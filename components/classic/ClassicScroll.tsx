'use client';
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { isTraversal } from '@/components/nav';
import { KEEP_SCROLL, SCROLL_KEY, SECTIONS } from './shared';

// The page scrolls inside this element rather than the window, so neither the
// browser nor Next restores it on Back. Positions are kept per path.
const saved = (): Record<string, number> => {
  try { return JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}'); } catch { return {}; }
};

const never = () => () => {};

export default function ClassicScroll({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // True only while hydrating a full page load
  const hydrating = useRef(useSyncExternalStore(never, () => false, () => true));

  useLayoutEffect(() => {
    const el = ref.current!;
    const path = location.pathname;
    // A full load was already handled by KEEP_SCROLL
    if (!hydrating.current) {
      const y = saved()[path];
      if (isTraversal() && y != null) el.scrollTo({ top: y, behavior: 'instant' });
      else if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });
    }
    const save = () => {
      try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ ...saved(), [path]: el.scrollTop })); } catch {}
    };
    addEventListener('pagehide', save);
    return () => { save(); removeEventListener('pagehide', save); };
  }, []);

  // Keep the sticky nav bar synced with the section in view on /classic
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const path = location.pathname.replace(/\/+$/, '');
    if (path !== '/classic') return;

    const ids = SECTIONS.map(x => x.id);
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('header nav[aria-label="Sections"] a'));
    if (!links.length) return;

    let raf = 0;
    const sync = () => {
      raf = 0;
      const top = el.getBoundingClientRect().top;
      let active = '';
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
        active = ids[ids.length - 1];
      } else {
        for (const id of ids) {
          const sec = document.getElementById(id);
          if (sec && sec.getBoundingClientRect().top - top <= 140) active = id;
        }
      }
      for (const a of links) {
        if (active && a.hash === `#${active}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(sync); };
    sync();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
      <script dangerouslySetInnerHTML={{ __html: KEEP_SCROLL }} />
    </div>
  );
}
