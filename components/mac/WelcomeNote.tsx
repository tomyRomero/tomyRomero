'use client';
import { readPreference, writePreference } from '@/components/preferences';
import { useCallback, useEffect, useRef, useState } from 'react';
import { arrival } from './winTypes';
import s from './note.module.css';

const W = 252, H = 176;
const READ = 8000;   // how long it stays once the visitor starts using the Mac

// Just above the Dock. Terminal has the corner under the widgets where there is
// room for it, so the note goes over the empty foot of Skills' sidebar; on
// smaller screens that corner is free and the note takes it.
function spot() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const [skills, terminal] = arrival(vw, vh);
  const top = Math.max(40, vh - 108 - H);
  return { left: terminal ? Math.max(14, skills.x - 52) : vw - W - 22, top };
}

// A sticky note that slaps onto the screen the first time the Mac opens. It can be
// dragged, and falls off once closed or once the visitor is under way.
export default function WelcomeNote() {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [keys, setKeys] = useState('⌘K');
  const [run, setRun] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const over = useRef(false);

  const show = useCallback(() => {
    if (!/mac|iphone|ipad/i.test(navigator.platform)) setKeys('Ctrl K');
    setLeaving(false);
    over.current = false;
    setAt(spot());
    setRun(r => r + 1);
  }, []);
  const close = useCallback(() => {
    setLeaving(true);
    writePreference('welcomed', '1');
  }, []);

  useEffect(() => {
    if (readPreference('welcomed')) return;
    const t = setTimeout(show, 1300);
    return () => clearTimeout(t);
  }, [show]);

  // Help > Show Welcome Note
  useEffect(() => {
    window.addEventListener('welcomeReplay', show);
    return () => window.removeEventListener('welcomeReplay', show);
  }, [show]);

  // Under way: a click or a key anywhere else starts the clock; the pointer or the
  // focus resting on the note holds it
  const up = at !== null;
  useEffect(() => {
    if (!up || leaving) return;
    let timer = 0;
    const end = () => { if (over.current) timer = window.setTimeout(end, 1500); else close(); };
    const begin = (e: Event) => {
      if (timer || root.current?.contains(e.target as Node)) return;
      timer = window.setTimeout(end, READ);
    };
    window.addEventListener('pointerdown', begin, true);
    window.addEventListener('keydown', begin, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', begin, true);
      window.removeEventListener('keydown', begin, true);
    };
  }, [up, leaving, run, close]);

  // Resizing the browser puts it back in its place
  useEffect(() => {
    if (!up) return;
    const place = () => setAt(spot());
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [up]);

  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button') || !at) return;
    const el = e.currentTarget, dx = e.clientX - at.left, dy = e.clientY - at.top;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setAt({
      left: Math.min(window.innerWidth - 60, Math.max(60 - W, ev.clientX - dx)),
      top: Math.min(window.innerHeight - 60, Math.max(30, ev.clientY - dy)),
    });
    const drop = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', drop);
      el.removeEventListener('pointercancel', drop);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
  };

  if (!at) return null;
  return (
    <div
      key={run}
      ref={root}
      role="region"
      aria-label="Welcome note"
      className={`mac-notif ${s.note}`}
      data-leaving={leaving || undefined}
      style={{ left: at.left, top: at.top, width: W, minHeight: H }}
      onPointerDown={drag}
      onPointerEnter={() => { over.current = true; }}
      onPointerLeave={() => { over.current = false; }}
      onFocus={() => { over.current = true; }}
      onBlur={() => { over.current = false; }}
      onAnimationEnd={e => { if (leaving && e.target === e.currentTarget) setAt(null); }}
    >
      <div className={s.paper}>
        <button onClick={close} aria-label="Close note" className={s.close}>
          <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m1.5 1.5 9 9M10.5 1.5l-9 9" /></svg>
        </button>
        <strong>Hi, I&apos;m Tomy!</strong>
        <p>This Mac works. Drag the windows, poke the Dock, or press {keys} to find things.</p>
      </div>
    </div>
  );
}
