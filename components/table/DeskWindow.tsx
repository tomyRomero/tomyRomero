import type { ReactNode } from 'react';
import Table from './Table';
import t from './table.module.css';

// The desk as an app on the Mac, in a window like the others
export default function DeskWindow({ isFront, putAway }: { isFront: () => boolean; putAway: () => void }) {
  return (
    <div className={t.window}>
      <div className={t.titleBar} data-drag="">My Desk</div>
      <div><Table active onMac={{ isFront, putAway }} /></div>
    </div>
  );
}

// And on the phone, full screen under its way home
export function DeskApp({ nav, isFront, putAway }: { nav: ReactNode; isFront: () => boolean; putAway: () => void }) {
  return (
    <div className={t.window}>
      <div className={t.navBar}>{nav}</div>
      <div><Table active onMac={{ isFront, putAway }} /></div>
    </div>
  );
}
