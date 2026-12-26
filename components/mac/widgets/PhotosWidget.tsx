'use client';
import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { widgetPhotos } from '@/constants';
import { requestPhoto, rememberShown } from '../windows/PhotosWindow';
import { WidgetFrame } from './WidgetFrame';
import { S } from '../winTypes';

// Turns through Tomy's own photos. Hover pauses, scroll or arrow keys advance,
// click opens Photos.
const TURN_MS = 7000;
const order = widgetPhotos.map(({ img, title, x = '50%' }) => ({ src: img.src, w: img.width, h: img.height, title, x }));

export default function PhotosWidget({ dark, onOpen, fluid = false, scale = 1 }: {
  dark: boolean; onOpen: (id: string) => void; fluid?: boolean; scale?: number;   // scale: how many times S it fills
}) {
  const [idx, setIdx] = useState(0);
  const [held, setHeld] = useState(false);
  const wheelAt = useRef(0);
  const layers = useRef<HTMLDivElement>(null);
  const n = order.length;
  const cur = order[idx];
  const turn = (d: number) => setIdx(i => (i + d + n) % n);

  useEffect(() => {
    if (held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => { if (!document.hidden && !layers.current?.closest('[inert]')) turn(1); }, TURN_MS);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, idx]);

  // Photos opens on the picture already showing here, then sharpens it
  const open = () => {
    rememberShown(cur.src, layers.current?.querySelector<HTMLImageElement>(`[data-src="${cur.src}"] img`));
    requestPhoto(cur.src);
    onOpen('photos');
  };

  return (
    <WidgetFrame
      dark={dark} w={fluid ? '100%' : S} h={fluid ? '100%' : S} bg={dark ? '#2b2b30' : '#e4e4ea'} onPress={open} onHover={setHeld}
      onKey={e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); turn(1); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); turn(-1); }
      }}
      onWheel={e => {
        if (Math.abs(e.deltaY) < 8 || performance.now() - wheelAt.current < 450) return;
        wheelAt.current = performance.now();
        turn(e.deltaY > 0 ? 1 : -1);
      }}
      label={`Photos: ${cur.title}. Open in Photos`}
    >
      {/* The previous photo fades out over the current one; the next preloads underneath */}
      <div ref={layers} style={{ position: 'absolute', inset: 0 }}>
        {[idx - 1, idx, idx + 1].map(i => {
          const p = order[(i + n) % n];
          const on = i === idx;
          return (
            <div key={p.src} data-src={p.src} style={{
              position: 'absolute', inset: 0,
              opacity: on ? 1 : 0, transform: on ? 'none' : 'scale(1.04)',
              transition: 'opacity .8s ease, transform 1.2s ease',
            }}>
              <Image
                // a wide shot cropped to the square renders wider than the tile
                src={p.src} alt="" fill sizes={`${Math.ceil(S * scale * Math.max(1, p.w / p.h))}px`} priority={p === order[0]}
                style={{ objectFit: 'cover', objectPosition: `${p.x} 30%` }}
              />
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,.55) 0%, rgba(0,0,0,.14) 34%, transparent 52%)' }} />
      <div key={cur.src} style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, padding: '8px 13px 11px', background: 'rgba(10,13,22,.83)', color: '#fff',
        textShadow: '0 1px 3px rgba(0,0,0,.35)', animation: 'fadeIn .6s ease',
      }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: '-.1px' }}>{cur.title}</div>
        <div style={{ fontSize: 11, fontWeight: 500, opacity: .88, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>My Photos</div>
      </div>
    </WidgetFrame>
  );
}
