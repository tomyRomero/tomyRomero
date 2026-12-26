// The pictures on the desk. Each has MARGIN cm of room on every side for its
// shadow, which is a picture of its own (<name>-shadow.webp).
export const MARGIN = 4.5;
export const CM = 15;   // px, before the desk is scaled to the window

// A phone gets smaller pictures (scripts/desk-small.mjs)
export const ON_PHONE = '(max-width: 500px), (max-height: 480px)', ELSEWHERE = '(min-width: 501px) and (min-height: 481px)';

// Width and height in cm
export const SIZES = {
  badge:    [11, 21.5],
  keyboard: [33, 14],
  lid:      [32, 23],
  iphone:   [9, 17],
  ipad:     [13.5, 17.5],
  resume:   [18, 23],
  box:      [19, 15],
  ball:     [11, 11],
  envelope: [18.5, 13],
} as const;

export type ThingName = keyof typeof SIZES;

// Where a thing rests: its center, its scale, and the height of its label
type Place = [x: number, y: number, scale: number, labelY: number];
export type Layout = {
  width: number; height: number;                       // the size it is drawn at, and stretched from
  clear: readonly [number, number, number, number];    // left, top, right, bottom, in parts of the desk: kept free when it is messed up
  places: Partial<Record<ThingName, Place>>;
};

// The whole desk always shows: a computer or a tablet on its side, a tablet, a
// phone, and a phone on its side.
export type Shape = 'wide' | 'tablet' | 'tall' | 'side';
export const shapeOf = (width: number, height: number): Shape => {
  const ratio = width / height;
  if (width > 760 && height > 480 && ratio > 1.1) return 'wide';
  if (Math.min(width, height) >= 600) return 'tablet';
  return ratio > 1.15 ? 'side' : 'tall';
};

export const LAYOUTS: Record<Shape, Layout> = {
  wide: { width: 1440, height: 900, clear: [0.03, 0.31, 0.45, 0.56], places: {
    badge:    [768, 214, 1.86, 466],
    keyboard: [295, 146, 1.03, 246],
    lid:      [1158, 238, 1.05, 438],
    iphone:   [1158, 222, 1.34, 438],
    ipad:     [1158, 222, 1.34, 438],
    resume:   [163, 699, 0.84, 850],
    box:      [508, 710, 1.17, 850],
    ball:     [818, 724, 1.5, 850],
    envelope: [1205, 722, 1.33, 850],
  } },
  tablet: { width: 820, height: 1180, clear: [0.42, 0.05, 0.98, 0.3], places: {
    badge:    [214, 170, 1.72, 424],
    box:      [228, 572, 1.02, 716],
    ball:     [612, 566, 1.38, 716],
    keyboard: [282, 834, 0.86, 938],
    iphone:   [676, 880, 1.04, 1022],
    ipad:     [676, 880, 1.04, 1022],
    resume:   [158, 1050, 0.46, 1136],
    envelope: [440, 1054, 0.8, 1136],
  } },
  tall: { width: 390, height: 716, clear: [0.42, 0.04, 0.98, 0.34], places: {
    badge:    [102, 94, 1, 240],
    box:      [106, 332, 0.6, 414],
    ball:     [300, 326, 0.78, 414],
    keyboard: [138, 478, 0.44, 540],
    iphone:   [328, 506, 0.6, 596],
    resume:   [80, 610, 0.32, 678],
    envelope: [218, 616, 0.53, 678],
  } },
  side: { width: 844, height: 390, clear: [0.205, 0.05, 0.56, 0.52], places: {
    badge:    [92, 84, 0.92, 220],
    box:      [553, 98, 0.54, 176],
    ball:     [676, 92, 0.66, 176],
    iphone:   [784, 100, 0.6, 190],
    keyboard: [140, 306, 0.42, 358],
    resume:   [324, 286, 0.31, 358],
    envelope: [478, 296, 0.52, 358],
  } },
};

// Up close: its center and the most it may take of the desk, all in parts of the
// desk. The words start at 46% across on a wide desk and 37% down on a tall one,
// and a thing's shadow falls as far as its picture's margin: neither may meet.
type Close = [x: number, y: number, wide: number, tall: number];
const CLOSE: Record<'wide' | 'side' | 'tall', Partial<Record<ThingName, Close>>> = {
  wide: { badge: [0.235, 0.41, 0.45, 0.87], envelope: [0.235, 0.5, 0.35, 0.68], keyboard: [0.5, 0.27, 0.66, 0.4] },
  side: { badge: [0.235, 0.44, 0.42, 0.83], envelope: [0.235, 0.535, 0.33, 0.64], keyboard: [0.5, 0.26, 0.5, 0.36] },
  tall: { badge: [0.5, 0.2, 0.95, 0.35], envelope: [0.5, 0.236, 0.8, 0.24], keyboard: [0.5, 0.12, 0.8, 0.27] },
};
export function upClose(name: ThingName, shape: Shape, width: number, height: number) {
  const upright = shape === 'tall' || shape === 'tablet', across = name === 'keyboard';
  const [x, y, wide, tall] = CLOSE[upright ? 'tall' : shape][name]!, [w, h] = SIZES[name];
  return {
    x: x * width,
    // The keyboard is as tall as the desk is wide
    y: y * height + (upright && across ? 0.15 * width : 0),
    scale: Math.min(tall * height / (h * CM), wide * width / (w * CM)),
    turn: upright || across ? 0 : -4,
  };
}
