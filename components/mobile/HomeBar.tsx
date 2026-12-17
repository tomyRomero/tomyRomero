import { useRef } from 'react';

export const ZOOM_RADIUS = '44px';
export type Lift = { app: Keyframe; home: Keyframe };

export default function HomeBar({ layer, home, light, onStart, onStay, onGo }: {
  layer: React.RefObject<HTMLDivElement>; home: React.RefObject<HTMLDivElement>; light: boolean;
  onStart: () => void; onStay: (from: Lift) => void; onGo: (from: Lift) => void;
}) {
  const pill = useRef<HTMLSpanElement>(null);

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const app = layer.current, hs = home.current, bar = e.currentTarget;
    if (!app || e.button !== 0) return;
    bar.setPointerCapture(e.pointerId);
    onStart();
    app.style.borderRadius = ZOOM_RADIUS;
    const vh = window.innerHeight, y0 = e.clientY;
    let lift = 0, speed = 0, lastY = y0, lastT = e.timeStamp;

    const now = (): Lift => ({
      app: { transform: app.style.transform || 'none', opacity: 1 },
      home: { transform: hs?.style.transform || 'none', opacity: Number(hs?.style.opacity || 1) },
    });
    const move = (m: PointerEvent) => {
      lift = Math.max(0, y0 - m.clientY);
      const p = Math.min(1, lift / (vh * .5));
      app.style.transform = `translateY(${-lift * .3}px) scale(${1 - p * .42})`;
      if (hs) Object.assign(hs.style, { transform: `scale(${1.12 - .12 * p})`, opacity: String(.35 + .65 * p) });
      if (pill.current) pill.current.style.opacity = String(Math.max(0, 1 - p * 3));
      if (m.timeStamp > lastT) speed = (lastY - m.clientY) / (m.timeStamp - lastT);
      lastY = m.clientY; lastT = m.timeStamp;
    };
    const up = () => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
      if (pill.current) pill.current.style.opacity = '';
      if (!lift) { onStay(now()); return; }
      if (lift > vh * .18 || (speed > .45 && lift > 24)) onGo(now());
      else onStay(now());
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
  };

  // The Home button in the nav bar does the same for keyboards and screen readers
  return (
    <div aria-hidden="true" onPointerDown={down} style={{
      position: 'absolute', left: '50%', bottom: 0, zIndex: 21, transform: 'translateX(-50%)',
      width: 'min(64%, 260px)', height: 'calc(28px + env(safe-area-inset-bottom, 0px))',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))', touchAction: 'none', cursor: 'grab',
    }}>
      <span ref={pill} style={{
        width: 134, height: 5, borderRadius: 3, transition: 'opacity .2s ease',
        background: light ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.8)',
      }} />
    </div>
  );
}
