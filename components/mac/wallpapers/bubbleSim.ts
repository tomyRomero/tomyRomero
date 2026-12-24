import { still } from '@/components/effects';

// The bubbles, shared by the shader that draws them and the buttons that pop them.
// Their place is worked out from the clock, so both always agree.

// left: share of the width; size in pixels; dur: seconds to the surface; sway in pixels
export const BUBBLES = [
  { left: .05, size: 48, dur: 14,   sway: 34  },
  { left: .12, size: 20, dur: 19,   sway: -22 },
  { left: .19, size: 66, dur: 12,   sway: 26  },
  { left: .27, size: 14, dur: 21,   sway: -16 },
  { left: .34, size: 36, dur: 16,   sway: 30  },
  { left: .41, size: 24, dur: 18,   sway: -24 },
  { left: .49, size: 56, dur: 13,   sway: 20  },
  { left: .56, size: 12, dur: 22,   sway: 14  },
  { left: .63, size: 42, dur: 15,   sway: -32 },
  { left: .70, size: 18, dur: 20,   sway: 22  },
  { left: .77, size: 60, dur: 12.5, sway: -20 },
  { left: .84, size: 28, dur: 17,   sway: 28  },
  { left: .91, size: 44, dur: 14.5, sway: -26 },
  { left: .96, size: 16, dur: 21,   sway: 12  },
];

// When each one set off: spread out, so some are always on the way up
const started = BUBBLES.map((b, i) => -b.dur * ((i * .382 + .12) % 1));
const swell = BUBBLES.map(() => 1);
let under = -1;
let watching: (() => void)[] = [];

const clock = () => (still() ? 0 : performance.now() / 1000);
export const onBubbleChange = (f: () => void) => {
  watching.push(f);
  return () => { watching = watching.filter(x => x !== f); };
};
const changed = () => watching.forEach(f => f());

// Center in a w by h view, y down; null while it waits to set off
export function bubbleAt(i: number, w: number, h: number) {
  const b = BUBBLES[i], t = clock() - started[i];
  if (t < 0) return null;
  const up = (t / b.dur) % 1;
  return {
    x: b.left * w + b.size / 2 + (b.sway / 2) * Math.sin((t / b.dur) * Math.PI * 3 + i),
    y: h + b.size - up * (h + b.size * 2 + 20),
    r: (b.size / 2) * swell[i],
  };
}

// The one under the pointer swells a little
export const hoverBubble = (i: number) => { under = i; changed(); };
export function easeSwell() {
  swell.forEach((v, i) => { swell[i] = v + ((i === under ? 1.12 : 1) - v) * (still() ? 1 : .2); });
}

// A popped bubble sets off again from the bottom after a moment. With the clock held it
// can't set off, so it turns up at another height instead.
export function popBubble(i: number) {
  if (still()) started[i] -= BUBBLES[i].dur * .382;
  else started[i] = clock() + 1 + (i % 4);
  if (under === i) under = -1;
  changed();
}

// Whether the shader is drawing the glass; if not, the buttons draw their own
let drawn = false;
export const isDrawn = () => drawn;
export function setDrawn(on: boolean) { drawn = on; changed(); }
