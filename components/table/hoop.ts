import { still } from '@/components/effects';
import { isDark, watchTheme } from '@/components/theme';
import { keepStreak } from '@/components/visit';
import { clamp } from '@/components/spring';
import { CM } from './things';

// The hoop on the wall behind the desk. The middle of its ring is 0, 0, 0: x is
// right, y is away from you, z is up, all in cm. You sit EYE cm in front of it
// and LOOK cm above it.
type Vec = [x: number, y: number, z: number];

const BALL = 4.6, RING = 8.6, WIRE = 0.44, GRAVITY = 620;
const BOARD = { wide: 36, low: -3.2, high: 20.8, y: 11.2 }, WALL = 14.1;
const EYE = 92, LOOK = 30, START = -30, ARC = 13;       // ARC: how far above the ring a shot goes
const LIGHT: Vec = [0.407, 0.587, -0.7];
const AT_REST: Vec = [0.52, -0.2, -0.83];               // and on the desk's own ball, to its right and towards you
const ART = { x: 4, y: -26, size: 52 };                 // what the pictures cover, at the ring's distance
const FRAMES = 24, ACROSS = 6, FRAME = 256;             // the ball's pictures, a full turn
const NUMBER = { z: 7.5, wide: 7.2, tall: 5.4 };        // the square it is in, from its middle
const FULL = 0.9;                                       // seconds the space bar takes to full strength

// The wall and the desk under it, by day and in the evening, when --desk-dim
// darkens all of the canvas a little more
const DAY = { wall: '#22c1c6', glow: 'rgba(255, 255, 255, .2)', desk: '#57d1d4', seam: 'rgba(0, 128, 136, .42)' };
const EVENING = { wall: '#0f5b65', glow: 'rgba(62, 196, 200, .3)', desk: '#1a7480', seam: 'rgba(0, 28, 34, .5)' };

const plus = (a: Vec, b: Vec, times = 1) => a.map((n, i) => n + b[i] * times) as Vec;
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: Vec) => Math.hypot(...a);

// Where it all goes in a window: px per cm at the ring, the middle of what you
// see, and how far below the ring the desk is
function court(width: number, height: number) {
  const k = Math.min(width / 47, height / 86), x = width / 2, y = height * 0.36 - LOOK * k;
  return { k, x, y, desk: LOOK - BALL - (height * 0.8 - y) / (k * EYE / (EYE + START)) };
}

/* The net: knots on springs, and the cords between them */
const ROWS = 6, AROUND = 12;
type Knot = { home: Vec; p: Vec; v: Vec };
const weave = () => {
  const knots: Knot[] = [], cords: { a: number; b: number; long: number }[] = [];
  [8.6, 8, 7, 6.1, 5.5, 5.3].forEach((wide, row) => {
    for (let i = 0; i < AROUND; i++) {
      const turn = (i * 30 + 15 + (row % 2) * 15) * Math.PI / 180;
      const home: Vec = [wide * Math.cos(turn), wide * Math.sin(turn), -1 - 12 * row / (ROWS - 1)];
      knots.push({ home, p: [...home], v: [0, 0, 0] });
    }
  });
  for (let a = 0; a < (ROWS - 1) * AROUND; a++) {
    const row = Math.floor(a / AROUND);
    for (const next of [a % AROUND, a % AROUND + (row % 2 ? 1 : AROUND - 1)]) {
      const b = (row + 1) * AROUND + next % AROUND;
      cords.push({ a, b, long: length(plus(knots[a].home, knots[b].home, -1)) });
    }
  }
  return { knots, cords };
};

const pictures: Partial<Record<'ball' | 'back' | 'front' | 'shadow', HTMLImageElement>> = {};
let loading: Promise<unknown> | undefined;
export const loadHoop = () => loading ??= Promise.all((['ball', 'back', 'front', 'shadow'] as const).map(name => {
  const img = pictures[name] = new Image();
  img.src = `/desk/hoop-${name}.webp`;
  return img.decode();
})).catch(error => { loading = undefined; throw error; });

type Told = {
  show: (whose: '' | 'desk' | 'court') => void;         // whose ball is seen, or nothing of the game
  hint: (on: boolean) => void;
  say: (text: string) => void;
  failed: () => void;
  desk: () => { x: number; y: number; scale: number };  // where the desk's ball is
  gone: () => number;                                   // how far it is pulled back to the desk, 0 to 1
};

export class Hoop {
  private c: CanvasRenderingContext2D;
  private light = DAY;
  private scene = document.createElement('canvas');     // everything that never moves
  private width = 0;
  private height = 0;
  private ratio = 1;
  private at = court(1, 1);
  private font = '';

  private p: Vec = [0, START, 0];
  private v: Vec = [0, 0, 0];
  private start: Vec = [0, START, 0];
  private angle = 0;                                    // at 0 it looks as the desk's ball does
  private spin = 0;
  private state: 'ready' | 'held' | 'flying' | 'back' = 'ready';
  private flown = 0;                                    // seconds since it was thrown
  private landed = 0;
  private scored = false;
  private row = 0;
  private record = false;
  private bump = 0;
  private net = weave();

  private pull: [dx: number, dy: number] | null = null;
  private keys: { turn: number; way: number; held: number } | null = null;
  private grip: { x: number; y: number; p: Vec } | null = null;
  private up = 1;                                       // how far up out of sight the wall is, 1 to 0
  private seen = 0;                                     // how much of it shows, 0 to 1
  // Whose ball is seen. The desk's comes and goes on its own springs. The game has
  // its own once that one is in place, until it is lent back to be pulled down.
  private ball: 'away' | 'coming' | 'lent' | 'mine' = 'away';
  private hinted = false;
  private learned = false;                              // after a basket nobody needs the hint
  private frame = 0;
  private last = 0;
  private visit = 0;
  private events = new AbortController();
  private unwatch = watchTheme(() => { if (this.ball !== 'away') { this.drawScene(); this.wake(); } });

  constructor(private canvas: HTMLCanvasElement, private told: Told) {
    this.c = canvas.getContext('2d')!;
    this.listen();
  }

  // Where the desk holds its ball: where the next shot is from
  spot(width: number, height: number) {
    [this.width, this.height, this.at] = [width, height, court(width, height)];
    this.place();
    const [x, y, s] = this.see(this.start);
    return { x, y, scale: s / CM, turn: 0 };
  }
  // The wall comes down behind the desk once its pictures are here. `quick` is for
  // a desk that was only measured again: it goes on as it was.
  async enter(quick: boolean) {
    const visit = ++this.visit;
    if (!quick) { this.row = 0; this.record = this.learned = false; }
    this.told.say('');
    try { await loadHoop(); } catch {
      if (visit === this.visit) this.told.failed();
      return;
    }
    if (visit !== this.visit) return;
    this.measure();
    this.reset();
    this.ball = 'coming';
    if (quick || still()) { this.up = 0; this.seen = 1; this.ball = 'mine'; }
    this.told.show(this.ball === 'mine' ? 'court' : 'desk');
    this.wake();
  }
  // Gives the ball back to the desk, from where it is now
  lend() {
    if (this.ball !== 'mine') return;
    const [x, y, s] = this.see(this.p);
    this.reset();
    this.ball = 'lent';
    this.told.show('desk');
    this.wake();
    return { x, y, scale: s / CM };
  }
  // It was not pulled far enough
  keep() { if (this.ball === 'lent') this.ball = 'coming'; }
  leave() {
    this.visit++;
    if (this.ball === 'away') return;      // it never came: its pictures are not here
    const from = this.lend();
    this.ball = 'away';
    if (still()) this.seen = 0;
    this.wake();
    return from;
  }
  dispose() { this.visit++; cancelAnimationFrame(this.frame); this.events.abort(); this.unwatch(); }

  private reset() {
    this.keys = this.pull = this.grip = null;
    this.state = 'ready';
    this.v = [0, 0, 0];
    this.p = [...this.start];
  }
  // The game's own ball, once the desk's has come to rest or is played with
  private takeOver(now = false) {
    if (this.ball !== 'coming') return;
    const d = this.told.desk(), [x, y, s] = this.see(this.start);
    if (!now && (Math.hypot(d.x - x, d.y - y) > 2 || Math.abs(d.scale * CM / s - 1) > 0.02)) return;
    this.p = [(d.x - this.at.x) / s, START, LOOK - (d.y - this.at.y) / s];
    this.state = 'back';
    this.ball = 'mine';
    this.told.show('court');
  }

  private measure() {
    const { canvas, scene } = this;
    this.spot(canvas.clientWidth, canvas.clientHeight);
    this.ratio = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(9e6 / Math.max(1, this.width * this.height)));
    for (const el of [canvas, scene]) { el.width = Math.round(this.width * this.ratio); el.height = Math.round(this.height * this.ratio); }
    this.font = getComputedStyle(canvas).fontFamily;
    this.drawScene();
  }

  // After every three in a row, the next shot is from somewhere else
  private place() {
    const s = this.at.k * EYE / (EYE + START), reach = clamp(this.width / 2 / s - 1.5 * BALL, 0, 15);
    this.start = [reach * [0, -1, 1, -0.5, 0.6][Math.floor(this.row / 3) % 5], START, this.at.desk + BALL];
    if (this.keys) this.keys.turn = 0;
  }

  // From cm to px, and how many px a cm is there
  private see([x, y, z]: Vec): Vec {
    const s = this.at.k * EYE / (EYE + y);
    return [this.at.x + x * s, this.at.y + (LOOK - z) * s, s];
  }

  /* How it moves */
  private bounce(n: Vec, give: number, rub = 0.02) {
    const into = dot(this.v, n);
    if (into >= 0) return;
    this.v = plus(this.v, n, -(1 + give) * into);
    this.v = plus(this.v, plus(this.v, n, -dot(this.v, n)), -rub);
  }
  private push(from: Vec, room: number, give: number) {
    const d = plus(this.p, from, -1), far = length(d);
    if (far >= room || !far) return;
    const n = d.map(q => q / far) as Vec;
    this.p = plus(from, n, room);
    this.bounce(n, give);
  }
  private fly(dt: number) {
    const { desk } = this.at, was = this.p[2];
    this.v[2] -= GRAVITY * dt;
    this.p = plus(this.p, this.v, dt);
    const [x, y] = this.p, out = Math.hypot(x, y) || 0.001;
    this.push([x / out * RING, y / out * RING, 0], BALL + WIRE, 0.5);
    this.push([clamp(x, -BOARD.wide / 2, BOARD.wide / 2), clamp(y, BOARD.y, BOARD.y + 1.3), clamp(this.p[2], BOARD.low, BOARD.high)], BALL, 0.62);
    const { p } = this;
    if (p[1] > WALL - BALL) { p[1] = WALL - BALL; this.bounce([0, -1, 0], 0.55); }
    if (p[2] < desk + BALL) {
      p[2] = desk + BALL;
      this.bounce([0, 0, 1], 0.66, 0.12);
      this.spin += (-this.v[1] / BALL - this.spin) * 0.5;
      this.landed ||= this.flown;
    }
    const flat = Math.hypot(p[0], p[1]);
    if (p[2] < 0 && p[2] > -14 && flat < RING - 0.5) this.catch(flat, dt);
    if (was > 0 && p[2] <= 0 && flat < RING - 1 && !this.scored) {
      this.scored = true;
      this.row++;
      this.record = keepStreak(this.row);
      this.bump = 1;
      this.learned = true;
      this.told.say(`In. ${this.row} in a row`);
    }
  }
  // The net slows it and keeps it to the middle
  private catch(flat: number, dt: number) {
    const { p, v } = this, slow = Math.exp(-7 * dt), room = 3.7 + p[2] * 0.17;
    v[0] *= slow; v[1] *= slow;
    if (v[2] < -150) v[2] *= Math.exp(-5 * dt);
    if (flat <= room) return;
    const n: Vec = [p[0] / flat, p[1] / flat, 0];
    this.p = plus(p, n, (room - flat) * Math.min(1, dt * 60));
    this.v = plus(v, n, -Math.max(0, dot(v, n)));
  }
  private sway(dt: number) {
    const { knots, cords } = this.net;
    let most = 0;
    for (let i = AROUND; i < knots.length; i++) {
      const n = knots[i];
      for (let q = 0; q < 3; q++) {
        n.v[q] += ((n.home[q] - n.p[q]) * 190 - n.v[q] * 6.5) * dt;
        n.p[q] += n.v[q] * dt;
      }
      most = Math.max(most, Math.abs(n.v[0]) + Math.abs(n.v[2]));
      if (this.state !== 'flying') continue;
      const d = plus(n.p, this.p, -1), far = length(d), room = BALL + 0.25;
      if (far >= room || !far) continue;
      n.p = plus(n.p, d, (room - far) / far);
      n.v = plus(n.v, plus(this.v.map(q => q / 2) as Vec, n.v, -1), 0.3);
    }
    for (const { a, b, long } of cords) {
      const d = plus(knots[b].p, knots[a].p, -1), far = length(d) || 1, by = clamp((far - long) / far, -0.3, 0.3) * 0.2;
      if (a >= AROUND) knots[a].p = plus(knots[a].p, d, by);
      knots[b].p = plus(knots[b].p, d, -by);
    }
    return most;
  }

  private step(dt: number) {
    const { start, at: { desk } } = this;
    this.flown += dt;
    if (this.state === 'flying') {
      this.fly(dt);
      this.angle += this.spin * dt * 57.3;
      if ((this.landed && this.flown - this.landed > 0.5) || this.flown > 2.6) this.over();
    } else if (this.state !== 'held') {
      const was = this.p[1];
      for (let i = 0; i < 3; i++) this.v[i] += ((start[i] - this.p[i]) * 90 - this.v[i] * 17) * dt;
      this.p = plus(this.p, this.v, dt);
      if (this.p[2] < desk + BALL) { this.p[2] = desk + BALL; this.v[2] = Math.abs(this.v[2]) * 0.3; }
      const rest = Math.round(this.angle / 360) * 360;
      this.angle += (rest - this.angle) * Math.min(1, 8 * dt) - (this.p[1] - was) / BALL * 57.3;
      if (length(plus(start, this.p, -1)) < 0.05 && length(this.v) < 0.5 && Math.abs(rest - this.angle) < 4) this.state = 'ready';
    }
    if (this.keys) {
      this.keys.turn = clamp(this.keys.turn + this.keys.way * 34 * dt, -60, 60);
      if (this.keys.held) this.keys.held += dt;
    }
    const away = this.ball === 'away';
    this.up += (Number(away) - this.up) * Math.min(1, 9 * dt);
    this.seen = this.ball === 'lent' ? Math.max(0, 1 - this.told.gone() * 2.4) : clamp(this.seen + (away ? -dt / 0.16 : dt / 0.28), 0, 1);
    this.bump *= Math.exp(-6 * dt);
    return this.sway(dt);
  }
  private over() {
    if (!this.scored) {
      this.told.say(this.record && this.row > 2 ? `Missed. ${this.row} in a row is your best yet` : 'Missed');
      this.row = 0;
    }
    this.state = 'back';
    this.place();
  }

  /* Taking a shot */
  // turn: degrees from straight ahead. power: 1 goes in, and what is nearly right is helped.
  private aim(turn: number, power: number, help: number): Vec {
    const [x, y, z] = this.p, far = Math.hypot(x, y), [bx, by] = this.see(this.p), [rx, ry] = this.see([0, 0, 0]);
    const off = clamp(turn * Math.PI / 180 - Math.atan2(rx - bx, by - ry), -1, 1), aside = Math.tan(off) * far * help;
    const up = Math.sqrt(2 * GRAVITY * Math.max(0, ARC - z)), time = up / GRAVITY + Math.sqrt(2 * ARC / GRAVITY);
    const strong = Math.abs(power - 1) < 0.16 ? 1 + (power - 1) * 0.45 : power;
    return [(-x - y / far * aside) * strong / time, (-y + x / far * aside) * strong / time, up * strong];
  }
  private throwBall(v: Vec) {
    this.v = v;
    this.spin = 11;
    this.state = 'flying';
    this.flown = this.landed = 0;
    this.scored = false;
    this.told.say('');     // or a second miss would not be read out
    this.wake();
  }
  // Nobody can measure out a flick, so mostly its direction counts
  private flick(vx: number, vy: number) {
    const speed = Math.hypot(vx, vy), hard = Math.log(speed / 1700), over = Math.sign(hard) * Math.max(0, Math.abs(hard) - 0.5);
    if (vy > -220 || speed < 320) { this.state = 'back'; return; }
    this.throwBall(this.aim(Math.atan2(vx, -vy) * 57.3, clamp(1 + over * 0.25, 0.75, 1.25), 0.64));
  }
  // Half of the longest pull is the right strength
  private pulled(): Vec | null {
    if (!this.pull) return null;
    const [dx, dy] = this.pull, long = Math.hypot(dx, dy), most = clamp(Math.min(this.width, this.height) * 0.36, 130, 320);
    return dy < 14 ? null : this.aim(Math.atan2(-dx, dy) * 57.3, 0.45 + 1.1 * Math.min(1, long / most), 0.75);
  }
  // Held, the space bar goes up to full strength and down again
  private charged(): Vec | null {
    if (!this.keys?.held) return null;
    const t = this.keys.held / FULL % 2;
    return this.aim(this.keys.turn, 0.45 + 1.1 * (t < 1 ? t : 2 - t), 0.75);
  }

  // Whether the key was one of its own
  key(e: KeyboardEvent) {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (this.ball === 'away' || e.metaKey || e.ctrlKey || e.altKey || (!way && e.key !== ' ' && e.key !== 'Enter')) return false;
    this.takeOver(true);
    if (this.ball !== 'mine') return false;
    this.keys ??= { turn: 0, way: 0, held: 0 };
    if (way) this.keys.way = way;
    else if (!e.repeat && this.state !== 'flying' && !this.pull) this.keys.held ||= 0.001;
    this.wake();
    return true;
  }
  private keyUp(e: KeyboardEvent) {
    if (!this.keys) return;
    if (e.key === (this.keys.way < 0 ? 'ArrowLeft' : 'ArrowRight')) this.keys.way = 0;
    if (e.key !== ' ' && e.key !== 'Enter') return;
    const v = this.charged();
    this.keys.held = 0;
    if (v) this.throwBall(v);
  }

  // The ball is flicked, or a mouse pulls it back and lets go. A finger that pulls
  // it down puts it back on the desk.
  private listen() {
    const { canvas, events: { signal } } = this;
    let trail: [x: number, y: number, t: number][] = [], mouse: AbortController | undefined;
    const down = (p: { clientX: number; clientY: number }, t: number) => {
      this.takeOver(true);
      if (this.ball !== 'mine' || this.state === 'flying') return false;
      this.grip = { x: p.clientX, y: p.clientY, p: [...this.p] };
      this.keys = this.pull = null;
      this.state = 'held';
      this.v = [0, 0, 0];
      trail = [[p.clientX, p.clientY, t]];
      return true;
    };
    // The ball comes along a little way
    const soft = (px: number) => 6 * Math.tanh(px / this.see(this.grip!.p)[2] / 9);
    const move = ({ clientX, clientY }: { clientX: number; clientY: number }, t: number) => {
      const { x, y, p } = this.grip!, dx = clientX - x, dy = clientY - y;
      trail.push([clientX, clientY, t]);
      while (trail.length > 2 && t - trail[0][2] > 90) trail.shift();
      this.p = [p[0] + soft(dx) * (dy > 0 ? 0.6 : 1), p[1] - Math.max(0, soft(dy)), Math.max(p[2], p[2] - soft(dy))];
      this.wake();
      return [dx, dy] as [number, number];
    };
    const cancel = () => {
      mouse?.abort();
      if (this.grip) this.state = 'back';
      this.grip = this.pull = null;
      this.wake();
    };
    const letGo = (t: number) => {
      const v = this.pulled(), [x, y, t0] = trail[0], [x1, y1, t1] = trail[trail.length - 1], dt = Math.max(8, t1 - t0) / 1000;
      cancel();
      if (v) this.throwBall(v);
      else if (t - t1 < 90) this.flick((x1 - x) / dt, (y1 - y) / dt);   // or it had stopped
    };

    canvas.addEventListener('touchstart', e => {
      cancel();   // a pen is a pointer too
      if (e.touches.length === 1) down(e.touches[0], e.timeStamp);
    }, { passive: true, signal });
    canvas.addEventListener('touchmove', e => {
      if (!this.grip) return;
      if (e.cancelable) e.preventDefault();
      if (move(e.touches[0], e.timeStamp)[1] > 9) cancel();
    }, { passive: false, signal });
    canvas.addEventListener('touchend', e => { if (this.grip) letGo(e.timeStamp); }, { signal });
    canvas.addEventListener('touchcancel', cancel, { signal });

    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || e.button || e.ctrlKey || !down(e, e.timeStamp)) return;
      mouse = new AbortController();
      const go = { signal: mouse.signal };
      addEventListener('pointermove', m => {
        if (!this.grip || !m.buttons) cancel(); else this.pull = move(m, m.timeStamp);
      }, go);
      addEventListener('pointerup', m => {
        if (this.grip) letGo(m.timeStamp); else cancel();
        // Let go outside the desk's window, it is not a click on what is there
        if (m.target === canvas) return;
        const stop = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
        addEventListener('click', stop, true);
        setTimeout(() => removeEventListener('click', stop, true));
      }, go);
      addEventListener('pointercancel', cancel, go);
    }, { signal });

    addEventListener('keyup', e => this.keyUp(e), { signal });
    addEventListener('blur', () => { if (this.keys) this.keys.way = this.keys.held = 0; }, { signal });
    for (const change of ['focus', 'blur']) canvas.addEventListener(change, () => { if (this.ball === 'mine') this.wake(); }, { signal });
    signal.addEventListener('abort', () => mouse?.abort());
  }

  /* Drawing it */
  private wake() {
    if (this.frame) return;
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.034, (now - this.last) / 1000);
      this.last = now;
      this.takeOver();
      let sway = 0;
      for (let i = 0; i < 6; i++) sway = this.step(dt / 6);
      this.draw();
      const hint = this.ball === 'mine' && !this.learned && this.state !== 'flying' && !this.pull && !this.keys?.held;
      if (hint !== this.hinted) this.told.hint(this.hinted = hint);
      const gone = this.ball === 'away' && !this.seen;
      if (gone) this.told.show('');
      const busy = this.ball !== 'mine' || this.state !== 'ready' || !!this.keys?.held || !!this.keys?.way || this.up > 0.001 || this.seen < 1 || this.bump > 0.01 || sway > 0.4;
      this.frame = busy && !gone ? requestAnimationFrame(tick) : 0;
    };
    this.frame = requestAnimationFrame(tick);
  }

  private drawScene() {
    const c = this.scene.getContext('2d')!, { width, height, at: { k, x, y }, ratio } = this, line = this.see([0, WALL, this.at.desk])[1];
    const shade = (to: CanvasGradient, stops: [number, string][]) => { stops.forEach(s => to.addColorStop(...s)); return to; };
    const art = (name: 'back' | 'shadow') => c.drawImage(pictures[name]!, x + (ART.x - ART.size / 2) * k, y - (ART.y + ART.size / 2) * k, ART.size * k, ART.size * k);
    const { wall, glow, desk, seam } = this.light = isDark() ? EVENING : DAY, none = (color: string) => color.replace(/[\d.]+\)$/, '0)');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.fillStyle = wall;
    c.fillRect(0, 0, width, height);
    c.fillStyle = shade(c.createRadialGradient(width * 0.18, 0, 0, width * 0.18, 0, Math.max(width, height) * 0.8), [[0, glow], [1, none(glow)]]);
    c.fillRect(0, 0, width, line);
    c.globalAlpha = 0.6;
    art('shadow');       // the board's
    c.globalAlpha = 1;
    c.fillStyle = desk;
    c.fillRect(0, line, width, height - line);
    c.fillStyle = shade(c.createLinearGradient(0, line, 0, line + 7 * k), [[0, seam], [1, none(seam)]]);
    c.fillRect(0, line, width, 7 * k);
    art('back');
  }

  // Where the shadow of a point is: on the desk or on the wall
  private cast(q: Vec, light = LIGHT) {
    const down = (this.at.desk - q[2]) / light[2], back = light[1] > 0 ? (WALL - q[1]) / light[1] : Infinity;
    return this.see(plus(q, light, Math.min(down, back)));
  }
  // Drawn off to the side, so only its soft shadow is on the canvas
  private soften(dark: number, blur: number, draw: (away: number) => void) {
    const { c, ratio, at: { k } } = this, away = 2 * this.width;
    c.save();
    c.fillStyle = c.strokeStyle = '#000';
    c.shadowColor = `rgba(3, 52, 58, ${dark})`;
    c.shadowOffsetX = away * ratio;
    c.shadowBlur = blur * k * ratio;
    c.beginPath();
    draw(away);
    c.restore();
  }
  // The outline of the ball, slid along the light. On the desk it lies as every
  // other shadow there, and turns to the wall as the ball leaves.
  private drawShadow() {
    const { c, p } = this, on = clamp((p[1] - START) / 16, 0, 1), way = plus(AT_REST, plus(LIGHT, AT_REST, -1), on), far = length(way);
    const l = way.map(n => n / far) as Vec, flat = Math.hypot(l[0], l[1]), high = Math.max(0, p[2] - this.at.desk - BALL);
    const u: Vec = [l[1] / flat, -l[0] / flat, 0], w: Vec = [-l[2] * u[1], l[2] * u[0], l[0] * u[1] - l[1] * u[0]];
    this.soften(0.48 - clamp(high / 130, 0, 0.28), 0.5 + high * 0.09, away => {
      for (let turn = 0; turn < 6.28; turn += 0.16) {
        const [x, y] = this.cast(plus(plus(p, u, BALL * 0.97 * Math.cos(turn)), w, BALL * 0.97 * Math.sin(turn)), l);
        c.lineTo(x - away, y);
      }
      c.fill();
    });
  }
  // The ring's and the net's, which move with the net
  private drawNetShadow() {
    const { c, net: { knots, cords }, at: { k } } = this;
    this.soften(0.34, 0.9, away => {
      c.lineWidth = 2.2 * WIRE * k;
      for (let turn = 0; turn < 6.4; turn += 0.12) {
        const [x, y] = this.cast([RING * Math.cos(turn), RING * Math.sin(turn), 0]);
        c.lineTo(x - away, y);
      }
      c.stroke();
    });
    this.soften(0.2, 1.1, away => {
      c.lineWidth = 0.5 * k;
      for (const { a, b } of cords) {
        const [x, y] = this.cast(knots[a].p), [x1, y1] = this.cast(knots[b].p);
        c.moveTo(x - away, y);
        c.lineTo(x1 - away, y1);
      }
      c.stroke();
    });
  }
  private drawNet(front: boolean) {
    const { c, net: { knots, cords }, at: { k } } = this, middle = this.nearer ? 0 : this.p[1];
    c.lineCap = 'round';
    for (const [ink, thick, off] of [['rgba(10, 52, 58, .3)', 0.5, 0.16 * k], [front ? '#fff' : '#dbe9e9', 0.4, 0]] as const) {
      c.strokeStyle = ink;
      c.lineWidth = Math.max(1.1, thick * k);
      c.beginPath();
      for (const { a, b } of cords) {
        if ((knots[a].p[1] + knots[b].p[1]) / 2 < middle !== front) continue;
        const [x, y] = this.see(knots[a].p), [x1, y1] = this.see(knots[b].p);
        c.moveTo(x + off, y + off);
        c.lineTo(x1 + off, y1 + off);
      }
      c.stroke();
    }
  }
  // In front of the hoop, and not in it
  private get nearer() { return this.p[1] < -RING; }
  private drawBall() {
    const [x, y, s] = this.see(this.p);
    const f = ((Math.round(this.angle / (360 / FRAMES)) % FRAMES) + FRAMES) % FRAMES, size = 2.08 * BALL * s;
    this.c.drawImage(pictures.ball!, f % ACROSS * FRAME, Math.floor(f / ACROSS) * FRAME, FRAME, FRAME, x - size / 2, y - size / 2, size, size);
  }
  private drawAim() {
    const v = this.pulled() ?? this.charged(), { c, at: { k } } = this;
    // They also show that the game is where the keys go
    const resting = this.state === 'ready' && (this.keys || this.canvas.matches(':focus-visible'));
    const path = v ?? (resting ? this.aim(this.keys?.turn ?? 0, 1, 0.75) : null);
    if (!path) return;
    const [bx, by, bs] = this.see([0, BOARD.y, NUMBER.z]);
    c.fillStyle = '#10202a';
    c.strokeStyle = '#fff';
    c.lineWidth = Math.max(1.5, 0.32 * k);
    for (let i = 1; i < (v ? 9 : 5); i++) {
      const t = 0.03 + i * 0.034, [x, y] = this.see(plus(plus(this.p, path, t), [0, 0, -GRAVITY * t * t / 2]));
      if (Math.abs(x - bx) < NUMBER.wide * bs && Math.abs(y - by) < NUMBER.tall * bs) continue;   // never over the number
      c.beginPath();
      c.arc(x, y, Math.max(3, (0.95 - i * 0.035) * k), 0, 7);
      c.stroke();
      c.fill();
    }
  }

  private draw() {
    const { c, width, ratio, at: { k, x, y } } = this, up = this.up * this.see([0, WALL, this.at.desk])[1];
    if (!width) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.globalAlpha = this.seen;
    c.fillStyle = this.light.desk;
    c.fillRect(0, this.canvas.height - Math.round(up * ratio), this.canvas.width, this.canvas.height);
    c.drawImage(this.scene, 0, -Math.round(up * ratio));
    c.globalAlpha = 1;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (this.ball === 'mine') this.drawShadow();
    const hung = (what: () => void) => { c.save(); c.globalAlpha = this.seen; c.translate(0, -up); what(); c.restore(); };
    hung(() => {
      const [bx, by, s] = this.see([0, BOARD.y, NUMBER.z]), size = [7.4, 7.4, 6.4, 4.8][String(this.row).length] * s * (1 + this.bump * 0.22);
      c.fillStyle = '#10202a';
      c.font = `900 ${size}px ${this.font}`;
      c.textAlign = 'center';
      c.fillText(String(this.row), bx, by + size * 0.35);
      this.drawNetShadow();
      this.drawNet(false);
    });
    if (this.ball === 'mine' && !this.nearer) this.drawBall();
    hung(() => {
      this.drawNet(true);
      c.drawImage(pictures.front!, x + (ART.x - ART.size / 2) * k, y - (ART.y + ART.size / 2) * k, ART.size * k, ART.size * k);
    });
    if (this.ball !== 'mine') return;
    this.drawAim();
    if (this.nearer) this.drawBall();
  }
}
