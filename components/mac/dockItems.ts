import type { Win } from './winTypes';

export const DOCK_ITEMS = [
  { id: 'about',      label: 'About Me',   glow: 'rgba(46,125,233,.48)' },
  { id: 'projects',   label: 'Projects',   glow: 'rgba(42,174,79,.44)'  },
  { id: 'experience', label: 'Experience', glow: 'rgba(138,66,216,.44)' },
  { id: 'skills',     label: 'Skills',     glow: 'rgba(247,140,30,.5)'   },
  { id: 'contact',    label: 'Contact',    glow: 'rgba(232,64,79,.44)'  },
  { id: 'resume',     label: 'Resume',     glow: 'rgba(232,67,42,.44)'  },
] as const;

export const EXTRA_APPS = [
  { id: 'sketch',   label: 'Sketch',   sub: 'Draw',    glow: 'rgba(175,82,222,.36)' },
  { id: 'terminal', label: 'Terminal', sub: 'Shell',   glow: 'rgba(52,211,153,.36)' },
  { id: 'photos',   label: 'Photos',   sub: 'Gallery', glow: 'rgba(140,110,220,.36)' },
  { id: 'weather',  label: 'Weather',  sub: 'Ocala',   glow: 'rgba(42,134,232,.44)' },
  { id: 'desk',     label: 'My Desk',  sub: 'Play',    glow: 'rgba(255,122,41,.46)' },
] as const;

export type DockItem = (typeof DOCK_ITEMS)[number] | (typeof EXTRA_APPS)[number];
export type DockId = DockItem['id'] | 'apps' | 'trash';

export function recentItems(wins: Win[], recentApps: string[]) {
  // Keep every running app, then fill any spare slots with recent apps.
  const runningExtra = EXTRA_APPS.filter(item => wins.some(w => w.id === item.id && (w.isOpen || w.isMin)));
  const recentExtra = recentApps
    .map(id => EXTRA_APPS.find(a => a.id === id))
    .filter((a): a is (typeof EXTRA_APPS)[number] => !!a);
  const dockRecent: (typeof EXTRA_APPS)[number][] = [...runningExtra];
  for (const item of recentExtra) {
    if (dockRecent.length >= 3) break;
    if (!dockRecent.some(x => x.id === item.id)) dockRecent.push(item);
  }
  return { recentExtra, dockRecent };
}

export function influence(distance: number) {
  const t = Math.max(0, 1 - distance / 150);
  return t * t * (3 - 2 * t);
}

export function dockLayout(vw: number, extraCount: number) {
  const slotCount  = DOCK_ITEMS.length + extraCount + 2;
  const divCount   = extraCount > 0 ? 2 : 1;
  const gap        = vw < 980 ? (slotCount > 12 ? 8 : 10) : Math.min(24, Math.max(12, Math.round(vw * 0.017)));
  const padX       = vw < 980 ? 14 : 20;
  const avail      = vw - 24 - padX * 2 - divCount * 5 - (slotCount + divCount - 1) * gap;
  const slot       = Math.max(44, Math.min(64, Math.floor(avail / slotCount)));
  // Two neighboring icons expand furthest together at their midpoint.
  // Leave a pixel between them when the full 30% zoom would overlap.
  const zoom = Math.min(.30, (gap - 1) / (slot * influence((slot + gap) / 2)));
  return { gap, padX, slot, zoom };
}
