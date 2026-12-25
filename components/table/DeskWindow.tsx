import Table from './Table';
import t from './table.module.css';

type Props = { isFront: () => boolean; putAway: () => void };

// The desk as an app on the Mac, in a window like the others
export default function DeskWindow({ isFront, putAway }: Props) {
  return (
    <div className={t.window}>
      <div className={t.titleBar} data-drag="">My Desk</div>
      <div><Table active onMac={{ isFront, putAway }} /></div>
    </div>
  );
}

// And on a phone or a tablet, the whole screen
export function DeskApp({ isFront, putAway, ready, start }: Props & { ready: () => void; start?: 'ball' }) {
  return <Table active start={start} onMac={{ isFront, putAway, ready }} />;
}
