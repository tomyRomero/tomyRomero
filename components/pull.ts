import { clamp } from './spring';

// A finger that takes hold of what is on screen and pulls it down: an app
// (mobile/zoom.ts), a thing on the desk or a card from its box (table/). Or
// swipes it up by the bar at the bottom of the phone: an app, or the whole phone.

const BAR = 52;     // px, the strip at the top where a pull always starts
const EDGE = 26;    // px, the strip along the bottom where a swipe up does
const FLICK = 120;  // px, as far as a pull has to go on a large screen: the size of a flick

export type Way = 1 | -1;   // down, up
type Told = {
  // Whether a pull may start here: once it goes that way, or at once for what is caught as it moves
  ready: (x: number, y: number, on: Element) => 'down' | 'up' | 'now' | false;
  take: (x: number, y: number, way: Way) => void;
  // dt: seconds since the last one, 0 the first time
  drag: (x: number, y: number, dt: number) => void;
  // speed: px/s the way it is pulled, and 0 for a finger that stopped before it lifted
  letGo: (speed: number) => void;
};

export const farEnough = (dy: number, vy: number, height: number) => dy + vy * 0.2 > Math.min(height * 0.15, FLICK);

export const onEdge = (y: number, height: number) => y > height - EDGE;

// What a finger carries gets smaller the further it goes, and the point it was
// taken by stays under it
export class Grip {
  far = 0;          // px, the way it is pulled
  private ax: number; private ay: number;
  constructor(x: number, private y: number, private way: Way, readonly s = 1, left = 0, top = 0) {
    this.ax = (x - left) / s;
    this.ay = (y - top) / s;
  }
  move(x: number, y: number, height: number) {
    this.far = (y - this.y) * this.way;
    const part = this.far / height;
    // Up, it keeps its top in the window. Down, the further it is pulled the less
    // each millimeter shrinks it.
    const less = this.way < 0 ? 1.12 * part : 0.62 * (part > 0 ? 1 - Math.exp(-part / 0.62) : part);
    const s = clamp(this.s - less, 0.3, 1);
    // Pushed up past full screen it resists
    return s === 1 ? { left: 0, top: Math.min(0, y - this.ay) * 0.12, s } : { left: x - this.ax * s, top: y - this.ay * s, s };
  }
}

// Everything that scrolls between the finger and `until` is at its top, or the
// finger is on the strip above it
export function atTop(on: Element, y: number, until: Element) {
  if (y < BAR) return true;
  for (let el: Element | null = on; el && el !== until; el = el.parentElement) {
    if (el.scrollTop > 0 || el.matches('input, textarea')) return false;
  }
  return true;
}

// One finger does one thing: what took hold of it first keeps it
let holder: object | null = null;
let landed: Event | null = null;

type Point = { clientX: number; clientY: number };
type Hand = {
  down: (p: Point, on: Element) => void;
  move: (p: Point, e: Event) => void;
  up: (e: Event) => void;
  moved: () => boolean;   // the click that follows is not a tap
};

// `handle` is what a mouse can take hold of: elsewhere it selects text
function watch(root: HTMLElement, handle: string | null, { down, move, up, moved }: Hand) {
  const events = new AbortController(), { signal } = events;
  const land = (p: Point, e: Event) => {
    if (landed !== e) { landed = e; holder = null; }
    down(p, e.target as Element);
  };

  root.addEventListener('touchstart', e => {
    // Two fingers zoom the page
    if (e.touches.length > 1) up(e); else land(e.touches[0], e);
  }, { passive: true, signal });
  root.addEventListener('touchmove', e => move(e.touches[0], e), { passive: false, signal });
  root.addEventListener('touchend', up, { signal });
  root.addEventListener('touchcancel', up, { signal });

  if (handle) root.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button || !(e.target as Element).closest(handle)) return;
    land(e, e);
    const over = new AbortController(), go = { signal: over.signal };
    const end = (m: PointerEvent) => { over.abort(); up(m); };
    addEventListener('pointermove', m => move(m, m), go);
    addEventListener('pointerup', end, go);
    addEventListener('pointercancel', end, go);
  }, { signal });

  root.addEventListener('click', e => {
    if (!moved()) return;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal });

  return () => events.abort();
}
// Zoomed in, a finger moves the page
const zoomedIn = () => (window.visualViewport?.scale ?? 1) > 1.01;

// across: pulled sideways, so x and y trade places. 'down' is to the right there, 'up' to the left.
export function watchPull(root: HTMLElement, handle: string | null, told: Told, across = false) {
  let phase: 'down' | 'up' | 'now' | false = false, pulled = false;
  let x0 = 0, y0 = 0, last = 0, y1 = 0, vy = 0, way: Way = 1;
  // Measured from where the element is as a finger lands: it may move under it
  let left = 0, top = 0;
  const place = (p: Point) => {
    const x = p.clientX - left, y = p.clientY - top;
    return across ? [y, x] : [x, y];
  };

  const take = (x: number, y: number) => {
    phase = 'now';
    pulled = true;
    holder = told;
    last = vy = 0;
    told.take(x, y, way);
  };
  return watch(root, handle, {
    down: (p, on) => {
      ({ left, top } = root.getBoundingClientRect());
      const [x, y] = place(p);
      pulled = false;
      phase = !holder && !zoomedIn() && told.ready(x, y, on);
      [x0, y0] = [x, y];
      way = phase === 'up' ? -1 : 1;
      if (phase === 'now') take(x, y);
    },
    move: (p, e) => {
      if (holder && holder !== told) phase = false;
      const [x, y] = place(p);
      if (phase === 'down' || phase === 'up') {
        const dx = x - x0, dy = (y - y0) * way;
        if (dy > 0 && dy >= Math.abs(dx) * (across ? 1.25 : 0.8)) {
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
    },
    up: e => {
      if (phase === 'now') {
        if (e.cancelable) e.preventDefault();
        holder = null;
        told.letGo(e.timeStamp - last > 90 ? 0 : vy * way);
        setTimeout(() => { pulled = false; });
      }
      phase = false;
    },
    moved: () => pulled,
  });
}

// A finger that stays where it landed, and may then carry something. All places
// are the window's.
export function watchHold(root: HTMLElement, handle: string | null, told: {
  ready: (on: Element) => number | false;   // ms it has to stay
  held: (on: Element, x: number, y: number) => void;
  drag: (x: number, y: number) => void;
  letGo: () => void;
}) {
  let timer = 0, held = false, quiet = false, x0 = 0, y0 = 0;
  const stop = watch(root, handle, {
    down: (p, on) => {
      clearTimeout(timer);
      held = quiet = false;
      const wait = !holder && !zoomedIn() && told.ready(on);
      if (wait === false) return;
      [x0, y0] = [p.clientX, p.clientY];
      timer = window.setTimeout(() => {
        if (holder) return;
        holder = told;
        held = quiet = true;
        told.held(on, x0, y0);
      }, wait);
    },
    move: (p, e) => {
      if (held) {
        if (e.cancelable) e.preventDefault();
        told.drag(p.clientX, p.clientY);
      } else if (Math.hypot(p.clientX - x0, p.clientY - y0) > 8) clearTimeout(timer);
    },
    up: e => {
      clearTimeout(timer);
      if (!held) return;
      if (e.cancelable) e.preventDefault();
      held = false;
      holder = null;
      told.letGo();
      setTimeout(() => { quiet = false; });
    },
    moved: () => quiet,
  });
  return () => { clearTimeout(timer); stop(); };
}
