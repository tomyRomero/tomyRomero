import { CM } from './things';

// The laptop, opened by hand: its lid turns, it tips up to face you, and its
// screen grows until it is the window. On a phone, the phone does it.

type Pose = { x: number; y: number; scale: number; turn: number };
type Box = { x: number; y: number; w: number; h: number };

const ease = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * c * (c * (c * 6 - 15) + 10); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const PAUSE = 140, GROW = 720;

export const RIG = {
  laptop: { width: 31.2 * CM, height: 22 * CM },
  phone:  { width: 7.4 * CM, height: 15.2 * CM },
};

export class Laptop {
  private from!: Pose;
  private to!: Pose;
  private at!: Box & { scale: number; cutX: number; cutY: number; radius: number };
  private frame = 0;
  private part = (name: string) => this.root.querySelector<HTMLElement>(`[data-part="${name}"]`);

  constructor(private root: HTMLElement, private phone: boolean) {}

  // The lid turns until `lift` ms, then the screen grows
  private get lift() { return this.phone ? 620 : 1050; }

  private pose(t: number) {
    const e = ease(t), lid = ease(t * 1.12), slide = ease(t * 1.45), { from, to, phone } = this;
    const k = mix(from.scale, to.scale, e);
    this.part('rig')!.style.transform =
      `translate3d(${mix(from.x, to.x, slide)}px, ${mix(from.y, to.y, e)}px, ${phone ? 0 : Math.sin(e * Math.PI) * 90}px)`
      + ` rotateZ(${mix(from.turn, 0, e)}deg) rotateX(${phone ? 0 : 70 * e}deg) scale3d(${k}, ${k}, ${k})`;
    if (phone) return;
    this.part('lid')!.style.transform = `translateZ(2px) rotateX(${110 * lid}deg)`;
    this.part('hinge')!.style.opacity = String(Math.max(0, Math.min(1, (lid - 0.5) * 8)));
  }
  private screen(): Box {
    const r = this.part('screen')!.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  // Works out the open pose: its screen centered, as large as the window allows
  aim(from: Pose) {
    const height = (this.phone ? RIG.phone : RIG.laptop).height;
    this.from = from;
    this.to = { x: innerWidth / 2, y: innerHeight / 2, scale: 0.65 * innerHeight / height, turn: 0 };
    this.root.style.transform = 'none';
    const tall = this.phone ? 0.74 * innerHeight : Math.min(0.66 * innerHeight, 0.7 * innerWidth / 1.6);
    for (let i = 0; i < 3; i++) {
      this.pose(1);
      this.to.scale *= tall / this.screen().h;
      this.pose(1);
      const now = this.screen();
      this.to.x += innerWidth / 2 - (now.x + now.w / 2);
      this.to.y += innerHeight * (this.phone ? 0.5 : 0.42) - (now.y + now.h / 2);
    }
    this.pose(1);
    const box = this.screen(), scale = Math.max(box.w / innerWidth, box.h / innerHeight);
    this.at = {
      ...box, scale, cutX: (innerWidth - box.w / scale) / 2, cutY: (innerHeight - box.h / scale) / 2,
      radius: (this.phone ? 34 : 7) / scale,
    };
  }

  // 0: the Mac sits in the laptop's screen. 1: it is the window, and the laptop has grown out of view.
  private grow(t: number, mac: HTMLElement) {
    const { at } = this, scale = at.scale * (1 / at.scale) ** ease(t);
    const k = at.scale === 1 ? 1 : (scale - at.scale) / (1 - at.scale), rest = 1 - k;
    const left = at.x - at.cutX * at.scale, top = at.y - at.cutY * at.scale, f = scale / at.scale;
    mac.style.transform = `translate(${left * rest}px, ${top * rest}px) scale(${scale})`;
    mac.style.clipPath = `inset(${at.cutY * rest}px ${at.cutX * rest}px round ${at.radius * rest}px)`;
    this.root.style.transform = `translate(${left * rest - left * f}px, ${top * rest - top * f}px) scale(${f})`;
  }

  private show(ms: number, mac: HTMLElement) {
    this.pose(Math.min(1, ms / this.lift));
    const lit = Math.max(0, Math.min(1, (ms - this.lift + 190) / 260));
    mac.style.visibility = lit > 0 ? 'visible' : 'hidden';
    mac.style.opacity = String(lit);
    this.grow((ms - this.lift - PAUSE) / GROW, mac);
  }

  // Resolves false when another call takes over
  play(open: boolean, mac: HTMLElement): Promise<boolean> {
    this.stop();
    const all = this.lift + PAUSE + GROW;
    this.root.style.visibility = 'visible';
    this.show(open ? 0 : all, mac);
    return new Promise(resolve => {
      this.interrupted = () => resolve(false);
      const start = performance.now();
      const tick = (now: number) => {
        const ms = open ? Math.min(all, now - start) : Math.max(0, all - (now - start) * 1.25);
        this.show(ms, mac);
        if (open ? ms < all : ms > 0) { this.frame = requestAnimationFrame(tick); return; }
        this.interrupted = null;
        this.root.style.visibility = '';
        resolve(true);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }
  private interrupted: (() => void) | null = null;
  stop() {
    cancelAnimationFrame(this.frame);
    this.root.style.visibility = '';
    this.interrupted?.();
    this.interrupted = null;
  }
}
