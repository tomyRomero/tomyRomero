'use client';
import Image from 'next/image';
import { ME, profilePhoto } from '@/constants';
import { Link } from '@/components/nav';
import s from '@/components/home/home.module.css';
import n from './not-found.module.css';

export default function NotFound() {
  return (
    <div className={`${s.scroller} ${n.page}`}>
      <div className={n.painting}>
        {(['', '-dark'] as const).map(theme => (
          <span key={theme} className={theme ? s.darkOnly : s.lightOnly}>
            <Image src={`/paint/paint${theme}.webp`} alt="" fill sizes="(max-width: 760px) 200vw, 150vw" />
          </span>
        ))}
      </div>
      <header className={s.wrap}>
        <Link className={s.me} href="/"><Image src={profilePhoto} alt="" width={34} height={34} />{ME.name}</Link>
      </header>
      <main className={s.wrap}>
        <h1>This page isn’t&nbsp;here</h1>
        <p>The link may be old or mistyped.</p>
        <div className={s.row}>
          <Link className={`${s.button} ${s.primary}`} href="/">Go home</Link>
          <Link className={s.button} href="/mac"><span className={s.wide}>Open the Mac</span><span className={s.narrow}>Open the apps</span></Link>
        </div>
      </main>
    </div>
  );
}
