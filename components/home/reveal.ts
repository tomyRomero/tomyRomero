import { still } from '@/components/effects';

// Grows a full-window layer out of a tile on the page, or shrinks it back,
// while what is on it stays where it is. The layer is moved and scaled and its
// content the opposite way, so only transforms and opacity change: browsers run
// those apart from the page's own work, and nothing busy there can hold them up.

const MS = 640, STEPS = 48;
const EASE = { x1: .32, y1: .06, x2: .1, y2: 1 };
const curve = (u: number, a: number, b: number) => 3 * (1 - u) ** 2 * u * a + 3 * (1 - u) * u * u * b + u ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const part = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));

// Back to filling the window
export function settle(layer: HTMLElement) {
  for (const el of [layer, layer.firstElementChild!]) el.getAnimations().forEach(a => a.cancel());
  layer.style.borderRadius = '';
}

// Shrunk, it stays shrunk until settle()
export function reveal(layer: HTMLElement, tile: DOMRect, radius: number, open: boolean): Animation {
  settle(layer);
  const W = innerWidth, H = innerHeight;
  // A tile out of view is met just past the edge of the window
  const top = Math.max(-tile.height, Math.min(H, tile.top));
  // The corners are round all along; at full size they lie outside the window
  const rx = radius * W / tile.width, ry = radius * H / tile.height, mx = rx * .3, my = ry * .3;
  layer.style.borderRadius = `${rx}px / ${ry}px`;

  const outer: Keyframe[] = [], inner: Keyframe[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const offset = curve(i / STEPS, EASE.x1, EASE.x2), eased = curve(i / STEPS, EASE.y1, EASE.y2);
    const t = open ? 1 - eased : eased;
    const x = mix(-mx, tile.left, t), y = mix(-my, top, t);
    const sx = mix(W + 2 * mx, tile.width, t) / W, sy = mix(H + 2 * my, tile.height, t) / H;
    // What is on the layer fades before what is on the tile shows through, so
    // the two never lie over each other
    outer.push({ offset, opacity: open ? part(offset, 0, .16) : 1 - part(offset, .5, .85), transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})` });
    inner.push({ offset, opacity: open ? part(offset, .16, .4) : 1 - part(offset, .12, .5), transform: `scale(${1 / sx}, ${1 / sy}) translate(${-x}px, ${-y}px)` });
  }
  const timing: KeyframeAnimationOptions = { duration: still() ? 0 : MS, fill: open ? 'none' : 'forwards' };
  layer.firstElementChild!.animate(inner, timing);
  const animation = layer.animate(outer, timing);
  if (open) animation.onfinish = () => { layer.style.borderRadius = ''; };
  return animation;
}
