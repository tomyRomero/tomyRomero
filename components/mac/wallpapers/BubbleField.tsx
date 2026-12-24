'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { still } from '@/components/effects';
import { DOCK_SPACE, MENU_BAR_H } from '../winTypes';
import { BUBBLES, bubbleAt, hoverBubble, isDrawn, onBubbleChange, popBubble } from './bubbleSim';
import { runLoop } from './gl';

// Pop: droplets thrown in a ring, plus a few tiny bubbles set free
const POP_DROPS = Array.from({ length: 10 }, (_, k) => {
  const a = (k / 10) * Math.PI * 2 + (k % 2 ? .18 : -.12);
  const r = 34 + (k % 3) * 9;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, s: 3 + (k % 3) };
});
const POP_MICRO = [{ x: -8, y: -46, s: 5 }, { x: 10, y: -62, s: 4 }, { x: -2, y: -78, s: 3 }, { x: 14, y: -38, s: 3 }];

// Stands in for the shader's glass where there is no WebGL
function BubbleGlass({ size, dark }: { size: number; dark: boolean }) {
  return (
    <span className="wp-bubble-glass" style={{
      position: 'relative', display: 'block', width: size, height: size, borderRadius: '50%',
      background: dark
        ? 'radial-gradient(circle at 50% 55%, rgba(120,210,255,.05) 0%, rgba(120,210,255,.08) 55%, rgba(170,230,255,.32) 84%, rgba(220,245,255,.7) 97%, rgba(220,245,255,0) 100%)'
        : 'radial-gradient(circle at 50% 55%, rgba(255,255,255,.08) 0%, rgba(255,255,255,.1) 55%, rgba(255,255,255,.42) 84%, rgba(255,255,255,.95) 97%, rgba(255,255,255,0) 100%)',
      boxShadow: dark ? '0 0 14px rgba(110,220,255,.18)' : '0 4px 14px rgba(10,70,110,.12)',
    }}>
      <span className="wp-bubble-film" style={{
        position: 'absolute', inset: 0, borderRadius: '50%',
        background: 'conic-gradient(from 0deg, rgba(255,80,170,.55), rgba(80,200,255,.5), rgba(255,230,90,.5), rgba(90,255,170,.5), rgba(170,110,255,.55), rgba(255,80,170,.55))',
        WebkitMask: 'radial-gradient(circle, transparent 74%, #000 88%, transparent 100%)',
        mask: 'radial-gradient(circle, transparent 74%, #000 88%, transparent 100%)',
        opacity: dark ? .45 : .6,
      }} />
      <span style={{
        position: 'absolute', left: '17%', top: '13%', width: '40%', height: '24%', borderRadius: '50%',
        transform: 'rotate(-32deg)',
        background: 'radial-gradient(ellipse at center, rgba(255,255,255,.95) 0%, rgba(255,255,255,.5) 40%, rgba(255,255,255,0) 72%)',
      }} />
      <span style={{
        position: 'absolute', right: '18%', bottom: '14%', width: '18%', height: '11%', borderRadius: '50%',
        transform: 'rotate(-32deg)',
        background: 'radial-gradient(ellipse at center, rgba(255,255,255,.6), rgba(255,255,255,0) 70%)',
      }} />
    </span>
  );
}

// The wallpaper fills the screen; the field runs from the menu bar to the Dock
function inField(i: number, field: HTMLElement) {
  const at = bubbleAt(i, field.clientWidth, MENU_BAR_H + field.clientHeight + DOCK_SPACE);
  return at && { ...at, y: at.y - MENU_BAR_H };
}

// The bubbles' buttons, below the windows. They follow the bubbles the shader draws.
export default function BubbleField({ dark }: { dark: boolean }) {
  const field = useRef<HTMLDivElement>(null);
  const drawnGlass = useSyncExternalStore(onBubbleChange, isDrawn, () => false);
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number; size: number }[]>([]);
  const burstId = useRef(0);

  useEffect(() => {
    const el = field.current!;
    const place = () => BUBBLES.forEach((_, i) => {
      const button = el.children[i] as HTMLElement, at = inField(i, el);
      button.style.visibility = at ? 'visible' : 'hidden';
      if (at) button.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`;
    });
    place();
    const stop = still() ? onBubbleChange(place) : runLoop(el, place, 60);
    window.addEventListener('resize', place);
    return () => {
      stop();
      window.removeEventListener('resize', place);
      hoverBubble(-1);
    };
  }, []);

  const pop = (i: number) => {
    const at = inField(i, field.current!);
    if (!at) return;
    const id = ++burstId.current;
    setBursts(b => [...b, { id, x: at.x, y: at.y, size: at.r * 2 }]);
    popBubble(i);
    setTimeout(() => setBursts(b => b.filter(x => x.id !== id)), 900);
  };

  return (
    <div ref={field} style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }} aria-hidden="true">
      {BUBBLES.map((b, i) => {
        // 44px minimum hit target
        const hit = Math.max(b.size, 44);
        return (
          <button
            key={i}
            className="wp-bubble"
            tabIndex={-1}
            onClick={() => pop(i)}
            onMouseEnter={() => hoverBubble(i)}
            onMouseLeave={() => hoverBubble(-1)}
            style={{
              position: 'absolute', left: 0, top: 0, width: hit, height: hit, visibility: 'hidden',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: 0, background: 'transparent', border: 'none', pointerEvents: 'auto', cursor: 'pointer',
            }}
          >
            {!drawnGlass && <BubbleGlass size={b.size} dark={dark} />}
          </button>
        );
      })}

      {bursts.map(b => (
        <div key={b.id} style={{ position: 'absolute', left: b.x, top: b.y, width: 0, height: 0, zIndex: 3 }}>
          <div style={{
            position: 'absolute', left: -b.size / 2, top: -b.size / 2, width: b.size, height: b.size, borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,255,255,.7), rgba(255,255,255,0) 70%)',
            animation: 'bubbleFlash .22s ease-out both',
          }} />
          <div style={{
            position: 'absolute', left: -b.size / 2, top: -b.size / 2,
            width: b.size, height: b.size, borderRadius: '50%',
            border: dark ? '1.5px solid rgba(200,240,255,.8)' : '1.5px solid rgba(255,255,255,.95)',
            animation: 'bubblePopRing .42s cubic-bezier(.2,.7,.3,1) both',
          }} />
          {POP_DROPS.map((d, k) => (
            <div key={k} style={{
              position: 'absolute', left: -d.s / 2, top: -d.s / 2, width: d.s, height: d.s,
              borderRadius: '50%',
              background: dark ? 'rgba(210,245,255,.9)' : 'rgba(255,255,255,.95)',
              boxShadow: dark ? '0 0 6px rgba(120,220,255,.6)' : '0 1px 3px rgba(10,70,110,.25)',
              animation: `bubblePopDrop .55s cubic-bezier(.15,.8,.3,1) ${k * 8}ms both`,
              ['--dx' as string]: `${(d.x * (b.size / 44)).toFixed(1)}px`,
              ['--dy' as string]: `${(d.y * (b.size / 44)).toFixed(1)}px`,
            } as React.CSSProperties} />
          ))}
          {POP_MICRO.map((m, k) => (
            <div key={`m${k}`} style={{
              position: 'absolute', left: m.x - m.s / 2, top: -m.s / 2, width: m.s, height: m.s, borderRadius: '50%',
              border: dark ? '1px solid rgba(200,240,255,.8)' : '1px solid rgba(255,255,255,.95)',
              animation: `bubbleMicro .85s ease-out ${60 + k * 40}ms both`,
              ['--my' as string]: `${m.y}px`,
            } as React.CSSProperties} />
          ))}
        </div>
      ))}
    </div>
  );
}
