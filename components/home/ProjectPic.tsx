import Image from 'next/image';
import { isTallShot, type Shot, type projects } from '@/constants';
import s from './home.module.css';

type Project = (typeof projects)[number];

// A phone app shows two phones; a web app shows its page, with its phone beside
// it when there is room
export default function ProjectPic({ p, shots, big = false }: { p: Project; shots: Shot[]; big?: boolean }) {
  const tall = isTallShot(shots[0]);
  const phone = shots.find(x => isTallShot(x));
  const shown = tall ? shots.slice(0, 2) : [shots[0], big ? phone : undefined];
  return (
    <div className={`${s.pic} ${tall ? s.phones : ''}`} style={{ background: `linear-gradient(150deg, ${p.tint.join()})` }}>
      {shown.map((shot, i) => shot && (
        <Image
          key={shot.src} src={shot.src} width={shot.w} height={shot.h} alt={i ? '' : `${p.title} screenshot`}
          className={`${i && !tall ? s.beside : s.shot} ${shot.framed ? s.framed : ''}`}
          sizes={tall || i ? '(max-width: 640px) 40vw, 240px' : big ? '(max-width: 1080px) 90vw, 640px' : '(max-width: 1080px) 90vw, 560px'}
        />
      ))}
    </div>
  );
}
