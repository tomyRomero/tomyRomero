// A finger that takes hold of what is on screen and pulls it down: an app
// (mobile/zoom.ts), a thing on the desk or a card from its box (table/).

const BAR = 52;     // px, the strip at the top where a pull always starts
const FLICK = 120;  // px, as far as a pull has to go on a large screen: the size of a flick

type Told = {
  // Whether a pull may start here: once it goes down, or at once for what is caught as it moves
  ready: (x: number, y: number, on: Element) => 'down' | 'now' | false;
  take: (x: number, y: number) => void;
  // dt: seconds since the last one, 0 the first time
  drag: (x: number, y: number, dt: number) => void;
  // vy: px/s down, and 0 for a finger that stopped before it lifted
  letGo: (vy: number) => void;
};

export const farEnough = (dy: number, vy: number, height: number) => dy + vy * 0.2 > Math.min(height * 0.15, FLICK);

// Everything that scrolls between the finger and `until` is at its top, or the
// finger is on the strip above it
export function atTop(on: Element, y: number, until: Element) {
  if (y < BAR) return true;
  for (let el: Element | null = on; el && el !== until; el = el.parentElement) {
    if (el.scrollTop > 0 || el.matches('input, textarea')) return false;
  }
  return true;
}

// `handle` is what a mouse can pull by: elsewhere it selects text
export function watchPull(root: HTMLElement, handle: string | null, told: Told) {
  const events = new AbortController(), { signal } = events;
  let phase: 'down' | 'now' | false = false, pulled = false;
  let x0 = 0, y0 = 0, last = 0, y1 = 0, vy = 0;
  // Measured from where the element is as a finger lands: it may move under it
  let left = 0, top = 0;
  type Point = { clientX: number; clientY: number };

  const take = (x: number, y: number) => {
    phase = 'now';
    pulled = true;
    last = vy = 0;
    told.take(x, y);
  };
  const down = (p: Point, on: Element) => {
    ({ left, top } = root.getBoundingClientRect());
    const x = p.clientX - left, y = p.clientY - top;
    pulled = false;
    // Zoomed in, a finger moves the page
    phase = (window.visualViewport?.scale ?? 1) <= 1.01 && told.ready(x, y, on);
    [x0, y0] = [x, y];
    if (phase === 'now') take(x, y);
  };
  const move = (p: Point, e: Event) => {
    const x = p.clientX - left, y = p.clientY - top;
    if (phase === 'down') {
      const dx = x - x0, dy = y - y0;
      if (dy > 0 && dy >= Math.abs(dx) * 0.8) {
        if (e.cancelable) e.preventDefault();   // or the page under it would scroll
        if (dy > 7) take(x, y);
      } else if (Math.abs(dx) > 9 || dy < -5) phase = false;
    }
    if (phase !== 'now') return;
    if (e.cancelable) e.preventDefault();
    const dt = last ? (e.timeStamp - last) / 1000 : 0;
    if (dt > 0.001) vy += ((y - y1) / dt - vy) * 0.55;
    [last, y1] = [e.timeStamp, y];
    told.drag(x, y, dt);
  };
  const up = (e: Event) => {
    if (phase === 'now') {
      if (e.cancelable) e.preventDefault();
      told.letGo(e.timeStamp - last > 90 ? 0 : vy);
      setTimeout(() => { pulled = false; });
    }
    phase = false;
  };

  root.addEventListener('touchstart', e => {
    // Two fingers zoom the page
    if (e.touches.length > 1) up(e); else down(e.touches[0], e.target as Element);
  }, { passive: true, signal });
  root.addEventListener('touchmove', e => move(e.touches[0], e), { passive: false, signal });
  root.addEventListener('touchend', up, { signal });
  root.addEventListener('touchcancel', up, { signal });

  if (handle) root.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button || !(e.target as Element).closest(handle)) return;
    down(e, e.target as Element);
    const over = new AbortController(), go = { signal: over.signal };
    const end = (m: PointerEvent) => { over.abort(); up(m); };
    addEventListener('pointermove', m => move(m, m), go);
    addEventListener('pointerup', end, go);
    addEventListener('pointercancel', end, go);
  }, { signal });

  // The click that ends a pull is not a tap
  root.addEventListener('click', e => {
    if (!pulled) return;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal });

  return () => events.abort();
}
