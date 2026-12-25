import { still } from './effects';

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const FLING = 2600;   // px/s, the fastest throw
export const SMOOTH = 'cubic-bezier(.3, .8, .3, 1)';

// Pulled to where it should be, so it can be caught, thrown or turned around at
// any moment without a jump
export class Spring {
  at = 0; v = 0; to = 0;
  private stiff = 0; private damp = 0;
  // response: seconds for one swing. damping: 1 stops dead, less overshoots
  tune(response: number, damping: number) {
    const w = 2 * Math.PI / response;
    this.stiff = w * w;
    this.damp = 2 * damping * w;
  }
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((this.to - this.at) * this.stiff - this.v * this.damp) * h;
      this.at += this.v * h;
    }
  }
  // Moved by a finger, it keeps the finger's speed for when it is let go
  carry(at: number, dt: number) {
    if (dt > 0.001) this.v = mix(this.v, (at - this.at) / dt, 0.55);
    this.at = at;
  }
  get resting() { return Math.abs(this.to - this.at) < 0.25 && Math.abs(this.v) < 6; }
}

// One spring that keeps drawing what it moves until it rests
export class Glide {
  private spring = new Spring();
  private frame = 0;
  constructor(private draw: (at: number) => void, response: number, damping: number) { this.spring.tune(response, damping); }
  get at() { return this.spring.at; }
  get to() { return this.spring.to; }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }
  put(at: number) {
    this.stop();
    Object.assign(this.spring, { at, to: at, v: 0 });
    this.draw(at);
  }
  redraw() { this.draw(this.spring.at); }
  carry(at: number, dt: number) {
    this.stop();
    this.spring.carry(at, dt);
    this.draw(at);
  }
  go(to: number, speed?: number) {
    if (still()) { this.put(to); return; }
    const { spring } = this;
    spring.to = to;
    if (speed !== undefined) spring.v = speed;
    if (this.frame) return;
    let last = 0;
    const tick = (now: number) => {
      spring.step(last ? Math.min(0.034, (now - last) / 1000) : 1 / 60);
      last = now;
      if (spring.resting) { this.put(spring.to); return; }
      this.draw(spring.at);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
}
