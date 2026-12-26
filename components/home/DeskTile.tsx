import Image from 'next/image';
import { Link } from '@/components/nav';
import { SIZES, type ThingName } from '@/components/table/things';
import Icon from './icons';
import s from './home.module.css';

// Center in percent of the tile, resting tilt, and the tilt while pointed at
type Spot = [ThingName, x: number, y: number, rest: number, lifted: number];

const WIDE: Spot[] = [
  ['envelope', 39, 93, -14, -7], ['keyboard', 49.5, 24, -7, -3], ['box', 59, 82, 7, 2],
  ['badge', 72, 40, 5, -2], ['ball', 76, 86, -10, 14], ['lid', 92, 40, 8, 4],
];
const NARROW: Spot[] = [['keyboard', 46, 57, -8, -4], ['badge', 84, 72, 9, 4], ['lid', 30, 92, 6, 2], ['ball', 70, 90, -8, 12]];

const Things = ({ spots, className }: { spots: Spot[]; className: string }) => (
  <div className={className} aria-hidden="true">
    {spots.map(([name, x, y, rest, lifted]) => {
      const [w, h] = SIZES[name];
      return (
        <span key={name} className={s.thing} style={{ '--w': w, '--h': h, '--x': x, '--y': y, '--r': `${rest}deg`, '--q': `${lifted}deg` } as React.CSSProperties}>
          <Image src={`/desk/${name}-shadow.webp`} alt="" fill sizes="25vw" />
          <Image src={`/desk/${name}.webp`} alt="" fill sizes="(max-width: 640px) 80vw, 45vw" />
        </span>
      );
    })}
  </div>
);

export default function DeskTile() {
  return (
    <>
      <div className={s.deskText}>
        <h2>My Desk</h2>
        <p className={s.wide}>The playful way in. Drag things, throw them, open them.</p>
        <p className={s.narrow}>The playful way in. Mess it up, tidy it, open things.</p>
        <span className={s.pill}><Icon name="grow" s={17} w={2.2} />Open it</span>
      </div>
      <Things spots={WIDE} className={s.wide} />
      <Things spots={NARROW} className={s.narrow} />
      <Link href="/desk" className={s.cover} aria-label="Open My Desk" />
    </>
  );
}
