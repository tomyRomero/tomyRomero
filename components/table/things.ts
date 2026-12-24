// The pictures on the desk. Each has MARGIN cm of room on every side for its
// shadow, which is a picture of its own (<name>-shadow.webp).
export const MARGIN = 4.5;
export const CM = 15;   // px, before the desk is scaled to the window

// Width and height in cm
export const SIZES = {
  badge:    [11, 21.5],
  keyboard: [33, 14],
  lid:      [32, 23],
  myphone:  [9, 17],
  resume:   [18, 23],
  box:      [19, 15],
  ball:     [11, 11],
  envelope: [18.5, 13],
} as const;

export type ThingName = keyof typeof SIZES;

// Where a thing rests: its center, its scale, and the height of its label
export type Place = [x: number, y: number, scale: number, labelY: number];
export type Layout = Partial<Record<ThingName, Place>>;

// Drawn for a window of 1440 by 900 and scaled from there
export const WIDE = { width: 1440, height: 900 };
export const WIDE_LAYOUT: Layout = {
  badge:    [768, 214, 1.86, 466],
  keyboard: [295, 146, 1.03, 246],
  lid:      [1158, 238, 1.05, 438],
  resume:   [163, 699, 0.84, 850],
  box:      [508, 710, 1.17, 850],
  ball:     [818, 724, 1.5, 850],
  envelope: [1205, 722, 1.33, 850],
};

// On phones the desk scrolls: the badge, the heading, then rows of things from
// `top` down. Widths are 390 on a phone, more on a tablet or a phone on its
// side, where the heading fits beside the badge.
export function narrowLayout(width: number, top: number, beside: boolean): { places: Layout; height: number } {
  const places: Layout = { badge: [width * (beside ? 0.26 : 0.5), 152, 1.42, 358] };
  const left = width * 0.272, right = width * 0.728;
  let y = top + 30;
  const row = (height: number, ...things: [ThingName, x: number, scale: number, dy?: number][]) => {
    for (const [name, x, scale, dy = 0] of things) places[name] = [x, y + height / 2 + dy, scale, y + height + 15];
    y += height + 70;
  };
  row(210, ['box', width / 2, 1]);
  row(250, ['myphone', left, 1.04], ['ball', right, 1.36, 6]);
  row(136, ['keyboard', width / 2, 0.78]);
  row(196, ['resume', left, 0.58], ['envelope', right, 0.6]);
  return { places, height: y + 12 };
}
