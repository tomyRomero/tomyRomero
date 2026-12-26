import { atTop, farEnough, watchPull } from '@/components/pull';
import type { Springs } from './springs';
import { clamp } from '@/components/spring';
import type { ThingName, upClose } from './things';

type Close = ReturnType<typeof upClose>;

// Pulled down, the thing being looked at follows the finger while the desk comes
// back around it. How far it has gone is on the element as --p (0 to 1) and --dy
// (px), which its words go by (table.module.css).
export function watchPullBack(root: HTMLElement, springs: Springs, told: {
  held: () => ThingName | undefined;      // what a pull may take hold of
  close: (name: ThingName) => Close;      // where it is held
  take: (name: ThingName) => void;
  keep: (name: ThingName) => void;        // let go too soon: it stays
  putBack: () => void;
}) {
  let name: ThingName, x0 = 0, y0 = 0, dy = 0, start: Close;
  let away: { x: number; y: number; turn: number }[] = [];

  return watchPull(root, '[data-grab]', {
    ready: (_, y, on) => !!told.held() && atTop(on, y, root) && 'down',
    take: (x, y) => {
      name = told.held()!;
      told.take(name);
      start = told.close(name);
      [x0, y0, dy] = [x, y, 0];
      away = springs.bodies.map(b => ({ x: b.x.to, y: b.y.to, turn: b.turn.to }));
      root.dataset.pulling = '';
    },
    drag: (x, y) => {
      const dx = x - x0, p = clamp((y - y0) / (springs.height * 0.55), 0, 1);
      dy = y - y0;
      root.style.setProperty('--p', String(p));
      root.style.setProperty('--dy', `${Math.max(0, dy)}px`);
      springs.bodies.forEach((b, i) => {
        const [hx, hy, scale] = springs.home(b.name);
        if (b.name !== name) {
          // The rest of the desk waits just outside until it is let go
          const near = p * 0.62, from = away[i];
          b.stiff = 150; b.damp = 20;
          springs.pose(b, { x: from.x + (hx - from.x) * near, y: from.y + (hy - from.y) * near, scale, turn: from.turn * (1 - p) });
          return;
        }
        const size = start.scale + (scale - start.scale) * p;
        b.stiff = 460; b.damp = 34;
        springs.pose(b, name === 'box'
          ? { x: start.x + (hx - start.x) * p, y: start.y + (hy - start.y) * p, scale: size }
          : { x: start.x + dx, y: start.y + dy, scale: size, turn: start.turn + clamp(dx * 0.08, -14, 14), lift: 1 });
      });
    },
    letGo: vy => {
      delete root.dataset.pulling;
      if (farEnough(dy, vy, springs.height)) told.putBack();
      else { settle(root); told.keep(name); }
    },
  });
}

// Its words are back where they are read. What is put back leaves them as they
// are, faded, until the next thing is picked up.
export function settle(root: HTMLElement) {
  root.style.removeProperty('--p');
  root.style.removeProperty('--dy');
  root.getBoundingClientRect();   // now, so the next one's words don't start from there
}
