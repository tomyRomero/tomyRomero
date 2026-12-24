import { still } from '@/components/effects';
import { CM, MARGIN, SIZES, type Layout, type ThingName } from './things';

// Things on springs. Each one is pulled to where it should be, so it can be
// dragged, thrown, scattered and put back, and always settles by itself.

type Axis = { at: number; v: number; to: number };
type Part = { name: ThingName; el: HTMLElement; shadow: HTMLElement; label: HTMLElement; grip: HTMLElement };
export type Body = Part & {
  w: number; h: number;           // cm
  x: Axis; y: Axis; turn: Axis; scale: Axis; lift: Axis;
  stiff: number; damp: number;
  wait: number;                   // seconds before it starts to move
  labelY: number;                 // from its center, at scale 1
};
type Pose = { x: number; y: number; scale: number; turn?: number; lift?: number };
type Options = {
  narrow: boolean;
  // Fractions of the desk (left, top, right, bottom) kept clear when scattering
  clear: readonly [number, number, number, number];
  onMessy: (messy: boolean) => void;
};

const axis = (at = 0): Axis => ({ at, v: 0, to: at });
const either = () => Math.random() - 0.5;
const limit = (n: number, most: number) => Math.max(-most, Math.min(most, n));

function follow(a: Axis, stiff: number, damp: number, dt: number, extra = 0) {
  a.v += ((a.to + extra - a.at) * stiff - a.v * damp) * dt;
  a.at += a.v * dt;
}
const resting = (a: Axis, close: number) => Math.abs(a.v) < close * 5 && Math.abs(a.to - a.at) < close;

export class Springs {
  readonly bodies: Body[];
  width = 0;
  height = 0;
  unit = 1;                       // the desk's scale in this window
  messy = false;
  held: ThingName | null = null;  // the thing being looked at; the rest are off the desk

  private grabbed: { body: Body; dx: number; dy: number; x: number; y: number; moved: number } | null = null;
  private places: Layout = {};
  private drawn = { width: 1, height: 1 };
  private frame = 0;
  private last = 0;
  private z = 10;
  private still = still();
  private landing = 0;
  private events = new AbortController();

  constructor(private desk: HTMLElement, parts: Part[], private options: Options) {
    this.bodies = parts.map(part => ({
      ...part, w: SIZES[part.name][0], h: SIZES[part.name][1],
      x: axis(), y: axis(), turn: axis(), scale: axis(1), lift: axis(),
      stiff: 130, damp: 17, wait: 0, labelY: 0,
    }));
    this.bodies.forEach(b => this.listen(b));
  }

  // How much of the desk is in view: a tall one scrolls
  get view() { return this.desk.parentElement!.clientHeight; }

  get(name: ThingName) { return this.bodies.find(b => b.name === name)!; }

  // Fits a layout drawn for `drawn` pixels to the desk as it is now
  arrange(places: Layout, drawn: { width: number; height: number }) {
    this.places = places;
    this.drawn = drawn;
    this.width = this.desk.clientWidth;
    this.height = this.desk.clientHeight;
    this.unit = this.options.narrow ? this.width / drawn.width : Math.min(this.width / drawn.width, this.height / drawn.height);
    if (!this.held && !this.messy) this.bodies.forEach(b => this.place(b));
    this.wake();
  }

  private spot(b: Body): Pose {
    const [x, y, scale] = this.places[b.name]!;
    const fx = this.width / this.drawn.width;
    const fy = this.options.narrow ? fx : this.height / this.drawn.height;
    return { x: x * fx, y: y * fy, scale: scale * this.unit };
  }
  private place(b: Body) {
    const [, y, scale, labelY] = this.places[b.name]!;
    b.labelY = (labelY - y) / scale;
    this.pose(b, this.spot(b));
  }
  pose(b: Body, { x, y, scale, turn = 0, lift = 0 }: Pose) {
    b.x.to = x; b.y.to = y; b.scale.to = scale; b.turn.to = turn; b.lift.to = lift;
    this.wake();
  }
  raise(b: Body) { b.el.style.zIndex = String(++this.z); }

  // Its place on the tidy desk: center and scale
  home(name: ThingName): [number, number, number] {
    const { x, y, scale } = this.spot(this.get(name));
    return [x, y, scale];
  }

  // Puts everything, or one thing, in place at once, with no travel
  jump(only?: ThingName) {
    this.bodies.forEach(b => {
      if (only && b.name !== only) return;
      b.wait = 0;
      for (const a of [b.x, b.y, b.turn, b.scale, b.lift]) { a.at = a.to; a.v = 0; }
    });
    this.draw();
  }

  tidy() {
    this.bodies.forEach(b => { b.stiff = 150; b.damp = 19; b.wait = this.still ? 0 : Math.random() * 0.16; this.place(b); });
    this.setMessy(false);
  }

  mess() {
    const { narrow, clear } = this.options, edge = narrow ? 40 : 90;
    this.bodies.forEach(b => {
      const home = this.spot(b);
      let x = narrow ? home.x + either() * 110 : edge + Math.random() * (this.width - 2 * edge);
      let y = narrow ? home.y + either() * 110 : edge + Math.random() * (this.height - 2 * edge);
      if (!narrow) {
        const reach = 0.4 * Math.hypot(b.w, b.h) * CM * home.scale;
        const [l, t, r, d] = [clear[0] * this.width - reach, clear[1] * this.height - reach, clear[2] * this.width + reach, clear[3] * this.height + reach];
        if (x > l && x < r && y > t && y < d) y = y < (t + d) / 2 ? t : d;
      }
      x = Math.max(0, Math.min(this.width, x));
      b.stiff = 70 + Math.random() * 50;
      b.damp = 11;
      this.pose(b, { x, y, scale: home.scale, turn: either() * 150 });
      b.turn.v += either() * 600;
    });
    this.setMessy(true);
  }

  // Everything lands on the desk from outside it, then straightens itself
  arrive() {
    if (this.still) { this.tidy(); return; }
    this.bodies.forEach(b => {
      const angle = Math.random() * Math.PI * 2;
      b.x.at = this.width / 2 + Math.cos(angle) * this.width * 0.8;
      b.y.at = this.view / 2 + Math.sin(angle) * this.view * 1.1;
      b.turn.at = either() * 300;
      b.scale.at = this.spot(b).scale;
    });
    this.mess();
    this.landing = window.setTimeout(() => { if (this.messy && !this.grabbed && !this.held) this.tidy(); }, this.options.narrow ? 700 : 1150);
  }

  // Clears the desk around one thing. top is how far the desk is scrolled.
  sendAway(keep: ThingName, top: number, far: number) {
    this.held = keep;
    const cx = this.width / 2, cy = top + this.view / 2, distance = far * Math.hypot(this.width, this.view);
    this.bodies.forEach(b => {
      b.el.inert = true;
      if (b.name === keep) return;
      const dx = b.x.at - cx || 1, dy = b.y.at - cy || 1, d = Math.hypot(dx, dy);
      b.stiff = 60;
      b.damp = 15;
      b.wait = 0;
      this.pose(b, { x: cx + dx / d * distance, y: cy + dy / d * distance, scale: b.scale.to, turn: dx > 0 ? 50 : -50 });
    });
  }
  bringBack() {
    this.held = null;
    this.bodies.forEach(b => { b.el.inert = false; });
    this.tidy();
  }

  nudge(name: ThingName) {
    const b = this.get(name);
    b.turn.v += either() < 0 ? -160 : 160;
    b.scale.v += b.scale.at / 2;
    this.wake();
  }

  sleep() { cancelAnimationFrame(this.frame); this.frame = 0; }
  dispose() { clearTimeout(this.landing); this.sleep(); this.events.abort(); }

  private setMessy(messy: boolean) {
    if (messy !== this.messy) { this.messy = messy; this.options.onMessy(messy); }
    this.wake();
  }

  // Runs only while something moves
  private wake() {
    if (this.still) { this.jump(); return; }
    if (this.frame) return;
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.034, (now - this.last) / 1000);
      this.last = now;
      for (let i = 0; i < 3; i++) this.step(dt / 3);
      this.draw();
      this.frame = this.moving() ? requestAnimationFrame(tick) : 0;
    };
    this.frame = requestAnimationFrame(tick);
  }
  private moving() {
    return !!this.grabbed || this.bodies.some(b => b.wait > 0
      || ![b.x, b.y, b.turn].every(a => resting(a, 0.05)) || ![b.scale, b.lift].every(a => resting(a, 0.0005)));
  }

  private step(dt: number) {
    for (const b of this.bodies) {
      if (b.wait > 0) { b.wait -= dt; continue; }
      for (const a of [b.x, b.y, b.scale]) follow(a, b.stiff, b.damp, dt);
      follow(b.turn, b.stiff, b.damp, dt, this.grabbed?.body === b ? limit(b.x.v * 0.012, 14) : 0);
      follow(b.lift, 210, 22, dt);
    }
  }

  private draw() {
    for (const b of this.bodies) {
      const { x, y, turn, scale, lift } = b, up = lift.at * this.unit * 12;
      const move = (dx: number, dy: number, k: number) => `translate3d(${x.at + dx}px, ${y.at + dy}px, 0) rotate(${turn.at}deg) scale(${k})`;
      b.el.style.transform = move(-up / 2, -up, scale.at * (1 + lift.at * 0.045));
      b.shadow.style.transform = move(up * 0.9, up * 0.9, scale.at * (1 + lift.at * 0.02));
      b.shadow.style.opacity = String(1 - lift.at * 0.3);
      const below = this.messy ? b.h / 2 * CM * 0.9 : b.labelY;
      b.label.style.transform = `translate3d(${x.at}px, ${y.at + below * scale.at}px, 0) translateX(-50%) rotate(var(--tilt))`;
    }
  }

  // Things in the way of a dragged one move aside
  private shove(by: Body) {
    for (const b of this.bodies) {
      if (b === by) continue;
      const dx = b.x.at - by.x.at, dy = b.y.at - by.y.at, d = Math.hypot(dx, dy) || 1;
      const room = (Math.min(b.w, b.h) * b.scale.at + Math.min(by.w, by.h) * by.scale.at) * CM * 0.42;
      if (d >= room) continue;
      const push = (room - d) / 2;
      b.x.to = b.x.at += dx / d * push;
      b.y.to = b.y.at += dy / d * push;
      b.turn.to += Math.sign(dx) * push * 0.24;
    }
  }

  private listen(b: Body) {
    const { signal } = this.events;
    const label = (on: boolean) => { b.label.toggleAttribute('data-shown', on); };
    const lift = (on: boolean) => {
      label(on);
      if (this.held || this.grabbed) return;
      b.lift.to = on ? 0.6 : 0;
      this.wake();
    };
    let dragged = false;

    b.grip.addEventListener('pointerdown', e => {
      dragged = false;
      if (this.held || this.options.narrow || e.button) return;
      this.grabbed = { body: b, dx: e.clientX - b.x.at, dy: e.clientY - b.y.at, x: e.clientX, y: e.clientY, moved: 0 };
      b.grip.setPointerCapture(e.pointerId);
      this.raise(b);
      b.lift.to = 1;
      this.wake();
    }, { signal });
    b.grip.addEventListener('pointermove', e => {
      const g = this.grabbed;
      if (g?.body !== b) return;
      g.moved = Math.max(g.moved, Math.hypot(e.clientX - g.x, e.clientY - g.y));
      if (g.moved < 5) return;
      dragged = true;
      b.stiff = 420;
      b.damp = 32;
      b.wait = 0;
      b.x.to = e.clientX - g.dx;
      b.y.to = e.clientY - g.dy;
      this.shove(b);
      if (this.messy) this.wake(); else this.setMessy(true);
    }, { signal });
    const release = () => {
      if (this.grabbed?.body !== b) return;
      this.grabbed = null;
      b.lift.to = 0;
      if (!dragged) return;
      // It keeps some of the speed it was let go with
      b.stiff = 60;
      b.damp = 14;
      b.x.to = Math.max(40, Math.min(this.width - 40, b.x.at + b.x.v * 0.22));
      b.y.to = Math.max(40, Math.min(this.height - 40, b.y.at + b.y.v * 0.22));
      b.turn.to = b.turn.at + limit(b.x.v * 0.03, 60);
      this.wake();
    };
    b.grip.addEventListener('pointerup', release, { signal });
    b.grip.addEventListener('pointercancel', release, { signal });
    // The click that ends a drag opens nothing
    b.el.addEventListener('click', e => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    }, { signal, capture: true });

    b.el.addEventListener('pointerenter', () => lift(true), { signal });
    b.el.addEventListener('pointerleave', () => lift(false), { signal });
    b.el.addEventListener('focus', () => { if (b.el.matches(':focus-visible')) lift(true); }, { signal });
    b.el.addEventListener('blur', () => lift(false), { signal });
  }
}

// The picture of a thing, its margins included, in px at scale 1
export const pictureSize = (name: ThingName) => ({
  width: Math.round((SIZES[name][0] + 2 * MARGIN) * CM),
  height: Math.round((SIZES[name][1] + 2 * MARGIN) * CM),
});
