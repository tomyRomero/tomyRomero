import { still } from '@/components/effects';
import { SMOOTH } from '@/components/spring';

const inside = (r: DOMRect, x: number, y: number) => x > r.left && x < r.right && y > r.top && y < r.bottom;

// An icon that is picked up and put down somewhere else. The others make room as
// it passes, by CSS order alone, so the finger keeps the element it landed on;
// the page is put in the new order once it is let go.
export class Arrange<Id extends string> {
  private icon: HTMLElement | null = null;
  private dx = 0; private dy = 0;
  private x = 0; private y = 0;
  constructor(private grid: () => HTMLElement, private look: string, private done: (order: Id[]) => void) {}

  get busy() { return !!this.icon; }
  private all() { return Array.from(this.grid().children) as HTMLElement[]; }
  private inOrder() { return this.all().sort((a, b) => Number(a.style.order) - Number(b.style.order)); }

  lift(icon: HTMLElement, x: number, y: number) {
    this.all().forEach((el, i) => { el.style.order = String(i); });
    const r = icon.getBoundingClientRect();
    this.icon = icon;
    [this.x, this.y] = [x, y];
    this.dx = x - r.left;
    this.dy = y - r.top;
    icon.classList.add(this.look);
  }

  drag(x: number, y: number) {
    const { icon } = this;
    if (!icon) return;
    [this.x, this.y] = [x, y];
    const under = this.all().find(el => el !== icon && !el.getAnimations().length && inside(el.getBoundingClientRect(), x, y));
    if (under) this.swap(icon, under);
    icon.style.translate = 'none';
    const r = icon.getBoundingClientRect();
    icon.style.translate = `${x - this.dx - r.left}px ${y - this.dy - r.top}px`;
  }

  private swap(icon: HTMLElement, under: HTMLElement) {
    const list = this.inOrder(), was = new Map(list.map(el => [el, el.getBoundingClientRect()]));
    const to = list.indexOf(under);
    list.splice(list.indexOf(icon), 1);
    list.splice(to, 0, icon);
    list.forEach((el, i) => { el.style.order = String(i); });
    if (still()) return;
    const moves: Promise<unknown>[] = [];
    for (const el of list) {
      const a = was.get(el)!, b = el.getBoundingClientRect();
      if (el !== icon && (a.left !== b.left || a.top !== b.top)) {
        moves.push(el.animate({ translate: [`${a.left - b.left}px ${a.top - b.top}px`, '0 0'] }, { duration: 300, easing: SMOOTH }).finished);
      }
    }
    // The finger may be over one of them by the time they are there
    Promise.all(moves).then(() => this.drag(this.x, this.y), () => {});
  }

  drop() {
    const { icon } = this;
    if (!icon) return;
    this.icon = null;
    const order = this.inOrder().map(el => el.dataset.app as Id), from = icon.style.translate;
    icon.classList.remove(this.look);
    icon.style.translate = '';
    this.done(order);
    this.all().forEach(el => { el.style.order = ''; });
    if (!still() && from) icon.animate({ translate: [from, '0 0'] }, { duration: 260, easing: SMOOTH });
  }
}
