export interface Win {
  id: string;
  title: string;
  isOpen: boolean;
  isMin: boolean;
  isMax: boolean;
  pos: { x: number; y: number };
  sz: { w: number; h: number };
  defPos: { x: number; y: number };
  defSz: { w: number; h: number };
  // Smallest size a resize can reach (the app's layout floor)
  minSz?: { w: number; h: number };
  // Set once the window has had its first, centered placement
  placed?: boolean;
  // The page opened it on arrival, so it leaves the keyboard alone
  unasked?: boolean;
  z: number;
  minning: boolean;
  closing: boolean;
}

export type WinAction =
  | { type: 'OPEN';        id: string }
  | { type: 'CLOSE';       id: string }
  | { type: 'CLOSE_START'; id: string }
  | { type: 'MIN_START';   id: string }
  | { type: 'MIN_DONE';    id: string }
  | { type: 'RESTORE';     id: string }
  | { type: 'TOGGLE_MAX';  id: string }
  | { type: 'UNZOOM_AT';   id: string; x: number; y: number }
  | { type: 'FOCUS';       id: string }
  | { type: 'MOVE';        id: string; x: number; y: number }
  | { type: 'RESIZE';      id: string; w: number; h: number }
  | { type: 'OPEN_ALL' }
  | { type: 'CLOSE_ALL' }
  | { type: 'MIN_ALL' }
  | { type: 'REFIT' }
  | { type: 'ARRANGE' }
  | { type: 'OPEN_AT'; id: string; x: number; y: number; w?: number; h?: number };

// Windows live between the menu bar and the space kept for the Dock
export const MENU_BAR_H = 28;
export const DOCK_SPACE = 80;

// About opens centered left of the widgets; DesktopPhotos pins prints in the
// space beside it
export const ABOUT_W = 680;
export const ABOUT_H = 734;

// Leave space for the widget grid while keeping the portrait centered on tablets.
export function aboutPlacement(vw: number) {
  const width = Math.min(ABOUT_W, vw - (vw >= 1000 ? 336 : 80));
  const x = vw < 1000 ? (vw - width) / 2 : Math.min((vw - width - 120) / 2, vw - width - 286);
  return { width, x: Math.round(x) };
}

// macOS widget sizes: small is square, medium is two smalls wide. The grid on
// the right is a medium square, scaled to stay clear of the About window.
export const S = 170;
export const GAP = 12;
export const M = S * 2 + GAP;
export const WIDGET_EDGE = 16;
export function widgetScale(vw: number, vh: number) {
  const room = vh - 183;                  // under the menu bar, above the dock
  const { x, width } = aboutPlacement(vw);
  return Math.max(.72, Math.min(1, room / M, (vw - x - width - 32) / M));
}

// Portrait tablets have no room for the widget column, so the widgets run in
// a row across the top and About opens under it
export const isWidgetRow = (vw: number, vh: number) => vw < 1000 && vh >= 880;
export const WIDGET_ROW = { top: 16, bottom: 186 };

const underWidgets = (vw: number, vh: number) => (isWidgetRow(vw, vh) ? WIDGET_ROW.bottom + 20 : 0);

export function aboutSpot(vw: number, vh: number) {
  const { width, x } = aboutPlacement(vw);
  const under = underWidgets(vw, vh);
  const h = Math.min(ABOUT_H, vh - 150 - under);
  // The canvas starts 28px down, under the menu bar
  return { x, y: under || Math.max(8, Math.round((vh - 28 - 100 - h) / 2)), w: width, h };
}

// The windows on arrival, the same small in the home page's tile and at full
// size: Skills, and Terminal under the widgets where there is room.
export function arrival(vw: number, vh: number) {
  const { x } = aboutPlacement(vw);
  const under = underWidgets(vw, vh);
  const floor = vh - 28 - 110;
  if (vw < 1260 || vh < 700) {
    const w = Math.min(980, vw >= 1000 ? Math.floor(vw - WIDGET_EDGE - M * widgetScale(vw, vh)) - 12 - 16 : vw - 24);
    return [{ id: 'skills', x: vw >= 1000 ? 12 : Math.round((vw - w) / 2), y: under || 8, w, h: Math.min(660, floor - (under || 8)) }];
  }
  const left = x - Math.round(vw * .05);
  const w = Math.min(1040, vw - 392 - left);
  const tw = Math.min(640, Math.round(vw * .42)), th = Math.min(340, floor - 420);
  return [
    { id: 'skills', x: left, y: 12, w, h: Math.min(720, floor - 40) },
    ...(th >= 230 ? [{ id: 'terminal', x: vw - tw - 20, y: floor - th, w: tw, h: th }] : []),
  ];
}
