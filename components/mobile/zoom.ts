import { still } from '@/components/effects';
import { Grip, atTop, farEnough, onEdge, watchPull, type Way } from '@/components/pull';
import { FLING, Spring, clamp, mix } from '@/components/spring';

// An app that grows out of its icon, follows the finger when it is swiped up by
// the bar or dragged down, and flies back into the icon.

const ease = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c); };

const TABLET = 600;      // px, the shorter side

type Icon = { x: number; y: number; w: number; h: number; fullW: number; fullH: number; r: number };
type Parts = { root: HTMLElement; home: HTMLElement; wall: HTMLElement; dim: HTMLElement; app: HTMLElement; skin: HTMLElement };
type Told = {
  onOpened: () => void;   // full size: nothing under it shows
  onHome: () => void;     // let go on its way home
  onStay: () => void;     // caught on its way home, and let go to stay open
  onLanded: () => void;
};

export class Zoom {
  open = false;
  leaving = false;

  private x = new Spring(); private y = new Spring(); private w = new Spring(); private h = new Spring();
  private springs = [this.x, this.y, this.w, this.h];
  private from: HTMLElement | null = null;
  private art: HTMLElement | null = null;
  private icon!: Icon;
  private frame = 0;
  private queued = 0;
  private finger: Grip | null = null;
  private unwatch: () => void;

  constructor(private parts: Parts, private told: Told) {
    this.unwatch = watchPull(parts.root, '[data-bar]', {
      ready: (x, y, on) => {
        if (!this.open) return false;
        // While an app flies home, the rest of the screen is the home screen's to tap
        if (this.leaving && !this.parts.app.contains(on)) return false;
        // Caught while it flies: it stays under the finger from here on
        if (this.frame && this.w.at < this.W * 0.96) return 'now';
        if (onEdge(y, this.H)) return 'up';
        // The desk has pulls of its own
        return !on.closest('[data-own-pull]') && atTop(on, y, parts.app) && 'down';
      },
      take: (x, y, way) => this.take(x, y, way),
      drag: (x, y, dt) => this.drag(x, y, dt),
      letGo: speed => this.release(speed),
    });
  }

  private get W() { return this.parts.root.clientWidth; }
  private get H() { return this.parts.root.clientHeight; }

  // Out of an icon, or already open when it came by its address
  launch(from: HTMLElement | null, animate: boolean) {
    this.rest();
    this.open = this.parts.home.inert = true;
    this.from = from;
    if (!animate || !from || still()) { this.opened(); return; }
    this.dress();
    const { x, y, w, h } = this.icon;
    [x, y, w, h].forEach((at, i) => { this.springs[i].at = at; this.springs[i].v = 0; });
    this.full(0.44, 0.9, 0.42, 0.92);
    this.wake();
  }

  // The app now showing belongs to another icon
  retarget(from: HTMLElement | null) {
    if (from === this.from) return;
    if (this.art) this.rest();
    this.from = from;
  }

  goHome() {
    if (!this.open || this.leaving) return;
    this.leaving = true;
    this.finger = null;
    this.parts.home.inert = false;   // the next app can be tapped before this one lands
    if (still() || !this.from) { this.land(); return; }
    if (this.art) this.icon = this.measure(this.art);
    else {
      // From rest: it starts at full size
      this.full(1, 1, 1, 1);
      this.springs.forEach(s => { s.at = s.to; s.v = 0; });
      this.dress();
    }
    const { x, y, w, h } = this.icon;
    [x, y, w, h].forEach((to, i) => { this.springs[i].to = to; });
    // Position swings a little more than size, so a throw bends into the icon
    this.x.tune(0.46, 0.8); this.y.tune(0.46, 0.82); this.w.tune(0.4, 0.84); this.h.tune(0.4, 0.84);
    this.wake();
  }

  // What moves on the home screen rests meanwhile (wallpapers/gl.ts)
  private opened() {
    this.parts.root.dataset.rest = '';
    this.told.onOpened();
  }

  land() {
    this.close();
    this.told.onLanded();
  }

  close() {
    this.rest();
    this.open = this.leaving = this.parts.home.inert = false;
    delete this.parts.root.dataset.rest;
  }

  dispose() { this.rest(); this.unwatch(); }

  // Nothing moving, and nothing left on the elements
  private rest() {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.queued);
    this.frame = this.queued = 0;
    this.finger = null;
    if (this.art) this.art.style.visibility = '';
    this.art = null;
    const { home, wall, dim, app, skin } = this.parts;
    skin.replaceChildren();
    for (const el of [home, wall, dim, app, skin]) {
      for (const p of ['transform', 'transform-origin', 'opacity', 'clip-path', 'will-change']) el.style.removeProperty(p);
    }
  }

  // Where the icon's artwork is, with the home screen at rest
  private measure(art: HTMLElement): Icon {
    const { home, root } = this.parts, keep = home.style.transform;
    home.style.transform = 'none';
    const a = art.getBoundingClientRect(), p = root.getBoundingClientRect();
    home.style.transform = keep;
    // Drawn icons keep a margin inside their file
    const inset = Number(art.dataset.inset ?? 0) * a.width;
    const r = art.dataset.round ? Number(art.dataset.round) * a.width : Math.min(parseFloat(getComputedStyle(art).borderRadius) || 0, a.height / 2);
    return { x: a.left - p.left + a.width / 2, y: a.top - p.top + a.height / 2, w: a.width - inset * 2, h: a.height - inset * 2, fullW: a.width, fullH: a.height, r };
  }

  // A copy of the icon rides on the app and fades in as it gets small
  private dress() {
    const from = this.from!;
    this.art = from.matches('[data-art]') ? from : from.querySelector<HTMLElement>('[data-art]') ?? from;
    this.icon = this.measure(this.art);
    const copy = this.art.cloneNode(true) as HTMLElement;
    Object.assign(copy.style, { width: `${this.icon.fullW}px`, height: `${this.icon.fullH}px`, margin: '0', position: 'absolute', inset: 'auto', left: '0', top: '0', visibility: 'visible' });
    this.parts.skin.replaceChildren(copy);
    this.art.style.visibility = 'hidden';
    delete this.parts.root.dataset.rest;
    this.parts.app.style.willChange = 'transform, clip-path';
  }

  private full(place: number, placeDamp: number, size: number, sizeDamp: number) {
    const { W, H } = this;
    [W / 2, H / 2, W, H].forEach((to, i) => {
      this.springs[i].to = to;
      this.springs[i].tune(i < 2 ? place : size, i < 2 ? placeDamp : sizeDamp);
    });
  }

  private wake() {
    if (this.frame) return;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.034, (now - last) / 1000) : 1 / 60;
      last = now;
      this.springs.forEach(s => s.step(dt));
      if (!this.springs.every(s => s.resting)) {
        this.draw();
        this.frame = requestAnimationFrame(tick);
      } else if (this.leaving) this.land();
      else { this.rest(); this.opened(); }
    };
    this.frame = requestAnimationFrame(tick);
  }

  private draw() {
    const { W, H, icon, parts } = this, w = Math.max(1, this.w.at), h = Math.max(1, this.h.at), s = w / W;
    const p = (w - icon.w) / (W - icon.w);   // 0 on the icon, 1 full screen
    const round = (Math.min(W, H) >= TABLET ? Math.min(W, H) * 0.045 : 44) * s;
    const r = p > 0.94 ? mix(round, 0, clamp((p - 0.94) / 0.06)) : mix(icon.r, round, ease(p / 0.6));
    parts.app.style.transform = `translate3d(${this.x.at - w / 2}px, ${this.y.at - h / 2}px, 0) scale(${s})`;
    parts.app.style.clipPath = `inset(0 0 ${Math.max(0, H - h / s)}px 0 round ${r / s}px)`;
    parts.app.style.opacity = String(ease((p - 0.02) / 0.16));
    const k = w / icon.w;
    parts.skin.style.transform = `translate3d(${this.x.at - icon.fullW * k / 2}px, ${this.y.at - icon.fullH * k / 2}px, 0) scale(${k})`;
    parts.skin.style.opacity = String(1 - ease((p - 0.1) / 0.3));
    const q = clamp(p);
    parts.home.style.transformOrigin = `${icon.x}px ${icon.y}px`;
    parts.home.style.transform = `scale(${1 + 0.14 * q})`;
    parts.home.style.opacity = String(1 - 0.55 * q);
    parts.wall.style.transform = `scale(${1 + 0.05 * q})`;
    parts.dim.style.opacity = String(0.34 * q);
  }

  // ---- The finger ----

  private take(x: number, y: number, way: Way) {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.art) {
      this.full(1, 1, 1, 1);
      this.springs.forEach(q => { q.at = q.to; });
      this.dress();
    }
    this.springs.forEach(q => { q.v = 0; });
    this.parts.home.inert = true;
    this.finger = new Grip(x, y, way, this.w.at / this.W, this.x.at - this.w.at / 2, this.y.at - this.h.at / 2);
  }

  private drag(x: number, y: number, dt: number) {
    if (!this.finger) return;
    const { W, H } = this, { left, top, s } = this.finger.move(x, y, H);
    [left + W * s / 2, top + H * s / 2, W * s, H * s].forEach((at, i) => this.springs[i].carry(at, dt));
    this.queued ||= requestAnimationFrame(() => { this.queued = 0; if (this.finger) this.draw(); });
  }

  private release(speed: number) {
    const f = this.finger;
    if (!f) return;
    this.finger = null;
    this.springs.forEach(q => { q.v = speed && clamp(q.v, -FLING, FLING); });
    const away = this.leaving;
    this.leaving = false;
    if (farEnough(f.far, speed, this.H) || (away && f.s < 0.9 && speed > -200)) {
      if (!still()) this.goHome();   // or it goes with the address, at once
      if (!away) this.told.onHome();
      return;
    }
    if (still()) { this.rest(); this.opened(); return; }
    this.full(0.38, 0.86, 0.36, 0.9);
    this.wake();
    if (away) this.told.onStay();
  }
}
