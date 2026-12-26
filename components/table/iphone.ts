import { Grip, farEnough, type Way } from '@/components/pull';
import { FLING, Spring, clamp } from '@/components/spring';
import type { Pose } from './laptop';
import { CM } from './things';

// The iPhone or the iPad, picked up off the desk until it is the window, and put back down.
// Its picture and the real home screen move as one: the home screen sits in the
// picture's screen, and its wallpaper goes on above and below it.

// The screens in their pictures, whose pixels are 84 to the cm: in px at scale 1
const screenOf = (width: number, height: number, radius: number) => ({ width: width / 84 * CM, height: height / 84 * CM, radius: radius / 84 * CM });
const SCREENS = { iphone: screenOf(571, 1234, 74), ipad: screenOf(892, 1216, 46) };
const TOP = 66 / 393;   // of its width: from the top of the picture's screen to the home screen

export class IPhone {
  // Its center, how wide its screen is, and how it is turned
  private x = new Spring(); private y = new Spring(); private w = new Spring(); private turn = new Spring();
  private springs = [this.x, this.y, this.w, this.turn];
  private desk!: number[];
  private above = 0; private below = 0;
  private screen!: HTMLElement;   // Stage's, with the real home screen on it
  private lifted = false;   // between the desk and the window: it goes on from there
  private grip: Grip | null = null;
  private frame = 0;
  private queued = 0;
  private interrupted: (() => void) | null = null;

  private size;
  constructor(private root: HTMLElement, private kind: keyof typeof SCREENS) { this.size = SCREENS[kind]; }

  // Where the iPhone lies, and how much wallpaper fills its screen above and
  // below the window: as on a real one, or as much on both sides for a tablet and
  // a phone on its side
  aim({ x, y, scale, turn }: Pose) {
    this.desk = [x, y, scale * this.size.width, turn];
    const more = innerWidth * this.size.height / this.size.width - innerHeight;
    this.above = this.kind === 'ipad' || more > innerWidth * 0.5 ? more / 2 : Math.min(more, innerWidth * TOP);
    this.below = more - this.above;
  }
  // Of its screen, measured on the window
  private get middle() { return (innerHeight + this.below - this.above) / 2; }
  private get window() { return [innerWidth / 2, this.middle, innerWidth, 0]; }

  private place(at: number[]) {
    if (this.lifted) return;
    this.lifted = true;
    this.springs.forEach((s, i) => { s.at = at[i]; s.v = 0; });
  }

  // Resolves false when another call takes over
  play(open: boolean, screen = this.screen): Promise<boolean> {
    this.pause();
    this.screen = screen;
    this.place(open ? this.desk : this.window);
    this.springs.forEach((s, i) => {
      s.to = (open ? this.window : this.desk)[i];
      // All alike as it opens, so that going past the window still covers it
      if (open) s.tune(0.46, 0.84); else s.tune(i < 2 ? 0.5 : 0.46, i < 2 ? 0.84 : 0.88);
    });
    this.root.style.visibility = 'visible';
    this.draw();
    return new Promise(resolve => {
      this.interrupted = () => resolve(false);
      let last = 0;
      const tick = (now: number) => {
        const dt = last ? Math.min(0.034, (now - last) / 1000) : 1 / 60;
        last = now;
        this.springs.forEach(s => s.step(dt));
        const there = this.springs.every(s => (open ? Math.abs(s.to - s.at) < 0.7 && Math.abs(s.v) < 24 : s.resting));
        if (there) this.springs.forEach(s => { s.at = s.to; s.v = 0; });
        this.draw();
        if (!there) { this.frame = requestAnimationFrame(tick); return; }
        this.frame = 0;
        this.interrupted = null;
        resolve(true);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  private draw() {
    const { screen } = this, W = innerWidth, w = Math.max(1, this.w.at), wide = this.desk[2];
    const p = clamp((w - wide) / (W - wide));   // 0 on the desk, 1 the window
    const spot = `translate3d(${this.x.at}px, ${this.y.at}px, 0) rotate(${this.turn.at}deg)`;
    this.root.style.transform = `${spot} scale(${w / this.size.width})`;
    this.root.style.setProperty('--up', String(clamp(p * 4)));
    screen.style.transform = `${spot} scale(${w / W}) translate(${-W / 2}px, ${-this.middle}px)`;
    // A window taller than its screen is cut to fit, and a corner that ends inside the window straightens
    const { above, below } = this, corner = W * this.size.radius / this.size.width, out = (n: number) => (n > 0 ? -n : -n * (1 - p));
    screen.style.clipPath = `inset(${out(above)}px 0px ${out(below)}px round ${Math.min(above, below) > corner ? corner : corner * clamp((1 - p) * 3)}px)`;
    screen.style.opacity = String(clamp(p * 8));
  }

  // ---- The finger, on the home screen ----

  take(x: number, y: number, way: Way, screen: HTMLElement) {
    this.pause();
    this.screen = screen;
    this.place(this.window);
    this.grip = new Grip(x, y, way, this.w.at / innerWidth, this.x.at - this.w.at / 2, this.y.at - this.middle * this.w.at / innerWidth);
    this.root.style.visibility = 'visible';
    this.draw();
  }
  drag(x: number, y: number, dt: number) {
    if (!this.grip) return;
    const { left, top, s } = this.grip.move(x, y, innerHeight);
    [left + innerWidth * s / 2, top + this.middle * s, innerWidth * s, 0].forEach((at, i) => this.springs[i].carry(at, dt));
    this.queued ||= requestAnimationFrame(() => { this.queued = 0; this.draw(); });
  }
  // Whether it was swiped far enough to go back to the desk
  letGo(speed: number) {
    const far = !!this.grip && farEnough(this.grip.far, speed, innerHeight);
    this.grip = null;
    this.springs.forEach(s => { s.v = speed && clamp(s.v, -FLING, FLING); });
    return far;
  }

  private pause() {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.queued);
    this.frame = this.queued = 0;
    this.interrupted?.();
    this.interrupted = null;
  }
  // It is on the desk or it is the window, and its picture is put away
  stop() {
    this.pause();
    this.lifted = false;
    this.grip = null;
    this.root.style.visibility = '';
  }
}
